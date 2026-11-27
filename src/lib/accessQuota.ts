import {
  KNOWN_NEW_MOON_UTC,
  parseLocalIsoDate,
  SYNODIC_DAYS,
} from "./dailyHorizon.ts";

export const VOICE_TRIAL_MAX_SECONDS = 120; // 2 minutos de voz en vivo de cortesía
export const ORACLE_WRITTEN_COURTESY_MAX_TURNS = 3; // 3 intervenciones escritas de cortesía
export const PASS_DURATION_DAYS = 30; // Acceso de 30 días para el Pase Digital «Círculo Lunar»
const HALF_LUNATION_MS = (SYNODIC_DAYS / 2) * 86400000;

export type PlanKind =
  | "digital_pass"
  | "async_reading"
  | "live_session"
  | "physical_deck";

export interface CatalogPlan {
  id: string;
  kind: PlanKind;
  name: string;
  price: number;
  duration: string;
  tag?: string;
  includes: string[];
  ctaLabel: string;
  requiresSchedule?: boolean;
  requiresShipping?: boolean;
}

export const DIGITAL_PASS_PLAN: CatalogPlan = {
  id: "pase-lunar",
  kind: "digital_pass",
  name: "Pase Digital «Círculo Lunar»",
  price: 9.9,
  duration: "Acceso ilimitado · 30 días",
  includes: [
    "Tiradas profundas de 3 cartas sin límite",
    "Oráculo de voz con memoria evolutiva de tu Grimorio",
    "Lectura de fin de ciclo (30 días) en tu Diario Lunar",
  ],
  ctaLabel: "Activar Pase Círculo Lunar",
};

export const ASYNC_READING_PLAN: CatalogPlan = {
  id: "lectura-grabada",
  kind: "async_reading",
  name: "Lectura Personal Grabada",
  price: 19.0,
  duration: "Audio 15 min · Entrega < 24 h",
  includes: [
    "Envías tu pregunta y contexto sin cuadrar horarios",
    "Audio privado de Elena Morales (15 min) con tu tirada",
    "Fotografía real de tus cartas + síntesis escrita en PDF",
  ],
  ctaLabel: "Encargar lectura grabada",
};

export const LIVE_SESSION_PLAN: CatalogPlan = {
  id: "sesion-directo",
  kind: "live_session",
  name: "Sesión Privada 1 a 1 en Directo",
  price: 45.0,
  duration: "45 minutos en vivo",
  tag: "La más elegida",
  requiresSchedule: true,
  includes: [
    "Encuentro individual por videollamada o solo voz",
    "Cruz Celta completa de 10 cartas con Elena Morales",
    "Grabación íntegra de la sesión + hoja de ruta en PDF",
  ],
  ctaLabel: "Reservar sesión en directo",
};

export const PHYSICAL_DECK_SOLO_PLAN: CatalogPlan = {
  id: "mazo-solo",
  kind: "physical_deck",
  name: "Mazo Físico «Agua, Fuego, Tierra y Viento»",
  price: 39.0,
  duration: "78 cartas completas + envío incluido",
  requiresShipping: true,
  includes: [
    "Las 78 cartas completas (Mayores + 4 palos) en algodón 350 g",
    "Cantos dorados mates, estuche rígido y libreto impreso",
    "Preparación 24–48 h · Envío certificado con seguimiento",
  ],
  ctaLabel: "Pedir mazo físico (39,00 €)",
};

export const PHYSICAL_DECK_BUNDLE_PLAN: CatalogPlan = {
  id: "mazo-pack",
  kind: "physical_deck",
  name: "Pack Mazo Completo + Sesión 45 min",
  price: 69.0,
  duration: "78 cartas impresas + 45 min en vivo",
  tag: "Ahorras 15 €",
  requiresShipping: true,
  requiresSchedule: true,
  includes: [
    "Mazo completo «Agua, Fuego, Tierra y Viento» certificado",
    "Sesión Privada 1 a 1 en directo (45 min) con Elena",
    "Grabación íntegra + guía en PDF (valor conjunto 84 €)",
  ],
  ctaLabel: "Reservar pack completo (69,00 €)",
};

