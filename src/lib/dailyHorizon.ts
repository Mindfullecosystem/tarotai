import type { Suit, TarotCardData } from "../data/tarot.ts";

export type ZodiacSignId =
  | "aries"
  | "tauro"
  | "geminis"
  | "cancer"
  | "leo"
  | "virgo"
  | "libra"
  | "escorpio"
  | "sagitario"
  | "capricornio"
  | "acuario"
  | "piscis";

export type ClassicalElement = "Fuego" | "Tierra" | "Aire" | "Agua";

export interface ZodiacSignInfo {
  id: ZodiacSignId;
  name: string;
  symbol: string;
  element: ClassicalElement;
  rulingBody: string;
  dateRangeLabel: string;
  seasonalTheme: string;
}

export const ZODIAC_SIGNS: readonly ZodiacSignInfo[] = [
  {
    id: "aries",
    name: "Aries",
    symbol: "♈\uFE0E",
    element: "Fuego",
    rulingBody: "Marte",
    dateRangeLabel: "21 mar – 19 abr",
    seasonalTheme: "el impulso inaugural y la decisión valiente",
  },
  {
    id: "tauro",
    name: "Tauro",
    symbol: "♉\uFE0E",
    element: "Tierra",
    rulingBody: "Venus",
    dateRangeLabel: "20 abr – 20 may",
    seasonalTheme: "la calma fértil, el cuerpo y lo perdurable",
  },
  {
    id: "geminis",
    name: "Géminis",
    symbol: "♊\uFE0E",
    element: "Aire",
    rulingBody: "Mercurio",
    dateRangeLabel: "21 may – 20 jun",
    seasonalTheme: "la curiosidad despierta y los puentes de palabra",
  },
  {
    id: "cancer",
    name: "Cáncer",
    symbol: "♋\uFE0E",
    element: "Agua",
    rulingBody: "Luna",
    dateRangeLabel: "21 jun – 22 jul",
    seasonalTheme: "el refugio emocional y la memoria viva",
  },
  {
    id: "leo",
    name: "Leo",
    symbol: "♌\uFE0E",
    element: "Fuego",
    rulingBody: "Sol",
    dateRangeLabel: "23 jul – 22 ago",
    seasonalTheme: "la expresión generosa y la claridad de corazón",
  },
  {
    id: "virgo",
    name: "Virgo",
    symbol: "♍\uFE0E",
    element: "Tierra",
    rulingBody: "Mercurio",
    dateRangeLabel: "23 ago – 22 sep",
    seasonalTheme: "el oficio atento, el orden sereno y la cosecha",
  },
  {
    id: "libra",
    name: "Libra",
    symbol: "♎\uFE0E",
    element: "Aire",
    rulingBody: "Venus",
    dateRangeLabel: "23 sep – 22 oct",
    seasonalTheme: "la reciprocidad justa y la armonía en el vínculo",
  },
  {
    id: "escorpio",
    name: "Escorpio",
    symbol: "♏\uFE0E",
    element: "Agua",
    rulingBody: "Plutón y Marte",
    dateRangeLabel: "23 oct – 21 nov",
    seasonalTheme: "la alquimia interior, la verdad honda y la renovación",
  },
  {
    id: "sagitario",
    name: "Sagitario",
    symbol: "♐\uFE0E",
    element: "Fuego",
    rulingBody: "Júpiter",
    dateRangeLabel: "22 nov – 21 dic",
    seasonalTheme: "la visión amplia, el sentido y la travesía",
  },
  {
    id: "capricornio",
    name: "Capricornio",
    symbol: "♑\uFE0E",
    element: "Tierra",
    rulingBody: "Saturno",
    dateRangeLabel: "22 dic – 19 ene",
    seasonalTheme: "la estructura paciente y la maestría del tiempo",
  },
  {
    id: "acuario",
    name: "Acuario",
    symbol: "♒\uFE0E",
    element: "Aire",
    rulingBody: "Urano y Saturno",
    dateRangeLabel: "20 ene – 18 feb",
    seasonalTheme: "la lucidez libre y la mirada hacia el porvenir",
  },
  {
    id: "piscis",
    name: "Piscis",
    symbol: "♓\uFE0E",
    element: "Agua",
    rulingBody: "Neptuno y Júpiter",
    dateRangeLabel: "19 feb – 20 mar",
    seasonalTheme: "la sensibilidad sutil, la compasión y el sueño lúcido",
  },
] as const;

