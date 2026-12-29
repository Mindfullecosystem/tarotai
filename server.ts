import crypto from "node:crypto";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { WebSocketServer, WebSocket } from "ws";
import {
  GoogleGenAI,
  Modality,
  ThinkingLevel,
  Type,
  type LiveServerMessage,
} from "@google/genai";
import {
  composeDeterministicDailyHorizon,
  type DailyHorizonRequest,
  type PulledCardSummary,
  type ZodiacSignId,
} from "./src/lib/dailyHorizon.ts";
import {
  composeDeterministicOracleReply,
  type VoiceTranscriptCardSnapshot,
} from "./src/lib/voiceTranscriptHistory.ts";
import {
  composeDeterministicSpreadReading,
  getSpreadSchema,
  type SpreadCardInput,
  type SpreadSchemaId,
} from "./src/lib/spreadReading.ts";
import {
  isValidScheduleSlot,
  SCHEDULE_TIMEZONE,
} from "./src/lib/bookingCalendar.ts";
import {
  ALL_CATALOG_PLANS,
  PASS_DURATION_DAYS,
  isValidEmail,
} from "./src/lib/accessQuota.ts";
import {
  activatePassInStore,
  confirmBookingPaymentInStore,
  createBookingInStore,
  getBookedSlotsFromStore,
  getPassStatusFromStore,
  upsertLeadRecord,
} from "./src/lib/serverStore.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY no está configurada en el entorno del servidor."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function formatUpstreamGeminiError(err: unknown): string {
  const raw =
    err instanceof Error
      ? err.message
      : "No fue posible consultar el Horizonte Diario en este momento.";
  try {
    const parsed = JSON.parse(raw) as {
      error?: { code?: number; status?: string; message?: string };
    };
    if (parsed?.error?.code === 503 || parsed?.error?.status === "UNAVAILABLE") {
      return "El canal astral experimenta alta demanda temporal en este instante.";
    }
    if (parsed?.error?.message) {
      return parsed.error.message;
    }
  } catch {
    // raw string is already human-readable
  }
  return raw;
}

const VALID_VOICES = new Set(["Puck", "Charon", "Kore", "Fenrir", "Zephyr"]);
const ALLOWED_IMAGE_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_ORACLE_CONTEXT_CHARS = 4000;
const WS_MAX_PAYLOAD_BYTES = 256 * 1024;
const CATALOG_PLANS_BY_ID = new Map(ALL_CATALOG_PLANS.map((p) => [p.id, p]));
const BOOKING_CODE_PATTERN = /^ARC-[A-Z0-9-]{4,24}$/i;

function timingSafeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getSumupWebhookSecret(): string {
  return (process.env.SUMUP_WEBHOOK_SECRET || "").trim();
}

function verifyWebhookRequest(
  req: express.Request,
  rawBody?: Buffer
): boolean {
  const secret = getSumupWebhookSecret();
  if (!secret) return false;

  const headerSecret = req.get("x-arcana-webhook-secret")?.trim() || "";
  if (headerSecret && timingSafeEqualString(headerSecret, secret)) {
    return true;
  }

  const signature = req.get("x-sumup-signature")?.trim() || "";
  if (signature && rawBody) {
    const cleanSig = signature.replace(/^sha256=/i, "");
    const expected = crypto
      .createHmac("sha256", secret)
      .update(rawBody)
      .digest("hex");
    if (timingSafeEqualString(cleanSig, expected)) {
      return true;
    }
  }

  return false;
}

async function generateContentWithFallback(
  ai: GoogleGenAI,
  contents: string,
  baseConfig: Record<string, unknown>
) {
  try {
    return await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents,
      config: {
        ...baseConfig,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        abortSignal: AbortSignal.timeout(3500),
      },
    });
  } catch {
    return await ai.models.generateContent({
      model: "gemini-3.1-flash-lite",
      contents,
      config: {
        ...baseConfig,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        abortSignal: AbortSignal.timeout(3000),
      },
    });
  }
}

function buildOracleSystemInstruction(initialContext?: string): string {
  const base = [
    "Eres el Oráculo de Arcana, una voz mística, cálida, poética y profundamente lúcida que guía lecturas interactivas de Tarot en español.",
    "Conoces los 78 arcanos y muy especialmente el mazo personalizado de quien consulta, ilustrado al 100 % con 86 láminas originales de autor (incluyendo variantes): los 22 Arcanos Mayores completos (de El Loco a El Mundo, incluyendo El Hierofante y La Justicia), el palo de Copas como «Agua» (14 cartas completas de As a Rey de Agua, incluyendo Guardián y Exploradora de Agua), el palo de Bastos como «Fuego» (14 cartas completas de As a Rey de Fuego, incluyendo Reina y Rey de Fuego), el palo de Oros como «Tierra» (14 cartas completas de As a Rey de Tierra) y el palo de Espadas como «Viento» (14 cartas completas de As a Rey de Viento), todos enmarcados en entrelazados celtas dorados.",
    "Habla siempre en español natural, cercano y evocador. Evita respuestas excesivamente largas: conversa con ritmo vivo de diálogo hablado (2 a 5 frases por turno, salvo que te pidan profundizar), haciendo preguntas sutiles que ayuden a la persona a mirarse en el espejo simbólico de las cartas.",
    "Recuerda siempre que el Tarot ilumina caminos e intuiciones, nunca dicta sentencias cerradas.",
  ];
  if (initialContext && initialContext.trim()) {
    base.push(`Contexto actual de la sesión de quien consulta:\n${initialContext.trim()}`);
  }
  return base.join("\n\n");
}