export const ALL_CATALOG_PLANS: CatalogPlan[] = [
  DIGITAL_PASS_PLAN,
  ASYNC_READING_PLAN,
  LIVE_SESSION_PLAN,
  PHYSICAL_DECK_SOLO_PLAN,
  PHYSICAL_DECK_BUNDLE_PLAN,
];

export function getCatalogPlanById(planId: string): CatalogPlan {
  return (
    ALL_CATALOG_PLANS.find((p) => p.id === planId) ?? DIGITAL_PASS_PLAN
  );
}

export function formatEuroPrice(price: number): string {
  return `${price.toFixed(2).replace(".", ",")} €`;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getLunarHalfCycleIndex(date: Date = new Date()): number {
  const noonUtc = parseLocalIsoDate(getLocalDateKey(date));
  return Math.floor((noonUtc.getTime() - KNOWN_NEW_MOON_UTC) / HALF_LUNATION_MS);
}

export function getLunarHalfCycleKey(date: Date = new Date()): string {
  return `LH-${getLunarHalfCycleIndex(date)}`;
}

export function getNextLunarPhaseResetFormatted(
  date: Date = new Date()
): string {
  const nextHalfIdx = getLunarHalfCycleIndex(date) + 1;
  const nextTransitionMs = KNOWN_NEW_MOON_UTC + nextHalfIdx * HALF_LUNATION_MS;
  const nextDate = new Date(nextTransitionMs);
  const phaseLabel = nextHalfIdx % 2 === 0 ? "Luna Nueva" : "Luna Llena";
  const formattedDay = nextDate.toLocaleDateString("es-ES", {
    day: "numeric",
    month: "long",
  });
  return `próxima ${phaseLabel} (${formattedDay})`;
}

export function formatDurationMmSs(seconds: number): string {
  if (!Number.isFinite(seconds)) return "Ilimitado";
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export interface AccessQuotaState {
  memberEmail: string;
  memberName: string;
  emailUnlockedAtIso: string | null;
  emailUnlockedCycleKey: string | null;
  passExpiresAtIso: string | null;
  totalDeepSpreadsUsed: number;
  deepSpreadsByCycle: Record<string, number>;
  singleSpreadsByDate: Record<string, number>;
  voiceSecondsUsed: number;
  oracleWrittenTurnsUsed: number;
}

export function createInitialAccessQuotaState(): AccessQuotaState {
  return {
    memberEmail: "",
    memberName: "",
    emailUnlockedAtIso: null,
    emailUnlockedCycleKey: null,
    passExpiresAtIso: null,
    totalDeepSpreadsUsed: 0,
    deepSpreadsByCycle: {},
    singleSpreadsByDate: {},
    voiceSecondsUsed: 0,
    oracleWrittenTurnsUsed: 0,
  };
}

export function sanitizeAccessQuotaState(raw: unknown): AccessQuotaState {
  const base = createInitialAccessQuotaState();
  if (!raw || typeof raw !== "object") return base;
  const obj = raw as Record<string, unknown>;

  const cleanNumberMap = (val: unknown): Record<string, number> => {
    if (!val || typeof val !== "object") return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (typeof v === "number" && Number.isFinite(v) && v >= 0) {
        out[k] = Math.floor(v);
      }
    }
    return out;
  };

  return {
    memberEmail: typeof obj.memberEmail === "string" ? obj.memberEmail.trim() : "",
    memberName: typeof obj.memberName === "string" ? obj.memberName.trim() : "",
    emailUnlockedAtIso:
      typeof obj.emailUnlockedAtIso === "string" ? obj.emailUnlockedAtIso : null,
    emailUnlockedCycleKey:
      typeof obj.emailUnlockedCycleKey === "string"
        ? obj.emailUnlockedCycleKey
        : null,
    passExpiresAtIso:
      typeof obj.passExpiresAtIso === "string" ? obj.passExpiresAtIso : null,
    totalDeepSpreadsUsed:
      typeof obj.totalDeepSpreadsUsed === "number" &&
      Number.isFinite(obj.totalDeepSpreadsUsed) &&
      obj.totalDeepSpreadsUsed >= 0
        ? Math.floor(obj.totalDeepSpreadsUsed)
        : 0,
    deepSpreadsByCycle: cleanNumberMap(obj.deepSpreadsByCycle),
    singleSpreadsByDate: cleanNumberMap(obj.singleSpreadsByDate),
    voiceSecondsUsed:
      typeof obj.voiceSecondsUsed === "number" &&
      Number.isFinite(obj.voiceSecondsUsed) &&
      obj.voiceSecondsUsed >= 0
        ? Math.floor(obj.voiceSecondsUsed)
        : 0,
    oracleWrittenTurnsUsed:
      typeof obj.oracleWrittenTurnsUsed === "number" &&
      Number.isFinite(obj.oracleWrittenTurnsUsed) &&
      obj.oracleWrittenTurnsUsed >= 0
        ? Math.floor(obj.oracleWrittenTurnsUsed)
        : 0,
  };
}

export function isPassActive(
  state: AccessQuotaState,
  now: Date = new Date()
): boolean {
  if (!state.passExpiresAtIso) return false;
  const expMs = Date.parse(state.passExpiresAtIso);
  if (Number.isNaN(expMs)) return false;
  return expMs > now.getTime();
}

export function formatPassExpiry(
  state: AccessQuotaState,
  now: Date = new Date()
): string | null {
  if (!isPassActive(state, now) || !state.passExpiresAtIso) return null;
  const exp = new Date(state.passExpiresAtIso);
  return exp.toLocaleDateString("es-ES", {
    day: "numeric",
    month: "long",
  });
}

export type SpreadAccessReason =
  | "pass_active"
  | "free_daily_single"
  | "daily_single_exhausted"
  | "welcome_free"
  | "email_bonus"
  | "lunar_fortnight_free"
  | "needs_email"
  | "needs_pass";

export interface SpreadAccessEvaluation {
  allowed: boolean;
  reason: SpreadAccessReason;
  statusText: string;
  nextResetLabel?: string;
  canSwitchToFreeDailySingle: boolean;
}

export function evaluateSpreadAccess(
  state: AccessQuotaState,
  cardCount: number,
  now: Date = new Date()
): SpreadAccessEvaluation {
  if (isPassActive(state, now)) {
    const expiry = formatPassExpiry(state, now);
    return {
      allowed: true,
      reason: "pass_active",
      statusText: expiry
        ? `Pase Círculo Lunar activo hasta el ${expiry} · Tiradas y voz sin límite`
        : "Pase Círculo Lunar activo · Tiradas y voz sin límite",
      canSwitchToFreeDailySingle: false,
    };
  }

  const dateKey = getLocalDateKey(now);
  const singleUsedToday = state.singleSpreadsByDate[dateKey] ?? 0;
  const freeSingleAvailableToday = singleUsedToday < 1;

  if (cardCount === 1) {
    if (freeSingleAvailableToday) {
      return {
        allowed: true,
        reason: "free_daily_single",
        statusText: "Consejo de 1 carta · Tu tirada rápida gratuita de hoy está disponible",
        canSwitchToFreeDailySingle: false,
      };
    }
    const tomorrow = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1
    ).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
    return {
      allowed: false,
      reason: "daily_single_exhausted",
      statusText: `Consejo gratuito de hoy completado · Próxima carta rápida mañana (${tomorrow})`,
      nextResetLabel: tomorrow,
      canSwitchToFreeDailySingle: false,
    };
  }

  // Tiradas profundas (3 cartas): 1.ª bienvenida gratis -> correo -> 2.ª inmediata -> 1 por cada Luna Nueva / Luna Llena (~14,7 días)
  const hasEmail = Boolean(state.memberEmail.trim());
  if (!hasEmail) {
    if (state.totalDeepSpreadsUsed < 1) {
      return {
        allowed: true,
        reason: "welcome_free",
        statusText:
          "Cortesía de bienvenida · Tu 1.ª lectura profunda de 3 cartas es gratuita",
        canSwitchToFreeDailySingle: freeSingleAvailableToday,
      };
    }
    return {
      allowed: false,
      reason: "needs_email",
      statusText:
        "1.ª lectura de cortesía completada · Únete gratis al Círculo Lunar para desbloquear tu 2.ª tirada profunda",
      canSwitchToFreeDailySingle: freeSingleAvailableToday,
    };
  }

  const cycleKey = getLunarHalfCycleKey(now);
  const usedThisCycle = state.deepSpreadsByCycle[cycleKey] ?? 0;
  const cycleAllowance = state.emailUnlockedCycleKey === cycleKey ? 2 : 1;

  if (usedThisCycle < cycleAllowance) {
    const remaining = cycleAllowance - usedThisCycle;
    const isBonus =
      state.emailUnlockedCycleKey === cycleKey && usedThisCycle === 1;
    return {
      allowed: true,
      reason: isBonus ? "email_bonus" : "lunar_fortnight_free",
      statusText: isBonus
        ? `Círculo Lunar (${state.memberEmail}) · Tu 2.ª lectura profunda desbloqueada está lista`
        : `Círculo Lunar (${state.memberEmail}) · ${remaining} ${
            remaining === 1
              ? "lectura profunda de cortesía disponible"
              : "lecturas profundas de cortesía disponibles"
          } en esta lunación`,
      canSwitchToFreeDailySingle: freeSingleAvailableToday,
    };
  }

  const nextLunarPhase = getNextLunarPhaseResetFormatted(now);
  return {
    allowed: false,
    reason: "needs_pass",
    statusText: `Cortesía lunar completada · Próxima lectura profunda gratuita en la ${nextLunarPhase}`,
    nextResetLabel: `la ${nextLunarPhase}`,
    canSwitchToFreeDailySingle: freeSingleAvailableToday,
  };
}

