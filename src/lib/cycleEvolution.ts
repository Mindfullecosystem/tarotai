import { DECK, type TarotCardData } from "../data/tarot.ts";
import {
  calculateTarotBirthProfile,
  parseIsoBirthDate,
} from "./birthCard.ts";
import type { CompletedTarotReading } from "../services/readingSheetExportService.ts";
import type { VoiceTranscriptSession } from "./voiceTranscriptHistory.ts";

export type ArcaneElement = "Agua" | "Fuego" | "Aire" | "Tierra";

const MAJOR_ELEMENT_MAP: Record<string, ArcaneElement> = {
  "major-0": "Aire",
  "major-I": "Aire",
  "major-II": "Agua",
  "major-III": "Tierra",
  "major-IV": "Fuego",
  "major-V": "Tierra",
  "major-VI": "Aire",
  "major-VII": "Agua",
  "major-VIII": "Fuego",
  "major-IX": "Tierra",
  "major-X": "Fuego",
  "major-XI": "Aire",
  "major-XII": "Agua",
  "major-XIII": "Agua",
  "major-XIV": "Fuego",
  "major-XV": "Tierra",
  "major-XVI": "Fuego",
  "major-XVII": "Aire",
  "major-XVIII": "Agua",
  "major-XIX": "Fuego",
  "major-XX": "Fuego",
  "major-XXI": "Tierra",
};

const SUIT_ELEMENT_MAP: Record<TarotCardData["suit"], ArcaneElement> = {
  major: "Aire",
  copas: "Agua",
  bastos: "Fuego",
  espadas: "Aire",
  oros: "Tierra",
};

export function inferArcaneElement(card: TarotCardData): ArcaneElement {
  if (card.arcana === "major") {
    return MAJOR_ELEMENT_MAP[card.id] ?? "Aire";
  }
  return SUIT_ELEMENT_MAP[card.suit] ?? "Aire";
}

const ELEMENT_GUIDANCE: Record<
  ArcaneElement,
  {
    realmName: string;
    counterbalance: string;
    ritual: string;
  }
> = {
  Agua: {
    realmName: "Agua (emoción, escucha y vínculo)",
    counterbalance:
      "Te conviene abrir un espacio de escucha emocional: nombra lo que sientes antes de intentar resolverlo solo con la cabeza.",
    ritual:
      "Toma un vaso de agua en calma y anota tres emociones reales que hoy estés evitando mirar de frente.",
  },
  Fuego: {
    realmName: "Fuego (impulso, coraje y deseo vivo)",
    counterbalance:
      "Falta algo de chispa y decisión en el tablero: elige una sola acción valiente que lleves semanas posponiendo y da el primer paso hoy.",
    ritual:
      "Enciende una vela o sal cinco minutos al sol y declara en voz alta qué proyecto sí merece tu energía esta semana.",
  },
  Aire: {
    realmName: "Viento (lucidez, palabra y límites claros)",
    counterbalance:
      "Conviene ganar perspectiva mental y poner palabras limpias: ordena tus ideas por escrito y di un «no» o un límite que llevas tiempo callando.",
    ritual:
      "Respira profundo cuatro veces junto a una ventana abierta y resume tu dilema actual en una única frase honesta.",
  },
  Tierra: {
    realmName: "Tierra (raíz, cuerpo y concreción práctica)",
    counterbalance:
      "Hace falta bajar las intuiciones a tierra firme: prioriza descanso físico, orden material y pasos pequeños medibles antes que seguir especulando.",
    ritual:
      "Pon ambos pies descalzos en el suelo un minuto, revisa tu agenda y bloquea una hora real para materializar lo que intuiste.",
  },
};

export interface OracleCycleMemory {
  hasMemory: boolean;
  totalReadings: number;
  totalDialogues: number;
  birthCardName: string | null;
  birthZodiacName: string | null;
  topGuideCard: { name: string; count: number } | null;
  dominantElement: ArcaneElement | null;
  scarceElement: ArcaneElement | null;
  badgeSummary: string;
  promptText: string;
}

export interface CycleEvolutionReport {
  windowLabel: string;
  readingsCount: number;
  notesCount: number;
  dialoguesCount: number;
  totalCardsDrawn: number;
  lunarPhases: string[];
  elementCounts: Record<ArcaneElement, number>;
  dominantElement: ArcaneElement;
  scarceElement: ArcaneElement;
  topGuideCard: { name: string; count: number } | null;
  birthCardName: string | null;
  headline: string;
  openingTeaser: string;
  evolutionNarrative: string;
  counterbalanceAdvice: string;
  nextLunationMirrorQuestion: string;
  closingRitual: string;
}