export interface PulledCardSummary {
  cardId: string;
  name: string;
  numeral: string;
  suit: Suit;
  element: string;
  reversed: boolean;
  position: string;
  pulledAt: string;
  spreadLabel: string;
  keywords: string[];
}

export interface DailyHorizonRequest {
  dateIso: string; // YYYY-MM-DD
  zodiacSignId?: ZodiacSignId | "auto";
  pulledCards: PulledCardSummary[];
}

export interface DailyHorizonReading {
  dateIso: string;
  formattedDate: string;
  solarSign: ZodiacSignInfo;
  activeSign: ZodiacSignInfo;
  isPersonalSign: boolean;
  moonPhaseName: string;
  moonIlluminationPct: number;
  dominantElement: string;
  headline: string;
  horoscope: string;
  cardEcho: string;
  favorableFocus: string;
  ritualAction: string;
  referencedCards: string[];
  generatedAt: string;
  source: "oracle-ai" | "celestial-ephemeris";
}

export const SYNODIC_DAYS = 29.53058867;
export const KNOWN_NEW_MOON_UTC = Date.UTC(2000, 0, 6, 18, 14);

export function parseLocalIsoDate(dateIso: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso.trim());
  if (!match) {
    return new Date();
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  // Usamos mediodía local/UTC para evitar saltos por huso horario
  return new Date(Date.UTC(year, month, day, 12, 0, 0));
}