export function applyCompletedSpread(
  state: AccessQuotaState,
  cardCount: number,
  now: Date = new Date()
): AccessQuotaState {
  if (cardCount === 1) {
    const dateKey = getLocalDateKey(now);
    return {
      ...state,
      singleSpreadsByDate: {
        ...state.singleSpreadsByDate,
        [dateKey]: (state.singleSpreadsByDate[dateKey] ?? 0) + 1,
      },
    };
  }

  const cycleKey = getLunarHalfCycleKey(now);
  return {
    ...state,
    totalDeepSpreadsUsed: state.totalDeepSpreadsUsed + 1,
    deepSpreadsByCycle: {
      ...state.deepSpreadsByCycle,
      [cycleKey]: (state.deepSpreadsByCycle[cycleKey] ?? 0) + 1,
    },
  };
}

export function applyEmailUnlock(
  state: AccessQuotaState,
  email: string,
  name: string = "",
  now: Date = new Date()
): AccessQuotaState {
  const cleanEmail = email.trim().toLowerCase();
  if (!isValidEmail(cleanEmail)) {
    throw new Error("Correo electrónico no válido.");
  }
  const cycleKey = getLunarHalfCycleKey(now);
  return {
    ...state,
    memberEmail: cleanEmail,
    memberName: name.trim() || state.memberName,
    emailUnlockedAtIso: state.emailUnlockedAtIso ?? now.toISOString(),
    emailUnlockedCycleKey: state.emailUnlockedCycleKey ?? cycleKey,
  };
}