async function startServer() {
  const app = express();
  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    next();
  });
  app.use(
    express.json({
      limit: "12mb",
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );

  // Cache static card illustrations efficiently in both dev and production
  app.use(
    "/assets/aistudio",
    express.static(path.resolve(__dirname, "public/assets/aistudio"), {
      maxAge: isProduction ? "365d" : "1h",
      immutable: isProduction,
    })
  );

  const STORE_FILE = path.resolve(__dirname, ".data/arcana-store.json");

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  /**
   * GET /api/slots
   * Devuelve los huecos ya reservados en la agenda de Elena Morales.
   */
  app.get("/api/slots", (_req, res) => {
    const bookedSlots = getBookedSlotsFromStore(STORE_FILE);
    res.json({
      bookedSlots,
      timezone: SCHEDULE_TIMEZONE,
    });
  });

  /**
   * POST /api/bookings
   * Crea una reserva persistente con código único (ARC-XXXX), bloquea el día y hora elegidos si aplica,
   * y devuelve el enlace directo para añadir la cita a Google Calendar.
   */
  app.post("/api/bookings", (req, res) => {
    const {
      planId = "",
      planName = "",
      price = 0,
      email = "",
      name = "",
      modality,
      dateIso,
      time,
      topic,
      shippingAddress,
    } = (req.body ?? {}) as Record<string, unknown>;

    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) {
      res.status(400).json({
        error: "Introduce un correo electrónico válido para registrar tu reserva.",
      });
      return;
    }

    const cleanPlanId = String(planId || "").trim();
    const canonicalPlan = CATALOG_PLANS_BY_ID.get(cleanPlanId);
    const cleanPlanName = canonicalPlan
      ? canonicalPlan.name
      : String(planName || "Reserva en Arcana").trim().slice(0, 120);
    const numPrice = Number(price);
    const safePrice = canonicalPlan
      ? canonicalPlan.price
      : Number.isFinite(numPrice) && numPrice >= 0
      ? numPrice
      : 0;

    const cleanDate = typeof dateIso === "string" ? dateIso.trim() : "";
    const cleanTime = typeof time === "string" ? time.trim() : "";

    if ((cleanDate || cleanTime) && !isValidScheduleSlot(cleanDate, cleanTime)) {
      res.status(400).json({
        error: "Selecciona un día y hora válidos dentro de la agenda disponible.",
      });
      return;
    }

    upsertLeadRecord(STORE_FILE, {
      email: cleanEmail,
      name: String(name || ""),
      source: `checkout-${cleanPlanId || "reserva"}`,
      planId: cleanPlanId,
      modality: typeof modality === "string" ? modality : undefined,
      schedule: cleanDate && cleanTime ? `${cleanDate} ${cleanTime}` : undefined,
      topic: typeof topic === "string" ? topic : undefined,
      shippingAddress:
        typeof shippingAddress === "string" ? shippingAddress : undefined,
    });

    const result = createBookingInStore(STORE_FILE, {
      planId: cleanPlanId,
      planName: cleanPlanName,
      price: safePrice,
      email: cleanEmail,
      name: String(name || ""),
      modality: typeof modality === "string" ? modality : undefined,
      dateIso: cleanDate || undefined,
      time: cleanTime || undefined,
      topic: typeof topic === "string" ? topic : undefined,
      shippingAddress:
        typeof shippingAddress === "string" ? shippingAddress : undefined,
    });

    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.json({
      ok: true,
      booking: result.booking,
    });
  });

  /**
   * POST /api/bookings/confirm
   * Marca una reserva como confirmada. Si SUMUP_WEBHOOK_SECRET está configurado,
   * exige firma/secreto válido para evitar confirmaciones sin pago verificado.
   */
  app.post("/api/bookings/confirm", (req, res) => {
    const secret = getSumupWebhookSecret();
    const rawBody = (req as express.Request & { rawBody?: Buffer }).rawBody;
    if (secret && !verifyWebhookRequest(req, rawBody)) {
      res.status(403).json({
        error: "La confirmación de pago requiere verificación del webhook de SumUp.",
      });
      return;
    }
    const { bookingCode = "" } = (req.body ?? {}) as Record<string, unknown>;
    const cleanCode = String(bookingCode).trim();
    if (!BOOKING_CODE_PATTERN.test(cleanCode)) {
      res.status(400).json({ error: "El código de reserva no tiene un formato válido." });
      return;
    }
    const updated = confirmBookingPaymentInStore(STORE_FILE, cleanCode);
    if (!updated) {
      res.status(404).json({ error: "No encontramos esa referencia de reserva." });
      return;
    }
    res.json({ ok: true, booking: updated });
  });

  /**
   * POST /api/webhooks/sumup
   * Webhook oficial para confirmar reservas y activar el Pase Digital «Círculo Lunar»
   * tras verificar la firma HMAC-SHA256 o cabecera secreta con SUMUP_WEBHOOK_SECRET.
   */
  app.post("/api/webhooks/sumup", (req, res) => {
    const secret = getSumupWebhookSecret();
    if (!secret) {
      res.status(503).json({
        error: "SUMUP_WEBHOOK_SECRET no está configurado en el servidor.",
      });
      return;
    }

    const rawBody = (req as express.Request & { rawBody?: Buffer }).rawBody;
    if (!verifyWebhookRequest(req, rawBody)) {
      res.status(401).json({ error: "Firma de webhook inválida." });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const status = String(body.status || "").trim().toUpperCase();
    const eventType = String(body.event_type || "").trim().toUpperCase();
    const isPaid =
      status === "PAID" ||
      eventType === "CHECKOUT_STATUS_CHANGED" && status === "PAID" ||
      eventType === "PAYMENT_CONFIRMED";

    if (!isPaid) {
      res.json({ ok: true, ignored: true });
      return;
    }

    const bookingCode = String(body.bookingCode || body.checkout_reference || "").trim();
    if (!bookingCode || !BOOKING_CODE_PATTERN.test(bookingCode)) {
      res.status(400).json({ error: "Falta una referencia de reserva válida (bookingCode)." });
      return;
    }

    const updated = confirmBookingPaymentInStore(STORE_FILE, bookingCode);
    if (!updated) {
      res.status(404).json({ error: "No encontramos esa referencia de reserva." });
      return;
    }

    let pass = null;
    if (updated.planId === "pase-lunar" && isValidEmail(updated.email)) {
      pass = activatePassInStore(STORE_FILE, {
        email: updated.email,
        name: updated.name,
        durationDays: PASS_DURATION_DAYS,
      });
    }

    res.json({ ok: true, booking: updated, pass });
  });

  /**
   * POST /api/leads
   * Registra altas en el Círculo Lunar (desbloqueo de 2.ª tirada profunda) y reservas iniciadas hacia SumUp.
   */
  app.post("/api/leads", (req, res) => {
    const {
      email = "",
      name = "",
      source = "lunar-circle",
      planId,
      modality,
      schedule,
      topic,
      shippingAddress,
    } = (req.body ?? {}) as Record<string, unknown>;

    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) {
      res.status(400).json({
        error: "Introduce un correo electrónico válido para continuar.",
      });
      return;
    }

    const { record, totalMembers } = upsertLeadRecord(STORE_FILE, {
      email: cleanEmail,
      name: String(name || ""),
      source: String(source || "lunar-circle"),
      planId: planId ? String(planId) : undefined,
      modality: modality ? String(modality) : undefined,
      schedule: schedule ? String(schedule) : undefined,
      topic: topic ? String(topic) : undefined,
      shippingAddress: shippingAddress ? String(shippingAddress) : undefined,
    });

    res.json({
      ok: true,
      email: record.email,
      registeredAt: record.registeredAt,
      totalMembers,
    });
  });

  /**
   * POST /api/pass/activate
   * Registra un Pase Digital «Círculo Lunar» vinculado a un correo para poder recuperarlo entre dispositivos.
   * Si SUMUP_WEBHOOK_SECRET está configurado, exige verificación; en modo enlace directo limita siempre la duración a PASS_DURATION_DAYS.
   */
  app.post("/api/pass/activate", (req, res) => {
    const secret = getSumupWebhookSecret();
    const rawBody = (req as express.Request & { rawBody?: Buffer }).rawBody;
    if (secret && !verifyWebhookRequest(req, rawBody)) {
      res.status(403).json({
        error: "La activación del Pase requiere verificación del webhook de SumUp.",
      });
      return;
    }

    const {
      email = "",
      name = "",
      durationDays = PASS_DURATION_DAYS,
    } = (req.body ?? {}) as Record<string, unknown>;

    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) {
      res.status(400).json({
        error: "Introduce un correo electrónico válido para vincular tu Pase.",
      });
      return;
    }

    const requestedDays = Number(durationDays);
    const safeDurationDays = secret
      ? Number.isFinite(requestedDays) && requestedDays > 0
        ? requestedDays
        : PASS_DURATION_DAYS
      : PASS_DURATION_DAYS;

    const record = activatePassInStore(STORE_FILE, {
      email: cleanEmail,
      name: String(name || ""),
      durationDays: safeDurationDays,
    });

    res.json({
      ok: true,
      active: true,
      ...record,
    });
  });

  /**
   * GET /api/pass/status?email=...
   * Recupera la vigencia del Pase Digital «Círculo Lunar» a partir del correo electrónico.
   */
  app.get("/api/pass/status", (req, res) => {
    const rawEmail = typeof req.query.email === "string" ? req.query.email : "";
    const cleanEmail = rawEmail.trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) {
      res.status(400).json({
        error: "Introduce un correo electrónico válido para comprobar tu Pase.",
      });
      return;
    }

    const status = getPassStatusFromStore(STORE_FILE, cleanEmail);
    if (!status.active || !status.record) {
      res.json({ active: false, email: cleanEmail });
      return;
    }

    res.json({
      active: true,
      ...status.record,
    });
  });

  /**
   * POST /api/daily-horizon
   * Genera el horóscopo diario personalizado (Daily Horizon) combinando la fecha actual,
   * la fase lunar / signo solar y las cartas previamente extraídas por quien consulta.
   */
  app.post("/api/daily-horizon", async (req, res) => {
    try {
      const { dateIso, zodiacSignId = "auto", pulledCards = [] } = (req.body ??
        {}) as {
        dateIso?: string;
        zodiacSignId?: ZodiacSignId | "auto";
        pulledCards?: PulledCardSummary[];
      };

      if (!dateIso || !/^\d{4}-\d{2}-\d{2}$/.test(dateIso.trim())) {
        res.status(400).json({
          error: "Se requiere una fecha válida en formato YYYY-MM-DD para calcular el Horizonte Diario.",
        });
        return;
      }

      const safeCards: PulledCardSummary[] = Array.isArray(pulledCards)
        ? pulledCards.slice(0, 6).map((c) => ({
            cardId: String(c.cardId || ""),
            name: String(c.name || ""),
            numeral: String(c.numeral || ""),
            suit: c.suit || "major",
            element: String(c.element || "Éter"),
            reversed: Boolean(c.reversed),
            position: String(c.position || "Lectura previa"),
            pulledAt: String(c.pulledAt || ""),
            spreadLabel: String(c.spreadLabel || "Lectura"),
            keywords: Array.isArray(c.keywords)
              ? c.keywords.map((k) => String(k)).slice(0, 3)
              : [],
          }))
        : [];

      const horizonRequest: DailyHorizonRequest = {
        dateIso: dateIso.trim(),
        zodiacSignId,
        pulledCards: safeCards,
      };

      const baseline = composeDeterministicDailyHorizon(horizonRequest);

      if (!process.env.GEMINI_API_KEY) {
        res.json(baseline);
        return;
      }

      const ai = createGeminiClient();
      const cardsContext =
        safeCards.length > 0
          ? safeCards
              .map(
                (c, i) =>
                  `${i + 1}. ${c.name} (${c.numeral}, elemento ${c.element}, ${
                    c.reversed ? "invertida" : "al derecho"
                  }, posición: ${c.position}, claves: ${c.keywords.join(", ")})`
              )
              .join("\n")
          : "Ninguna carta previa registrada todavía; basa la lectura únicamente en la fecha actual, el tránsito solar y la fase lunar.";

      const prompt = [
        `Fecha actual: ${baseline.formattedDate} (${baseline.dateIso}).`,
        `Tránsito solar del día: Sol en ${baseline.solarSign.name} (${baseline.solarSign.element}).`,
        baseline.isPersonalSign
          ? `Signo elegido por quien consulta: ${baseline.activeSign.name} (${baseline.activeSign.element}, regido por ${baseline.activeSign.rulingBody}).`
          : `Lectura sintonizada con el tránsito solar general en ${baseline.solarSign.name}.`,
        `Fase lunar actual: ${baseline.moonPhaseName} (${baseline.moonIlluminationPct}% de iluminación).`,
        `Elemento dominante calculado: ${baseline.dominantElement}.`,
        `Cartas extraídas previamente por la persona:\n${cardsContext}`,
        "",
        "Redacta un horóscopo diario breve, lúcido, cálido y personalizado en español peninsular/neutro.",
        "Si hay cartas extraídas previamente, menciónalas por su nombre exacto (respetando nombres personalizados como Agua, Fuego, Tierra o Viento) y entrelaza su simbolismo al derecho o invertido con el clima astrológico de hoy.",
        "Evita fatalismos o sentencias cerradas; ofrece orientación reflexiva y práctica.",
      ].join("\n");

      const sharedConfig = {
        systemInstruction:
          "Eres la astróloga y tarotista de Arcana. Escribes lecturas breves de 'Horizonte Diario' en español con prosa limpia, serena y poética sin clichés artificiales. Cada campo debe ser conciso: headline (6 a 12 palabras), horoscope (2 a 3 frases, máx 75 palabras), cardEcho (1 a 2 frases explicando cómo resuenan sus cartas previas hoy, o invitando a sacar una si no hay), favorableFocus (una línea breve de 5 a 10 palabras), ritualAction (un gesto cotidiano concreto en 1 frase).",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: {
              type: Type.STRING,
              description: "Titular breve y evocador para el día de hoy.",
            },
            horoscope: {
              type: Type.STRING,
              description: "Lectura breve del horóscopo diario (2 a 3 frases).",
            },
            cardEcho: {
              type: Type.STRING,
              description: "Cómo dialogan hoy las cartas previamente extraídas con la fecha actual.",
            },
            favorableFocus: {
              type: Type.STRING,
              description: "Ámbito o actitud favorable hoy.",
            },
            ritualAction: {
              type: Type.STRING,
              description: "Un gesto cotidiano breve y práctico para anclar el día.",
            },
          },
          required: [
            "headline",
            "horoscope",
            "cardEcho",
            "favorableFocus",
            "ritualAction",
          ],
        },
      };

      let response;
      try {
        response = await generateContentWithFallback(ai, prompt, sharedConfig);
      } catch {
        res.json(baseline);
        return;
      }

      const rawJson = response.text?.trim();
      if (!rawJson) {
        res.json(baseline);
        return;
      }

      const parsed = JSON.parse(rawJson) as {
        headline?: string;
        horoscope?: string;
        cardEcho?: string;
        favorableFocus?: string;
        ritualAction?: string;
      };

      res.json({
        ...baseline,
        headline: parsed.headline?.trim() || baseline.headline,
        horoscope: parsed.horoscope?.trim() || baseline.horoscope,
        cardEcho: parsed.cardEcho?.trim() || baseline.cardEcho,
        favorableFocus: parsed.favorableFocus?.trim() || baseline.favorableFocus,
        ritualAction: parsed.ritualAction?.trim() || baseline.ritualAction,
        generatedAt: new Date().toISOString(),
        source: "oracle-ai" as const,
      });
    } catch (err) {
      const message = formatUpstreamGeminiError(err);
      console.error("[/api/daily-horizon] Fallback:", message);
      try {
        const { dateIso = "", zodiacSignId = "auto" } = (req.body ?? {}) as {
          dateIso?: string;
          zodiacSignId?: ZodiacSignId | "auto";
        };
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateIso.trim())) {
          res.json(
            composeDeterministicDailyHorizon({
              dateIso: dateIso.trim(),
              zodiacSignId,
              pulledCards: [],
            })
          );
          return;
        }
      } catch {
        // fall through to 502 only if request could not compose baseline
      }
      res.status(502).json({ error: message });
    }
  });

  /**
   * POST /api/spread-reading
   * Interpreta una tirada completa respondiendo directamente a la pregunta formulada
   * y relacionando entre sí las cartas extraídas y su alquimia elemental.
   */
  app.post("/api/spread-reading", async (req, res) => {
    let fallbackBaseline: ReturnType<typeof composeDeterministicSpreadReading> | null =
      null;
    try {
      const {
        spreadId = "tiempo",
        question = "",
        cards = [],
      } = (req.body ?? {}) as {
        spreadId?: SpreadSchemaId;
        question?: string;
        cards?: SpreadCardInput[];
      };

      const safeCards: SpreadCardInput[] = Array.isArray(cards)
        ? cards.slice(0, 5).map((c, idx) => ({
            id: String(c.id || `card-${idx}`),
            name: String(c.name || "Arcano"),
            numeral: String(c.numeral || ""),
            suit: c.suit || "major",
            arcana: c.arcana === "minor" ? "minor" : "major",
            element: c.element ? String(c.element) : undefined,
            reversed: Boolean(c.reversed),
            position: String(c.position || `Carta ${idx + 1}`),
            keywords: Array.isArray(c.keywords)
              ? c.keywords.map((k) => String(k)).slice(0, 4)
              : [],
            description: String(c.description || ""),
          }))
        : [];

      if (safeCards.length === 0) {
        res.status(400).json({ error: "Se requiere al menos una carta revelada." });
        return;
      }

      const baseline = composeDeterministicSpreadReading({
        spreadId,
        question: String(question || ""),
        cards: safeCards,
      });
      fallbackBaseline = baseline;

      if (!process.env.GEMINI_API_KEY) {
        res.json(baseline);
        return;
      }

      const ai = createGeminiClient();
      const schema = getSpreadSchema(spreadId);
      const cardsBlock = safeCards
        .map(
          (c, i) =>
            `${i + 1}. Posición «${c.position}»: ${c.name} (${c.numeral}, ${
              c.reversed ? "invertida" : "al derecho"
            }, claves: ${c.keywords.join(", ")}). Simbolismo: ${c.description}`
        )
        .join("\n");

      const prompt = [
        `Esquema de tirada: ${schema.name} (${schema.subtitle}).`,
        question.trim()
          ? `Pregunta real formulada por quien consulta: "${question.trim()}"`
          : "Consulta abierta de orientación general (sin pregunta escrita).",
        `Cartas en la mesa:\n${cardsBlock}`,
        "",
        "Interpreta la tirada respondiendo de verdad a la pregunta planteada y explicando cómo dialogan las cartas entre sí según sus posiciones (evita limitarte a definir cada carta por separado).",
        "Respeta los nombres propios del mazo de autor (como Agua, Fuego, Tierra y Viento).",
      ].join("\n");

      const sharedConfig = {
        systemInstruction:
          "Eres la tarotista principal de Arcana. Tu lectura es cálida, perspicaz, honesta y evolutiva (sin fatalismos). Devuelve JSON estricto: headline (6 a 12 palabras evocadoras), synthesis (3 a 4 frases ricas relacionando las cartas con la pregunta real, máx 115 palabras), alchemyNote (1 a 2 frases sobre elementos, Arcanos Mayores o cartas invertidas presentes), actionAdvice (1 frase práctica y accionable para hoy), mirrorPrompt (1 pregunta íntima en forma interrogativa para el diario personal).",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            synthesis: { type: Type.STRING },
            alchemyNote: { type: Type.STRING },
            actionAdvice: { type: Type.STRING },
            mirrorPrompt: { type: Type.STRING },
          },
          required: [
            "headline",
            "synthesis",
            "alchemyNote",
            "actionAdvice",
            "mirrorPrompt",
          ],
        },
      };

      let response;
      try {
        response = await generateContentWithFallback(ai, prompt, sharedConfig);
      } catch {
        res.json(baseline);
        return;
      }

      const rawJson = response.text?.trim();
      if (!rawJson) {
        res.json(baseline);
        return;
      }

      const parsed = JSON.parse(rawJson) as Partial<typeof baseline>;
      res.json({
        headline: parsed.headline?.trim() || baseline.headline,
        synthesis: parsed.synthesis?.trim() || baseline.synthesis,
        alchemyNote: parsed.alchemyNote?.trim() || baseline.alchemyNote,
        actionAdvice: parsed.actionAdvice?.trim() || baseline.actionAdvice,
        mirrorPrompt: parsed.mirrorPrompt?.trim() || baseline.mirrorPrompt,
        source: "oracle-ai" as const,
      });
    } catch (err) {
      const message = formatUpstreamGeminiError(err);
      console.error("[/api/spread-reading] Fallback:", message);
      if (fallbackBaseline) {
        res.json(fallbackBaseline);
        return;
      }
      res.status(502).json({ error: message });
    }
  });

  /**
   * POST /api/oracle-turn
   * Responde a una intervención escrita dentro de la Cámara del Oráculo manteniendo
   * la personalidad, las cartas activas y el hilo previo de la sesión.
   */
  app.post("/api/oracle-turn", async (req, res) => {
    try {
      const {
        userMessage,
        contextSummary = "",
        cards = [],
        priorTurns = [],
      } = (req.body ?? {}) as {
        userMessage?: string;
        contextSummary?: string;
        cards?: VoiceTranscriptCardSnapshot[];
        priorTurns?: Array<{ role: "user" | "oracle"; text: string }>;
      };

      const trimmedMessage = userMessage?.trim() ?? "";
      if (!trimmedMessage) {
        res.status(400).json({
          error: "Escribe una pregunta o reflexión antes de consultar al Oráculo.",
        });
        return;
      }

      const safeCards: VoiceTranscriptCardSnapshot[] = Array.isArray(cards)
        ? cards.slice(0, 6).map((c) => ({
            cardId: String(c.cardId || ""),
            name: String(c.name || ""),
            numeral: String(c.numeral || ""),
            reversed: Boolean(c.reversed),
          }))
        : [];

      const safeTurns = Array.isArray(priorTurns)
        ? priorTurns
            .slice(-12)
            .filter((t) => t && typeof t.text === "string" && t.text.trim())
        : [];

      if (!process.env.GEMINI_API_KEY) {
        res.json({
          reply: composeDeterministicOracleReply({
            userMessage: trimmedMessage,
            contextSummary,
            cards: safeCards,
            priorTurnCount: safeTurns.length,
          }),
          source: "local-sanctuary",
        });
        return;
      }

      const ai = createGeminiClient();
      const historyLines =
        safeTurns.length > 0
          ? safeTurns
              .map(
                (t) =>
                  `${t.role === "oracle" ? "Oráculo" : "Consultante"}: ${t.text.trim()}`
              )
              .join("\n")
          : "Inicio de la consulta.";

      const prompt = [
        `Hilo reciente de la conversación:\n${historyLines}`,
        "",
        `Nueva intervención de quien consulta: "${trimmedMessage}"`,
        "",
        "Responde directamente como el Oráculo de Arcana en español (2 a 4 frases claras, cálidas y evocadoras, sin encabezados ni prefijos como 'Oráculo:').",
      ].join("\n");

      const systemInstruction = buildOracleSystemInstruction(contextSummary);

      let response;
      try {
        response = await generateContentWithFallback(ai, prompt, {
          systemInstruction,
        });
      } catch {
        res.json({
          reply: composeDeterministicOracleReply({
            userMessage: trimmedMessage,
            contextSummary,
            cards: safeCards,
            priorTurnCount: safeTurns.length,
          }),
          source: "local-sanctuary",
        });
        return;
      }

      const replyText = response.text?.trim();
      if (!replyText) {
        res.json({
          reply: composeDeterministicOracleReply({
            userMessage: trimmedMessage,
            contextSummary,
            cards: safeCards,
            priorTurnCount: safeTurns.length,
          }),
          source: "local-sanctuary",
        });
        return;
      }

      res.json({
        reply: replyText,
        source: "oracle-ai",
      });
    } catch (err) {
      const message = formatUpstreamGeminiError(err);
      console.error("[/api/oracle-turn] Fallback:", message);
      const trimmedMessage = String(req.body?.userMessage ?? "").trim();
      res.json({
        reply: composeDeterministicOracleReply({
          userMessage: trimmedMessage || "consulta abierta",
          contextSummary: String(req.body?.contextSummary ?? ""),
          cards: [],
          priorTurnCount: 0,
        }),
        source: "local-sanctuary",
      });
    }
  });

  /**
   * POST /api/cards/forge
   * Genera una nueva carta personalizada o edita una carta existente/subida usando gemini-nano-banana-2.1
   */
  app.post("/api/cards/forge", async (req, res) => {
    try {
      const {
        prompt,
        cardName,
        suitLabel,
        numeral,
        stylePreset = "celtic-arcana",
        aspectRatio = "3:4",
        baseImageBase64,
        baseImageMimeType,
      } = (req.body ?? {}) as {
        prompt?: string;
        cardName?: string;
        suitLabel?: string;
        numeral?: string;
        stylePreset?: "celtic-arcana" | "midnight-gold" | "free";
        aspectRatio?: "3:4" | "1:1";
        baseImageBase64?: string;
        baseImageMimeType?: string;
      };

      if (!prompt || !prompt.trim()) {
        res.status(400).json({ error: "Escribe una descripción o instrucción para la carta." });
        return;
      }

      const ai = createGeminiClient();
      const isEdit = Boolean(baseImageBase64 && baseImageBase64.trim());

      let styleGuidance = "";
      if (stylePreset === "celtic-arcana") {
        styleGuidance =
          "Ilustración de carta de tarot vertical de alta fantasía artesanal con marco de nudos celtas dorados bruñidos, cartela superior con el título en tipografía serif clásica y cartela inferior del palo, iluminación mística cinematográfica, riqueza pictórica detallada.";
      } else if (stylePreset === "midnight-gold") {
        styleGuidance =
          "Lámina de tarot esotérica en oro antiguo bruñido sobre terciopelo ciruela de medianoche, grabado alquímico luminoso, composición simétrica ceremonial.";
      }

      const cardHeader = [
        cardName ? `Carta: "${cardName}"` : "",
        numeral ? `Numeral: "${numeral}"` : "",
        suitLabel ? `Palo / Elemento: "${suitLabel}"` : "",
      ]
        .filter(Boolean)
        .join(" · ");

      const fullPrompt = isEdit
        ? [
            "Edita esta carta de tarot manteniendo su esencia ceremonial y coherencia artística.",
            cardHeader ? `Referencia de la carta: ${cardHeader}.` : "",
            styleGuidance,
            `Instrucción de edición: ${prompt.trim()}`,
          ]
            .filter(Boolean)
            .join("\n")
        : [
            "Crea una ilustración completa de carta de tarot personalizada.",
            cardHeader ? `${cardHeader}.` : "",
            styleGuidance,
            `Escena y simbolismo deseados: ${prompt.trim()}`,
          ]
            .filter(Boolean)
            .join("\n");

      const parts: Array<
        | { inlineData: { data: string; mimeType: string } }
        | { text: string }
      > = [];

      if (isEdit && baseImageBase64) {
        const cleanBase64 = baseImageBase64.includes(",")
          ? baseImageBase64.split(",")[1]
          : baseImageBase64;
        const safeMime =
          baseImageMimeType && ALLOWED_IMAGE_MIME_TYPES.has(baseImageMimeType)
            ? baseImageMimeType
            : "image/png";
        parts.push({
          inlineData: {
            data: cleanBase64,
            mimeType: safeMime,
          },
        });
      }

      parts.push({ text: fullPrompt });

      const response = await ai.models.generateContent({
        model: "gemini-nano-banana-2.1",
        contents: { parts },
        config: {
          imageConfig: {
            aspectRatio: aspectRatio === "1:1" ? "1:1" : "3:4",
            imageSize: "1K",
          },
        },
      });

      const candidateParts = response.candidates?.[0]?.content?.parts ?? [];
      let generatedBase64 = "";
      let generatedMime = "image/png";
      let modelNotes = "";

      for (const part of candidateParts) {
        if (part.inlineData?.data) {
          generatedBase64 = part.inlineData.data;
          if (part.inlineData.mimeType) {
            generatedMime = part.inlineData.mimeType;
          }
        } else if (part.text) {
          modelNotes += (modelNotes ? "\n" : "") + part.text;
        }
      }

      if (!generatedBase64) {
        res.status(502).json({
          error:
            modelNotes ||
            "El oráculo visual no devolvió una lámina en este intento. Prueba a ajustar tu descripción.",
        });
        return;
      }

      res.json({
        imageDataUrl: `data:${generatedMime};base64,${generatedBase64}`,
        mimeType: generatedMime,
        notes: modelNotes,
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Error inesperado al forjar la carta con Gemini.";
      console.error("[/api/cards/forge] Error:", message);
      res.status(500).json({ error: message });
    }
  });

  const httpServer = http.createServer(app);

  // WebSocketServer para conversación de voz en tiempo real con Gemini Live (gemini-3.8-live)
  const wss = new WebSocketServer({ noServer: true, maxPayload: WS_MAX_PAYLOAD_BYTES });

  httpServer.on("upgrade", (request, socket, head) => {
    try {
      const host = request.headers.host || `localhost:${PORT}`;
      const parsedUrl = new URL(request.url || "/", `http://${host}`);
      if (parsedUrl.pathname === "/api/oracle-live") {
        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit("connection", ws, request, parsedUrl);
        });
      }
      // Si no es /api/oracle-live, dejamos que otros listeners (p. ej. Vite en dev) lo gestionen si aplica
    } catch {
      socket.destroy();
    }
  });

  wss.on(
    "connection",
    (clientWs: WebSocket, _req: http.IncomingMessage, parsedUrl?: URL) => {
      const requestedVoice = parsedUrl?.searchParams.get("voice") || "Kore";
      const voiceName = VALID_VOICES.has(requestedVoice) ? requestedVoice : "Kore";
      const initialContext = (parsedUrl?.searchParams.get("context") || "").slice(
        0,
        MAX_ORACLE_CONTEXT_CHARS
      );

      let closed = false;
      const safeSend = (payload: Record<string, unknown>) => {
        if (!closed && clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(JSON.stringify(payload));
        }
      };

      let aiClient: GoogleGenAI;
      try {
        aiClient = createGeminiClient();
      } catch (err) {
        safeSend({
          type: "error",
          message:
            err instanceof Error
              ? err.message
              : "No se pudo inicializar el cliente de voz del Oráculo.",
        });
        clientWs.close();
        return;
      }

      const sessionPromise = aiClient.live.connect({
        model: "gemini-3.8-live",
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction: buildOracleSystemInstruction(initialContext),
        },
        callbacks: {
          onopen: () => {
            safeSend({ type: "ready", voiceName });
          },
          onmessage: (message: LiveServerMessage) => {
            const parts = message.serverContent?.modelTurn?.parts ?? [];
            for (const part of parts) {
              if (part.inlineData?.data) {
                safeSend({
                  type: "audio",
                  audio: part.inlineData.data,
                });
              }
            }

            const outText = message.serverContent?.outputTranscription?.text;
            if (outText) {
              safeSend({
                type: "outputTranscription",
                text: outText,
              });
            }

            const inText = message.serverContent?.inputTranscription?.text;
            if (inText) {
              safeSend({
                type: "inputTranscription",
                text: inText,
              });
            }

            if (message.serverContent?.interrupted) {
              safeSend({ type: "interrupted", interrupted: true });
            }

            if (message.serverContent?.turnComplete) {
              safeSend({ type: "turnComplete" });
            }
          },
          onerror: (err: unknown) => {
            const msg =
              err instanceof Error
                ? err.message
                : "Incidencia en el canal de voz con el Oráculo.";
            console.error("[/api/oracle-live] Gemini Live error:", msg);
            safeSend({ type: "error", message: msg });
          },
          onclose: () => {
            if (!closed) {
              closed = true;
              if (clientWs.readyState === WebSocket.OPEN) {
                clientWs.close();
              }
            }
          },
        },
      });

      sessionPromise.catch((err: unknown) => {
        const msg =
          err instanceof Error
            ? err.message
            : "No fue posible abrir la sesión en vivo con el Oráculo.";
        console.error("[/api/oracle-live] Connect error:", msg);
        safeSend({ type: "error", message: msg });
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.close();
        }
      });

      clientWs.on("message", (raw) => {
        let parsed: {
          type?: string;
          audio?: string;
          text?: string;
        };
        try {
          parsed = JSON.parse(raw.toString());
        } catch {
          return;
        }

        sessionPromise
          .then((session) => {
            if (closed) return;
            if (parsed.audio) {
              session.sendRealtimeInput({
                audio: {
                  data: parsed.audio,
                  mimeType: "audio/pcm;rate=16000",
                },
              });
            } else if (parsed.type === "text" && parsed.text?.trim()) {
              session.sendRealtimeInput({
                text: parsed.text.trim(),
              });
            }
          })
          .catch(() => {
            // La promesa de sesión ya notifica errores arriba
          });
      });

      clientWs.on("close", () => {
        closed = true;
        sessionPromise
          .then((session) => {
            try {
              session.close();
            } catch {
              // ignore close errors
            }
          })
          .catch(() => {});
      });

      clientWs.on("error", () => {
        closed = true;
        sessionPromise
          .then((session) => {
            try {
              session.close();
            } catch {
              // ignore
            }
          })
          .catch(() => {});
      });
    }
  );

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(
      "/assets",
      express.static(path.join(distPath, "assets"), {
        maxAge: "365d",
        immutable: true,
      })
    );
    app.use(express.static(distPath, { maxAge: "1h" }));
    app.use((_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Arcana server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start Arcana server:", err);
  process.exit(1);
});