export function formatLocalDateIso(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getZodiacById(id?: string | null): ZodiacSignInfo | undefined {
  if (!id || id === "auto") return undefined;
  return ZODIAC_SIGNS.find((z) => z.id === id);
}

/**
 * Calcula el signo solar tropical correspondiente a una fecha dada.
 */
export function getSolarZodiacForDate(date = new Date()): ZodiacSignInfo {
  const month = date.getUTCMonth() + 1; // 1..12
  const day = date.getUTCDate(); // 1..31
  const md = month * 100 + day;

  if (md >= 321 && md <= 419) return ZODIAC_SIGNS[0]; // Aries
  if (md >= 420 && md <= 520) return ZODIAC_SIGNS[1]; // Tauro
  if (md >= 521 && md <= 620) return ZODIAC_SIGNS[2]; // Géminis
  if (md >= 621 && md <= 722) return ZODIAC_SIGNS[3]; // Cáncer
  if (md >= 723 && md <= 822) return ZODIAC_SIGNS[4]; // Leo
  if (md >= 823 && md <= 922) return ZODIAC_SIGNS[5]; // Virgo
  if (md >= 923 && md <= 1022) return ZODIAC_SIGNS[6]; // Libra
  if (md >= 1023 && md <= 1121) return ZODIAC_SIGNS[7]; // Escorpio
  if (md >= 1122 && md <= 1221) return ZODIAC_SIGNS[8]; // Sagitario
  if (md >= 1222 || md <= 119) return ZODIAC_SIGNS[9]; // Capricornio
  if (md >= 120 && md <= 218) return ZODIAC_SIGNS[10]; // Acuario
  return ZODIAC_SIGNS[11]; // Piscis
}

/**
 * Calcula la fase lunar sinódica y su porcentaje de iluminación.
 */
export function computeLunarPhaseInfo(date = new Date()): {
  fraction: number;
  illuminationPct: number;
  name: string;
} {
  const days = (date.getTime() - KNOWN_NEW_MOON_UTC) / 86400000;
  const fraction = (((days % SYNODIC_DAYS) + SYNODIC_DAYS) % SYNODIC_DAYS) / SYNODIC_DAYS;
  const illum = (1 - Math.cos(2 * Math.PI * fraction)) / 2;
  const illuminationPct = Math.round(illum * 100);
  const names = [
    "Luna nueva",
    "Creciente iluminante",
    "Cuarto creciente",
    "Gibosa creciente",
    "Luna llena",
    "Gibosa menguante",
    "Cuarto menguante",
    "Menguante balsámica",
  ];
  const name = names[Math.round(fraction * 8) % 8];
  return { fraction, illuminationPct, name };
}

export function getLunarPhaseWithArticle(phaseName: string): string {
  const lower = phaseName.trim().toLowerCase();
  const article = lower.startsWith("cuarto ") ? "el" : "la";
  return `${article} ${lower}`;
}

function normalizeCardLookupName(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function inferElementForCard(card: TarotCardData): string {
  if (card.element) return card.element;
  if (card.suit === "copas") return "Agua";
  if (card.suit === "oros") return "Tierra";
  if (card.suit === "espadas") return "Aire";
  if (card.suit === "bastos") return "Fuego";
  return "Éter";
}

/**
 * Parsea una celda de Google Sheets como "Dos de Aguas (II · Al derecho)" o "La Estrella (XVII · Invertida)".
 */
export function parseSheetCardSlot(
  rawCell: string | undefined,
  deck: TarotCardData[]
): { card: TarotCardData; reversed: boolean } | null {
  if (!rawCell) return null;
  const trimmed = rawCell.trim();
  if (!trimmed || trimmed === "—") return null;

  const parenIdx = trimmed.indexOf("(");
  const baseName = (parenIdx > 0 ? trimmed.slice(0, parenIdx) : trimmed).trim();
  const normalizedTarget = normalizeCardLookupName(baseName);
  if (!normalizedTarget) return null;

  const reversed = /invertid/i.test(trimmed);

  // Coincidencia directa o convirtiendo Agua/Fuego/Tierra/Viento (y legado Aguas/Fuegos/Luces/Raíces/Vientos) a nombres canónicos
  const normalizeAlias = (value: string) =>
    value
      .replace(/\bla papisa\b/g, "la sacerdotisa")
      .replace(/\bde aguas?\b/g, "de copas")
      .replace(/\bde fuegos?\b/g, "de bastos")
      .replace(/\bde tierr?as?\b/g, "de oros")
      .replace(/\bde luces\b/g, "de oros")
      .replace(/\bde raices\b/g, "de oros")
      .replace(/\bde vientos?\b/g, "de espadas")
      .replace(/\bpaje de\b/g, "sota de")
      .replace(/\bguardian de\b/g, "sota de")
      .replace(/\bcaballero de\b/g, "caballo de")
      .replace(/\bexploradora? de\b/g, "caballo de")
      .replace(/\bsanadora de\b/g, "reina de")
      .replace(/\bsabio de\b/g, "rey de");

  const canonicalTarget = normalizeAlias(normalizedTarget);

  const matched = deck.find((c) => {
    const norm = normalizeCardLookupName(c.name);
    return norm === normalizedTarget || normalizeAlias(norm) === canonicalTarget;
  });

  if (!matched) return null;
  return { card: matched, reversed };
}

/**
 * Extrae, ordena (más recientes primero) y deduplica las cartas previamente tiradas
 * combinando lecturas en memoria/localStorage y filas exportadas a Google Sheets.
 */
export function extractPulledCardsHistory(params: {
  sessionReadings: Array<{
    completedAt: string;
    spreadLabel: string;
    cards: Array<{ position: string; card: TarotCardData; reversed: boolean }>;
  }>;
  sheetRows?: string[][];
  deck: TarotCardData[];
  maxCards?: number;
  preferDeckNames?: boolean;
}): PulledCardSummary[] {
  const maxCards = params.maxCards ?? 6;
  const seenIds = new Set<string>();
  const collected: PulledCardSummary[] = [];

  const sortedReadings = [...params.sessionReadings].sort((a, b) =>
    b.completedAt.localeCompare(a.completedAt)
  );

  for (const reading of sortedReadings) {
    for (const entry of reading.cards) {
      if (collected.length >= maxCards) return collected;
      const resolvedFromDeck =
        params.deck.find((d) => d.id === entry.card.id) ?? entry.card;
      if (seenIds.has(resolvedFromDeck.id)) continue;
      seenIds.add(resolvedFromDeck.id);

      const keywords = entry.reversed
        ? resolvedFromDeck.reversed
        : resolvedFromDeck.upright;
      const resolvedName = params.preferDeckNames
        ? resolvedFromDeck.name
        : entry.card.name?.trim() || resolvedFromDeck.name;

      collected.push({
        cardId: resolvedFromDeck.id,
        name: resolvedName,
        numeral: resolvedFromDeck.numeral,
        suit: resolvedFromDeck.suit,
        element: inferElementForCard(resolvedFromDeck),
        reversed: entry.reversed,
        position: entry.position,
        pulledAt: reading.completedAt,
        spreadLabel: reading.spreadLabel,
        keywords: keywords.slice(0, 3),
      });
    }
  }

  // Si hay filas en Google Sheets (saltando cabecera en índice 0), leemos desde las más recientes al final
  const rows = params.sheetRows ?? [];
  if (rows.length > 1 && collected.length < maxCards) {
    const dataRows = rows.slice(1).reverse();
    const slotPositions = ["Pasado / Carta I", "Presente / Carta II", "Futuro / Carta III"];
    for (const row of dataRows) {
      const rowDate = row[1] || "";
      const spreadLabel = row[3] || "Bitácora Sheets";
      for (let s = 0; s < 3; s++) {
        if (collected.length >= maxCards) return collected;
        const parsed = parseSheetCardSlot(row[5 + s], params.deck);
        if (!parsed || seenIds.has(parsed.card.id)) continue;
        seenIds.add(parsed.card.id);
        const keywords = parsed.reversed
          ? parsed.card.reversed
          : parsed.card.upright;
        collected.push({
          cardId: parsed.card.id,
          name: parsed.card.name,
          numeral: parsed.card.numeral,
          suit: parsed.card.suit,
          element: inferElementForCard(parsed.card),
          reversed: parsed.reversed,
          position: slotPositions[s],
          pulledAt: rowDate,
          spreadLabel,
          keywords: keywords.slice(0, 3),
        });
      }
    }
  }

  return collected;
}

/**
 * Determina el elemento dominante entre el signo activo y las cartas previas.
 */
export function computeElementalResonance(params: {
  activeSign: ZodiacSignInfo;
  pulledCards: PulledCardSummary[];
}): { dominantElement: string; counts: Record<string, number> } {
  const counts: Record<string, number> = {
    Fuego: 0,
    Tierra: 0,
    Aire: 0,
    Agua: 0,
    Éter: 0,
  };
  counts[params.activeSign.element] = (counts[params.activeSign.element] ?? 0) + 1;

  for (const c of params.pulledCards) {
    const el = c.element || "Éter";
    counts[el] = (counts[el] ?? 0) + 1;
  }

  let bestElement: string = params.activeSign.element;
  let bestScore = -1;
  for (const [el, score] of Object.entries(counts)) {
    if (score > bestScore) {
      bestScore = score;
      bestElement = el;
    }
  }

  return { dominantElement: bestElement, counts };
}

export function buildHorizonCacheKey(
  req: DailyHorizonRequest,
  deckMode = "custom"
): string {
  const signPart = req.zodiacSignId || "auto";
  const cardsPart = req.pulledCards
    .map((c) => `${c.cardId}:${c.reversed ? "R" : "U"}:${c.name}`)
    .join("|");
  return `${req.dateIso}::${signPart}::${deckMode}::${cardsPart || "no-cards"}`;
}

function deterministicHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

const ELEMENT_RITUALS: Record<string, string[]> = {
  Agua: [
    "Bebe un vaso de agua en silencio antes de tu primera conversación importante y pon nombre a lo que sientes sin juzgarlo.",
    "Dedica cinco minutos al caer la tarde a soltar por escrito una preocupación que no te corresponde sostener hoy.",
    "Escucha la primera intuición corporal ante una decisión; hoy la sensibilidad percibe antes que el cálculo.",
  ],
  Tierra: [
    "Elige una sola tarea concreta que lleve días esperando y ciérrala con calma artesanal antes del mediodía.",
    "Camina unos minutos sin pantallas y ordena un rincón físico de tu mesa para anclar claridad mental.",
    "Honra tu ritmo material hoy: da prioridad a lo tangible, duradero y bien cimentado frente a la prisa.",
  ],
  Fuego: [
    "Da el primer paso visible en aquello que vienes posponiendo: un mensaje claro o un gesto directo abrirá camino.",
    "Canaliza la energía del día en una acción creativa breve pero intensa antes de dispersarte en lo accesorio.",
    "Defiende tu entusiasmo con foco: di que sí a lo que enciende tu propósito y descarta compromisos tibios.",
  ],
  Aire: [
    "Formula en una sola frase limpia la pregunta o acuerdo que necesitas aclarar hoy con otra persona.",
    "Abre espacio mental ventilando tu agenda: deja un margen libre entre tareas para que una idea nueva decante.",
    "Observa la situación desde cierta altura antes de responder; la palabra precisa valdrá el doble que la inmediata.",
  ],
  Éter: [
    "Guarda un minuto de quietud consciente al mitad del día para recordar qué intención mayor guía tus pasos.",
    "Observa qué sincronicidad o conversación inesperada se repite hoy: ahí reside la pista útil de la jornada.",
  ],
};

const ELEMENT_FOCUSES: Record<string, string[]> = {
  Agua: [
    "Vínculos honestos, escucha empática y memoria emocional",
    "Intuición serena, acuerdos afectivos y cuidado interior",
  ],
  Tierra: [
    "Decisiones prácticas, constancia fértil y bienestar material",
    "Raíces firmes, organización realista y frutos a medio plazo",
  ],
  Fuego: [
    "Iniciativa creativa, coraje tranquilo y dirección clara",
    "Impulso vital, liderazgo cercano y expresión auténtica",
  ],
  Aire: [
    "Claridad de palabra, discernimiento limpio y nuevas perspectivas",
    "Diálogo lúcido, acuerdos equilibrados y ligereza mental",
  ],
  Éter: [
    "Visión integradora, propósito profundo y apertura al cambio",
    "Síntesis interior, equilibrio de ciclos y atención plena",
  ],
};

/**
 * Genera de forma determinista y rica el Horizonte Diario completo a partir de la fecha,
 * el tránsito solar/lunar, el signo elegido y las cartas previamente extraídas por quien consulta.
 */
export function composeDeterministicDailyHorizon(
  req: DailyHorizonRequest,
  now = new Date()
): DailyHorizonReading {
  const targetDate = parseLocalIsoDate(req.dateIso);
  const solarSign = getSolarZodiacForDate(targetDate);
  const personalSign = getZodiacById(req.zodiacSignId);
  const activeSign = personalSign ?? solarSign;
  const isPersonalSign = Boolean(personalSign);

  const lunar = computeLunarPhaseInfo(targetDate);
  const { dominantElement } = computeElementalResonance({
    activeSign,
    pulledCards: req.pulledCards,
  });

  const rawFormattedDate = targetDate.toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const formattedDate =
    rawFormattedDate.charAt(0).toUpperCase() + rawFormattedDate.slice(1);

  const seed = buildHorizonCacheKey(req, "det");
  const hash = deterministicHash(seed);

  const cards = req.pulledCards;
  const referencedCards = cards.map((c) => c.name);

  let headline = "";
  let horoscope = "";
  let cardEcho = "";

  const lunarPhrase = getLunarPhaseWithArticle(lunar.name);
  const signIntro = isPersonalSign
    ? `Para ${activeSign.name}, bajo el Sol en ${solarSign.name} y ${lunarPhrase} (${lunar.illuminationPct}% de luz)`
    : `Con el Sol transitando ${solarSign.name} y ${lunarPhrase} al ${lunar.illuminationPct}%`;

  if (cards.length === 0) {
    const headlines = [
      `Umbral de ${activeSign.element.toLowerCase()} bajo el pulso de ${activeSign.name}`,
      `${lunar.name} en tiempo de ${solarSign.name}: claridad antes del paso`,
      `Compás de ${activeSign.name}: escuchar la marea del día`,
    ];
    headline = headlines[hash % headlines.length];
    horoscope = `${signIntro}, la jornada invita a sintonizar con ${activeSign.seasonalTheme}. Es un día propicio para distinguir lo esencial del ruido cotidiano, actuar sin precipitación y permitir que tus decisiones nazcan de una certeza serena más que de la urgencia externa.`;
    cardEcho =
      "Aún no has registrado cartas previas en tu estela reciente. Voltea la Carta del Día, completa una tirada de tres cartas o extrae una carta guía aquí mismo para entrelazar tus propios arcanos con el horóscopo de hoy.";
  } else if (cards.length === 1) {
    const lead = cards[0];
    const key1 = (lead.keywords[0] || "presencia").toLowerCase();
    const key2 = (lead.keywords[1] || "claridad").toLowerCase();
    headline = `${lead.name} ilumina el horizonte de ${activeSign.name}`;
    horoscope = `${signIntro}, el pulso de ${activeSign.seasonalTheme} dialoga hoy directamente con ${lead.name}. ${
      lead.reversed
        ? `Su aparición invertida sugiere atender con delicadeza cualquier sombra de ${key1} y revisar tus tiempos antes de forzar resultados.`
        : `Su energía al derecho respalda tus gestos de ${key1} y ${key2}, abriendo margen real para avanzar con confianza tranquila.`
    } Lo que hoy cuides con intención sostenida encontrará terreno fértil.`;
    cardEcho = `Tu extracción reciente de ${lead.name} (${lead.position} · ${
      lead.reversed ? "invertida" : "al derecho"
    }) actúa como faro rector: integra la cualidad de «${
      lead.keywords[0] || "atención"
    }» en tus conversaciones y elecciones de hoy.`;
  } else {
    const first = cards[0];
    const second = cards[1];
    const third = cards[2];
    const firstKw = (first.keywords[0] || "intuición").toLowerCase();
    const secondKw = (second.keywords[0] || "equilibrio").toLowerCase();

    headline = `Entre ${first.name} y ${second.name}: rumbo de ${dominantElement.toLowerCase()}`;
    horoscope = `${signIntro}, la jornada entrelaza ${activeSign.seasonalTheme} con la estela viva de tus últimas cartas. La presencia de ${first.name} invita a apoyarte en ${firstKw}, mientras ${second.name} ${
      second.reversed
        ? `aconseja destrabar con paciencia cualquier roce ligado a ${secondKw}`
        : `impulsa un movimiento sereno hacia ${secondKw}`
    }${
      third
        ? `, dejando que ${third.name} marque el horizonte de cierre del día.`
        : "."
    }`;

    const summaryList = cards
      .slice(0, 3)
      .map(
        (c) =>
          `${c.name} (${c.reversed ? "invertida" : "al derecho"}: ${
            c.keywords[0] ?? c.element
          })`
      )
      .join(" · ");
    cardEcho = `Tus ${cards.length} cartas recientes trazan un predominio de ${dominantElement}: ${summaryList}. Hoy no partes de cero; tu propio mazo te recuerda sostener coherencia entre lo que intuyes y lo que materializas.`;
  }

  const focusPool = ELEMENT_FOCUSES[dominantElement] ?? ELEMENT_FOCUSES.Éter;
  const ritualPool = ELEMENT_RITUALS[dominantElement] ?? ELEMENT_RITUALS.Éter;

  return {
    dateIso: req.dateIso,
    formattedDate,
    solarSign,
    activeSign,
    isPersonalSign,
    moonPhaseName: lunar.name,
    moonIlluminationPct: lunar.illuminationPct,
    dominantElement,
    headline,
    horoscope,
    cardEcho,
    favorableFocus: focusPool[hash % focusPool.length],
    ritualAction: ritualPool[(hash >> 3) % ritualPool.length],
    referencedCards,
    generatedAt: now.toISOString(),
    source: "celestial-ephemeris",
  };
}