export function applyPassActivation(
  state: AccessQuotaState,
  params: { email?: string; name?: string; durationDays?: number } = {},
  now: Date = new Date()
): AccessQuotaState {
  const days = params.durationDays ?? PASS_DURATION_DAYS;
  const baseMs = isPassActive(state, now) && state.passExpiresAtIso
    ? Date.parse(state.passExpiresAtIso)
    : now.getTime();
  const nextExpiry = new Date(baseMs + days * 86400000);
  const cleanEmail = params.email?.trim().toLowerCase() ?? "";

  return {
    ...state,
    memberEmail:
      cleanEmail && isValidEmail(cleanEmail) ? cleanEmail : state.memberEmail,
    memberName: params.name?.trim() || state.memberName,
    emailUnlockedAtIso:
      state.emailUnlockedAtIso ??
      (cleanEmail && isValidEmail(cleanEmail) ? now.toISOString() : null),
    emailUnlockedCycleKey:
      state.emailUnlockedCycleKey ??
      (cleanEmail && isValidEmail(cleanEmail) ? getLunarHalfCycleKey(now) : null),
    passExpiresAtIso: nextExpiry.toISOString(),
  };
}

export function mergeServerPassStatus(
  state: AccessQuotaState,
  serverPass: { email: string; name?: string; expiresAtIso: string },
  now: Date = new Date()
): AccessQuotaState {
  const cleanEmail = serverPass.email.trim().toLowerCase();
  const serverExpMs = Date.parse(serverPass.expiresAtIso);
  if (!isValidEmail(cleanEmail) || Number.isNaN(serverExpMs) || serverExpMs <= now.getTime()) {
    return state;
  }
  const localExpMs = state.passExpiresAtIso ? Date.parse(state.passExpiresAtIso) : 0;
  const bestExpiryIso =
    Number.isFinite(localExpMs) && localExpMs > serverExpMs
      ? state.passExpiresAtIso!
      : new Date(serverExpMs).toISOString();

  return {
    ...state,
    memberEmail: cleanEmail,
    memberName: serverPass.name?.trim() || state.memberName,
    emailUnlockedAtIso: state.emailUnlockedAtIso ?? now.toISOString(),
    emailUnlockedCycleKey: state.emailUnlockedCycleKey ?? getLunarHalfCycleKey(now),
    passExpiresAtIso: bestExpiryIso,
  };
}