function resolveCardByIdOrDefault(
  card: TarotCardData,
  resolveCard?: (card: TarotCardData) => TarotCardData
): TarotCardData {
  if (resolveCard) return resolveCard(card);
  return DECK.find((c) => c.id === card.id) ?? card;
}

function computeDeckStats(
  readings: CompletedTarotReading[],
  resolveCard?: (card: TarotCardData) => TarotCardData
) {
  const cardCounts = new Map<string, { name: string; count: number }>();
  const elementCounts: Record<ArcaneElement, number> = {
    Agua: 0,
    Fuego: 0,
    Aire: 0,
    Tierra: 0,
  };
  let totalCardsDrawn = 0;

  for (const r of readings) {
    for (const entry of r.cards) {
      totalCardsDrawn += 1;
      const resolved = resolveCardByIdOrDefault(entry.card, resolveCard);
      const prev = cardCounts.get(resolved.id);
      cardCounts.set(resolved.id, {
        name: resolved.name,
        count: (prev?.count ?? 0) + 1,
      });
      const el = inferArcaneElement(resolved);
      elementCounts[el] += 1;
    }
  }

  let topGuideCard: { name: string; count: number } | null = null;
  for (const val of cardCounts.values()) {
    if (!topGuideCard || val.count > topGuideCard.count) {
      topGuideCard = val;
    }
  }

  const orderedElements = (
    Object.entries(elementCounts) as Array<[ArcaneElement, number]>
  ).sort((a, b) => b[1] - a[1]);

  const dominantElement =
    totalCardsDrawn > 0 ? orderedElements[0][0] : null;
  const scarceElement =
    totalCardsDrawn > 0 ? orderedElements[orderedElements.length - 1][0] : null;

  return {
    totalCardsDrawn,
    elementCounts,
    topGuideCard,
    dominantElement,
    scarceElement,
  };
}

function getValidBirthSummary(birthDateIso?: string | null): {
  birthCardName: string | null;
  birthZodiacName: string | null;
} {
  const parsed = parseIsoBirthDate(birthDateIso);
  if (!parsed) {
    return { birthCardName: null, birthZodiacName: null };
  }
  try {
    const profile = calculateTarotBirthProfile(
      parsed.day,
      parsed.month,
      parsed.year
    );
    return {
      birthCardName: profile.primaryCard.name,
      birthZodiacName: profile.zodiacSign.name,
    };
  } catch {
    return { birthCardName: null, birthZodiacName: null };
  }
}

export function buildOracleCycleMemory(params: {
  readings: CompletedTarotReading[];
  transcripts?: VoiceTranscriptSession[];
  birthDateIso?: string | null;
  moonPhaseName?: string;
  resolveCard?: (card: TarotCardData) => TarotCardData;
}): OracleCycleMemory {
  const readings = params.readings ?? [];
  const transcripts = params.transcripts ?? [];
  const { birthCardName, birthZodiacName } = getValidBirthSummary(
    params.birthDateIso
  );

  const stats = computeDeckStats(readings, params.resolveCard);
  const hasMemory =
    readings.length > 0 || transcripts.length > 0 || Boolean(birthCardName);

  if (!hasMemory) {
    return {
      hasMemory: false,
      totalReadings: 0,
      totalDialogues: 0,
      birthCardName: null,
      birthZodiacName: null,
      topGuideCard: null,
      dominantElement: null,
      scarceElement: null,
      badgeSummary: "",
      promptText: "",
    };
  }

  const lines: string[] = [
    "Memoria evolutiva del Grimorio personal de quien consulta (úsala con sutileza cuando enriquezca la lectura actual):",
  ];

  if (birthCardName) {
    lines.push(
      `- Arcano Natal: ${birthCardName}${
        birthZodiacName ? ` (Signo solar ${birthZodiacName})` : ""
      }.`
    );
  }
  if (stats.topGuideCard) {
    lines.push(
      `- Arcano Guía repetido en el ciclo: ${stats.topGuideCard.name} (${stats.topGuideCard.count} apariciones).`
    );
  }
  if (stats.dominantElement && stats.scarceElement) {
    lines.push(
      `- Alquimia acumulada: predomina ${stats.dominantElement}; el elemento menos presente es ${stats.scarceElement}.`
    );
  }

  if (readings.length > 0) {
    lines.push("- Últimas consultas o sueños anotados en el Diario Lunar:");
    for (const r of readings.slice(0, 4)) {
      const cardsLabel =
        r.cards.length > 0
          ? r.cards
              .map(
                (c) =>
                  `${resolveCardByIdOrDefault(c.card, params.resolveCard).name}${
                    c.reversed ? " (Inv.)" : ""
                  }`
              )
              .join(", ")
          : "Apunte íntimo sin cartas";
      const snippet = r.synthesis.replace(/\s+/g, " ").trim().slice(0, 140);
      lines.push(
        `  · [${r.spreadLabel} · ${r.moonPhaseName}] "${r.question}" -> ${cardsLabel}${
          snippet ? ` (${snippet})` : ""
        }`
      );
    }
  }

  if (transcripts.length > 0) {
    const recentTitles = transcripts
      .slice(0, 2)
      .map((s) => `"${s.title}" (${s.moonPhaseName})`)
      .join(" y ");
    lines.push(`- Diálogos previos recientes con el Oráculo: ${recentTitles}.`);
  }

  const badgeParts: string[] = [];
  if (stats.topGuideCard) {
    badgeParts.push(`Guía: ${stats.topGuideCard.name}`);
  } else if (birthCardName) {
    badgeParts.push(`Natal: ${birthCardName}`);
  }
  if (readings.length > 0) {
    badgeParts.push(
      `${readings.length} ${readings.length === 1 ? "lectura" : "lecturas"}`
    );
  }
  if (transcripts.length > 0) {
    badgeParts.push(
      `${transcripts.length} ${transcripts.length === 1 ? "diálogo" : "diálogos"}`
    );
  }
  if (stats.dominantElement) {
    badgeParts.push(`Elemento ${stats.dominantElement}`);
  }

  return {
    hasMemory: true,
    totalReadings: readings.length,
    totalDialogues: transcripts.length,
    birthCardName,
    birthZodiacName,
    topGuideCard: stats.topGuideCard,
    dominantElement: stats.dominantElement,
    scarceElement: stats.scarceElement,
    badgeSummary: badgeParts.join(" · "),
    promptText: lines.join("\n"),
  };
}