export interface VoiceOracleAccessEvaluation {
  hasPass: boolean;
  canStartLiveVoice: boolean;
  remainingVoiceSeconds: number;
  remainingVoiceFormatted: string;
  canSendWrittenTurn: boolean;
  remainingWrittenTurns: number;
  statusText: string;
}

export function evaluateVoiceOracleAccess(
  state: AccessQuotaState,
  now: Date = new Date()
): VoiceOracleAccessEvaluation {
  const hasPass = isPassActive(state, now);
  if (hasPass) {
    return {
      hasPass: true,
      canStartLiveVoice: true,
      remainingVoiceSeconds: Number.POSITIVE_INFINITY,
      remainingVoiceFormatted: "Ilimitado",
      canSendWrittenTurn: true,
      remainingWrittenTurns: Number.POSITIVE_INFINITY,
      statusText: "Pase Círculo Lunar activo · Voz en vivo y diálogo sin límite",
    };
  }

  const remainingVoiceSeconds = Math.max(
    0,
    VOICE_TRIAL_MAX_SECONDS - state.voiceSecondsUsed
  );
  const remainingWrittenTurns = Math.max(
    0,
    ORACLE_WRITTEN_COURTESY_MAX_TURNS - state.oracleWrittenTurnsUsed
  );

  let statusText = "";
  if (remainingVoiceSeconds > 0) {
    statusText = `Prueba gratuita · ${formatDurationMmSs(
      remainingVoiceSeconds
    )} de voz en vivo disponibles`;
  } else if (remainingWrittenTurns > 0) {
    statusText = `Prueba de voz completada · Te quedan ${remainingWrittenTurns} ${
      remainingWrittenTurns === 1 ? "consulta escrita" : "consultas escritas"
    } de cortesía`;
  } else {
    statusText =
      "Prueba gratuita completada · Activa el Pase Círculo Lunar o reserva sesión con Elena";
  }

  return {
    hasPass: false,
    canStartLiveVoice: remainingVoiceSeconds > 0,
    remainingVoiceSeconds,
    remainingVoiceFormatted: formatDurationMmSs(remainingVoiceSeconds),
    canSendWrittenTurn: remainingWrittenTurns > 0,
    remainingWrittenTurns,
    statusText,
  };
}

export function applyVoiceSecondsUsed(
  state: AccessQuotaState,
  secondsDelta: number = 1,
  now: Date = new Date()
): AccessQuotaState {
  if (isPassActive(state, now) || secondsDelta <= 0) return state;
  return {
    ...state,
    voiceSecondsUsed: Math.min(
      VOICE_TRIAL_MAX_SECONDS,
      state.voiceSecondsUsed + Math.floor(secondsDelta)
    ),
  };
}

export function applyOracleWrittenTurnUsed(
  state: AccessQuotaState,
  now: Date = new Date()
): AccessQuotaState {
  if (isPassActive(state, now)) return state;
  return {
    ...state,
    oracleWrittenTurnsUsed: Math.min(
      ORACLE_WRITTEN_COURTESY_MAX_TURNS,
      state.oracleWrittenTurnsUsed + 1
    ),
  };
}