export function composeCycleEvolutionReport(params: {
  readings: CompletedTarotReading[];
  transcripts?: VoiceTranscriptSession[];
  moonPhaseName: string;
  birthDateIso?: string | null;
  now?: Date;
  resolveCard?: (card: TarotCardData) => TarotCardData;
}): CycleEvolutionReport | null {
  const allReadings = params.readings ?? [];
  if (allReadings.length === 0) return null;

  const nowMs = (params.now ?? new Date()).getTime();
  const thirtyDaysMs = 30 * 86400000;
  const recentReadings = allReadings.filter((r) => {
    const ts = Date.parse(r.completedAt);
    return Number.isFinite(ts) && nowMs - ts <= thirtyDaysMs;
  });

  const activeReadings = recentReadings.length > 0 ? recentReadings : allReadings;
  const windowLabel =
    recentReadings.length > 0 ? "Últimos 30 días" : "Tu ciclo registrado";

  const stats = computeDeckStats(activeReadings, params.resolveCard);
  const { birthCardName } = getValidBirthSummary(params.birthDateIso);

  const notesCount = activeReadings.filter(
    (r) => r.spreadType === "custom"
  ).length;
  const dialoguesCount = (params.transcripts ?? []).length;
  const lunarPhases = Array.from(
    new Set(
      activeReadings
        .map((r) => r.moonPhaseName.trim())
        .filter(Boolean)
    )
  );

  const dominantElement: ArcaneElement = stats.dominantElement ?? "Agua";
  const scarceElement: ArcaneElement = stats.scarceElement ?? "Tierra";

  const guideClause = stats.topGuideCard
    ? `${stats.topGuideCard.name} (${stats.topGuideCard.count} ${
        stats.topGuideCard.count === 1 ? "aparición" : "apariciones"
      })`
    : "tu pulso intuitivo";

  const hasCards = stats.totalCardsDrawn > 0;
  const headline = !hasCards
    ? "Tu ciclo íntimo empieza a tomar voz"
    : stats.topGuideCard
    ? `Pulso de ${dominantElement} bajo la guía de ${stats.topGuideCard.name}`
    : `Ciclo íntimo en sintonía de ${dominantElement}`;

  const notesClause =
    notesCount > 0
      ? `${notesCount} ${notesCount === 1 ? "apunte personal" : "apuntes personales"}`
      : "sin cartas extraídas aún";

  const openingTeaser = !hasCards
    ? `En ${activeReadings.length} ${
        activeReadings.length === 1 ? "registro" : "registros"
      } (${notesClause}), tu grimorio ya recoge señales vivas de esta etapa. Cuando saques tu primera carta o hagas una tirada, se revelará la alquimia elemental dominante.`
    : `En ${activeReadings.length} ${
        activeReadings.length === 1 ? "registro" : "registros"
      } (${stats.totalCardsDrawn} ${
        stats.totalCardsDrawn === 1 ? "carta extraída" : "cartas extraídas"
      }${
        notesCount > 0
          ? ` y ${notesCount} ${notesCount === 1 ? "apunte personal" : "apuntes personales"}`
          : ""
      }), tu sendero muestra una clara concentración en ${
        ELEMENT_GUIDANCE[dominantElement].realmName
      }, con ${guideClause} marcando el tono de esta etapa.`;

  const notesSnippets = activeReadings
    .filter((r) => r.spreadType === "custom" || Boolean(r.personalNotes?.trim()))
    .slice(0, 2)
    .map((r) => `«${r.question}»`);

  const narrativeParts: string[] = [
    !hasCards
      ? `A lo largo de ${
          lunarPhases.length > 1
            ? `varias lunas (${lunarPhases.slice(0, 3).join(", ")})`
            : `este tramo bajo ${params.moonPhaseName.toLowerCase()}`
        }, tus anotaciones reflejan las semillas que estás observando antes de desplegar nuevas láminas sobre la mesa.`
      : `A lo largo de ${
          lunarPhases.length > 1
            ? `varias lunas (${lunarPhases.slice(0, 3).join(", ")})`
            : `este tramo bajo ${params.moonPhaseName.toLowerCase()}`
        }, tus preguntas han orbitado principalmente en torno a la energía de ${dominantElement}.`,
  ];

  if (stats.topGuideCard && stats.topGuideCard.count >= 2) {
    narrativeParts.push(
      `La insistencia de ${stats.topGuideCard.name} señala un aprendizaje que vuelve hasta ser integrado con honestidad, no una casualidad.`
    );
  }
  if (notesSnippets.length > 0) {
    narrativeParts.push(
      `Tus notas recientes (${notesSnippets.join(" y ")}) confirman que la respuesta ya está madurando en tu experiencia cotidiana.`
    );
  }
  if (birthCardName) {
    narrativeParts.push(
      `Todo este movimiento dialoga con tu Arcano Natal (${birthCardName}), recordándote volver a tu eje propio cuando dudes.`
    );
  }
  if (scarceElement !== dominantElement) {
    narrativeParts.push(
      `Al mismo tiempo, la escasa presencia de ${scarceElement} indica el terreno que pide equilibrio antes de cerrar el ciclo.`
    );
  }

  const nextQuestionByScarce: Record<ArcaneElement, string> = {
    Agua: "¿Qué emoción genuina necesito permitirme sentir sin disfrazarla de deber?",
    Fuego: "¿Qué deseo propio estoy enfriando por miedo a incomodar o equivocarme?",
    Aire: "¿Qué conversación clara o límite sencillo me devolvería la paz mental esta semana?",
    Tierra: "¿Cuál es el paso concreto, pequeño y verificable que puedo dar en las próximas 48 horas?",
  };

  return {
    windowLabel,
    readingsCount: activeReadings.length,
    notesCount,
    dialoguesCount,
    totalCardsDrawn: stats.totalCardsDrawn,
    lunarPhases,
    elementCounts: stats.elementCounts,
    dominantElement,
    scarceElement,
    topGuideCard: stats.topGuideCard,
    birthCardName,
    headline,
    openingTeaser,
    evolutionNarrative: narrativeParts.join(" "),
    counterbalanceAdvice: ELEMENT_GUIDANCE[scarceElement].counterbalance,
    nextLunationMirrorQuestion: nextQuestionByScarce[scarceElement],
    closingRitual: ELEMENT_GUIDANCE[scarceElement].ritual,
  };
}

export function buildElenaCheckoutTopic(params: {
  question?: string;
  spreadLabel?: string;
  cards?: Array<{
    position: string;
    card: TarotCardData;
    reversed: boolean;
  }>;
  personalNotes?: string;
}): string {
  const parts: string[] = [];
  const q = params.question?.trim();
  if (q) {
    parts.push(`Pregunta: «${q}»`);
  }
  if (params.spreadLabel?.trim()) {
    parts.push(`Tirada: ${params.spreadLabel.trim()}`);
  }
  if (params.cards && params.cards.length > 0) {
    const cardsSummary = params.cards
      .map(
        (c) =>
          `${c.position}: ${c.card.name}${c.reversed ? " (Invertida)" : ""}`
      )
      .join(", ");
    parts.push(`Cartas: ${cardsSummary}`);
  }
  if (params.personalNotes?.trim()) {
    parts.push(`Matiz: ${params.personalNotes.trim()}`);
  }
  const combined = parts.join(" · ").replace(/\s+/g, " ").trim();
  return combined.length > 380 ? `${combined.slice(0, 377)}…` : combined;
}
