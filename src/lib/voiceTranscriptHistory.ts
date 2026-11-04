export interface VoiceTranscriptTurn {
  id: string;
  role: "user" | "oracle";
  text: string;
  timestamp: string;
}

export interface VoiceTranscriptCardSnapshot {
  cardId: string;
  name: string;
  numeral: string;
  reversed: boolean;
  position?: string;
}

export interface VoiceTranscriptSession {
  id: string;
  title: string;
  question: string;
  voice: string;
  moonPhaseName: string;
  cards: VoiceTranscriptCardSnapshot[];
  turns: VoiceTranscriptTurn[];
  createdAt: string;
  updatedAt: string;
  driveFileId?: string;
  driveWebViewLink?: string;
  exportedToSheets?: boolean;
}

export const VOICE_TRANSCRIPTS_STORAGE_KEY = "arcana_voice_transcripts_v1";
export const VOICE_TRANSCRIPT_DRIVE_PREFIX = "Transcripción Oráculo · ";

function normalizeSearchText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Une fragmentos sucesivos del mismo hablante (p. ej. transcripción en streaming)
 * o abre una nueva intervención cuando cambia el hablante o se fuerza nuevo turno.
 */
export function appendOrMergeTranscriptChunk(
  turns: VoiceTranscriptTurn[],
  role: "user" | "oracle",
  chunkText: string,
  options?: {
    forceNewTurn?: boolean;
    nowIso?: string;
    idPrefix?: string;
  }
): VoiceTranscriptTurn[] {
  if (!chunkText || !chunkText.trim() && turns.length === 0) {
    return turns;
  }
  const nowIso = options?.nowIso ?? new Date().toISOString();
  const last = turns[turns.length - 1];

  if (!options?.forceNewTurn && last && last.role === role) {
    const next = [...turns];
    next[next.length - 1] = {
      ...last,
      text: last.text + chunkText,
      timestamp: nowIso,
    };
    return next;
  }

  const trimmedStart = options?.forceNewTurn ? chunkText.trim() : chunkText;
  if (!trimmedStart) return turns;

  const idSeed =
    options?.idPrefix ??
    `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  return [
    ...turns,
    {
      id: idSeed,
      role,
      text: trimmedStart,
      timestamp: nowIso,
    },
  ];
}

/**
 * Construye o actualiza un registro de sesión de voz lista para guardarse en el espacio de trabajo.
 * Devuelve null si todavía no hay ninguna intervención con texto útil.
 */
export function buildVoiceSessionRecord(params: {
  sessionId: string;
  title?: string;
  question?: string;
  voice: string;
  moonPhaseName: string;
  cards?: VoiceTranscriptCardSnapshot[];
  turns: VoiceTranscriptTurn[];
  existingSession?: VoiceTranscriptSession | null;
  nowIso?: string;
}): VoiceTranscriptSession | null {
  const cleanedTurns = params.turns
    .map((t) => ({
      ...t,
      text: t.text.trim(),
    }))
    .filter((t) => t.text.length > 0);

  if (cleanedTurns.length === 0) {
    return null;
  }

  const nowIso = params.nowIso ?? new Date().toISOString();
  const firstUserTurn = cleanedTurns.find((t) => t.role === "user")?.text ?? "";
  const cards = params.cards ?? params.existingSession?.cards ?? [];

  const resolvedQuestion =
    params.question?.trim() ||
    params.existingSession?.question?.trim() ||
    (firstUserTurn.length > 96
      ? `${firstUserTurn.slice(0, 93).trim()}…`
      : firstUserTurn) ||
    "Consulta abierta al Oráculo";

  const defaultTitle =
    cards.length > 0
      ? `Diálogo · ${cards.map((c) => c.name).slice(0, 2).join(" y ")}${
          cards.length > 2 ? ` (+${cards.length - 2})` : ""
        }`
      : resolvedQuestion.length <= 54
      ? resolvedQuestion
      : `${resolvedQuestion.slice(0, 51).trim()}…`;

  const resolvedTitle =
    params.title?.trim() &&
    params.title.trim() !== "Conversación en vivo con el Oráculo" &&
    params.title.trim() !== "Consulta de voz con el Oráculo" &&
    params.title.trim() !== "Cámara de Voz del Oráculo"
      ? params.title.trim()
      : params.existingSession?.title?.trim() || defaultTitle;

  return {
    id: params.sessionId,
    title: resolvedTitle,
    question: resolvedQuestion,
    voice: params.voice || params.existingSession?.voice || "Kore",
    moonPhaseName:
      params.moonPhaseName ||
      params.existingSession?.moonPhaseName ||
      "Luna creciente",
    cards,
    turns: cleanedTurns,
    createdAt: params.existingSession?.createdAt ?? nowIso,
    updatedAt: nowIso,
    driveFileId: params.existingSession?.driveFileId,
    driveWebViewLink: params.existingSession?.driveWebViewLink,
    exportedToSheets: params.existingSession?.exportedToSheets,
  };
}

/**
 * Inserta o actualiza una sesión en la lista histórica (sin duplicados por id ni por driveFileId),
 * ordenando las más recientes primero.
 */
export function upsertVoiceSessionList(
  existing: VoiceTranscriptSession[],
  incoming: VoiceTranscriptSession,
  maxItems = 40
): VoiceTranscriptSession[] {
  const matchIdx = existing.findIndex(
    (s) =>
      s.id === incoming.id ||
      (Boolean(incoming.driveFileId) && s.driveFileId === incoming.driveFileId)
  );

  let merged: VoiceTranscriptSession[];
  if (matchIdx === -1) {
    merged = [incoming, ...existing];
  } else {
    const prev = existing[matchIdx];
    const combined: VoiceTranscriptSession = {
      ...prev,
      ...incoming,
      createdAt: prev.createdAt || incoming.createdAt,
      driveFileId: incoming.driveFileId ?? prev.driveFileId,
      driveWebViewLink: incoming.driveWebViewLink ?? prev.driveWebViewLink,
      exportedToSheets: incoming.exportedToSheets ?? prev.exportedToSheets,
    };
    merged = existing.map((item, idx) => (idx === matchIdx ? combined : item));
  }

  return merged
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, maxItems);
}

export function removeVoiceSessionById(
  existing: VoiceTranscriptSession[],
  sessionId: string
): VoiceTranscriptSession[] {
  return existing.filter((s) => s.id !== sessionId);
}

/**
 * Filtra sesiones por título, pregunta, cartas, voz o contenido de diálogo (insensible a tildes y mayúsculas).
 */
export function filterVoiceSessions(
  sessions: VoiceTranscriptSession[],
  query: string
): VoiceTranscriptSession[] {
  const normQuery = normalizeSearchText(query);
  if (!normQuery) return sessions;

  return sessions.filter((session) => {
    const haystack = normalizeSearchText(
      [
        session.title,
        session.question,
        session.voice,
        session.moonPhaseName,
        ...session.cards.map((c) => c.name),
        ...session.turns.map((t) => t.text),
      ].join(" ")
    );
    return haystack.includes(normQuery);
  });
}

/**
 * Serializa una sesión de voz en un pergamino Markdown legible y re-importable desde Google Drive.
 */
export function formatVoiceSessionMarkdown(
  session: VoiceTranscriptSession
): string {
  const cardsLine =
    session.cards.length > 0
      ? session.cards
          .map(
            (c) =>
              `${c.name} (${c.numeral} · ${c.reversed ? "Invertida" : "Al derecho"})`
          )
          .join(" · ")
      : "Sin cartas específicas en mesa";

  const lines = [
    `# ${session.title}`,
    `ID de sesión: ${session.id}`,
    `Fecha: ${session.updatedAt}`,
    `Voz del Oráculo: ${session.voice}`,
    `Fase lunar: ${session.moonPhaseName}`,
    `Pregunta o intención: ${session.question}`,
    `Cartas: ${cardsLine}`,
    ``,
    `## Transcripción de la sesión`,
    ``,
    ...session.turns.map(
      (turn) =>
        `**${turn.role === "oracle" ? "Oráculo" : "Tú"}:** ${turn.text.trim()}`
    ),
    ``,
  ];

  return lines.join("\n");
}

/**
 * Reconstruye una sesión de transcripción a partir de un documento guardado en Google Drive.
 */
export function parseVoiceSessionMarkdown(
  rawText: string,
  meta: {
    driveFileId: string;
    fileName: string;
    modifiedTime?: string;
    webViewLink?: string;
  }
): VoiceTranscriptSession | null {
  if (!rawText || !rawText.trim()) return null;

  const lines = rawText.split(/\r?\n/);
  let title = meta.fileName.replace(/^Transcripción Oráculo ·\s*/i, "").trim();
  let sessionId = `DRV-${meta.driveFileId}`;
  let updatedAt = meta.modifiedTime || new Date().toISOString();
  let voice = "Kore";
  let moonPhaseName = "Fase lunar registrada";
  let question = "";
  const cards: VoiceTranscriptCardSnapshot[] = [];
  const turns: VoiceTranscriptTurn[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    if (line.startsWith("# ")) {
      title = line.slice(2).trim() || title;
      continue;
    }
    if (/^ID de sesi[oó]n:/i.test(line)) {
      const val = line.split(":").slice(1).join(":").trim();
      if (val) sessionId = val;
      continue;
    }
    if (/^Fecha:/i.test(line)) {
      const val = line.split(":").slice(1).join(":").trim();
      const parsedDate = Date.parse(val);
      if (!Number.isNaN(parsedDate)) {
        updatedAt = new Date(parsedDate).toISOString();
      }
      continue;
    }
    if (/^Voz del Or[aá]culo:/i.test(line)) {
      voice = line.split(":").slice(1).join(":").trim() || voice;
      continue;
    }
    if (/^Fase lunar:/i.test(line)) {
      moonPhaseName = line.split(":").slice(1).join(":").trim() || moonPhaseName;
      continue;
    }
    if (/^Pregunta o intenci[oó]n:/i.test(line)) {
      question = line.split(":").slice(1).join(":").trim();
      continue;
    }
    if (/^Cartas:/i.test(line)) {
      const rawCards = line.split(":").slice(1).join(":").trim();
      if (rawCards && !/Sin cartas/i.test(rawCards)) {
        for (const chunk of rawCards.split("·").map((s) => s.trim())) {
          const parenMatch = /^(.+?)\s*\(([^)]+)\)$/.exec(chunk);
          if (parenMatch) {
            const cName = parenMatch[1].trim();
            const inner = parenMatch[2];
            const numeral = inner.split("·")[0]?.trim() || "";
            const reversed = /invertid/i.test(inner);
            cards.push({
              cardId: `drv-${normalizeSearchText(cName).replace(/\s+/g, "-")}`,
              name: cName,
              numeral,
              reversed,
            });
          } else if (
            chunk &&
            !/^(al derecho|invertida)$/i.test(chunk) &&
            chunk.length > 2
          ) {
            cards.push({
              cardId: `drv-${normalizeSearchText(chunk).replace(/\s+/g, "-")}`,
              name: chunk,
              numeral: "",
              reversed: false,
            });
          }
        }
      }
      continue;
    }

    const oracleMatch = /^\*\*Or[aá]culo:\*\*\s*(.+)$/i.exec(line);
    if (oracleMatch) {
      turns.push({
        id: `${sessionId}-t-${turns.length}`,
        role: "oracle",
        text: oracleMatch[1].trim(),
        timestamp: updatedAt,
      });
      continue;
    }

    const userMatch = /^\*\*(?:T[uú]|Consultante):\*\*\s*(.+)$/i.exec(line);
    if (userMatch) {
      turns.push({
        id: `${sessionId}-t-${turns.length}`,
        role: "user",
        text: userMatch[1].trim(),
        timestamp: updatedAt,
      });
      continue;
    }
  }

  if (turns.length === 0) return null;

  return {
    id: sessionId,
    title: title || "Lectura guiada por voz",
    question: question || turns.find((t) => t.role === "user")?.text || title,
    voice,
    moonPhaseName,
    cards,
    turns,
    createdAt: updatedAt,
    updatedAt,
    driveFileId: meta.driveFileId,
    driveWebViewLink: meta.webViewLink,
  };
}

/**
 * Genera una respuesta reflexiva y contextualizada del Oráculo cuando se consulta
 * en entornos locales sin clave remota o durante picos de demanda.
 */
export function composeDeterministicOracleReply(params: {
  userMessage: string;
  contextSummary?: string;
  cards?: VoiceTranscriptCardSnapshot[];
  priorTurnCount?: number;
}): string {
  const msg = params.userMessage.trim();
  const cards = params.cards ?? [];
  const turnIdx = params.priorTurnCount ?? 0;

  if (cards.length > 0) {
    const focusCard = cards[turnIdx % cards.length];
    const secondCard = cards.length > 1 ? cards[(turnIdx + 1) % cards.length] : null;
    const orientationNote = focusCard.reversed
      ? "en posición invertida te invita a destrabar resistencias internas sin prisa"
      : "al derecho ilumina un cauce fértil para actuar con serenidad";

    if (secondCard) {
      return `Escucho tu inquietud sobre «${msg}». Frente a ti, ${focusCard.name} ${orientationNote}, dialogando con ${secondCard.name}. Observa qué gesto pequeño y honesto puedes sostener hoy sin forzar respuestas definitivas: ¿qué parte de esta situación ya conoces en el fondo de tu intuición?`;
    }
    return `Al contemplar lo que planteas —«${msg}»—, la presencia de ${focusCard.name} ${orientationNote}. Más que buscar una certeza rígida fuera, deja que este arcano te señale dónde poner tu atención presente. ¿Qué cambiaría hoy si dieras ese primer paso con calma?`;
  }

  const followUps = [
    `Percibo el trasfondo de lo que nombras: «${msg}». En este compás lunar, el Oráculo aconseja distinguir entre la prisa mental y lo que de verdad pide madurar. ¿Qué señal concreta has notado estos días que confirma tu intuición?`,
    `Gracias por abrir esa pregunta: «${msg}». Cuando el camino parece bifurcarse, la claridad aparece al nombrar qué vínculo o propósito deseas cuidar primero. ¿Qué peso podrías soltar hoy mismo para avanzar más ligero?`,
    `Tu reflexión —«${msg}»— toca el centro de este ciclo. Escucha lo que permanece sereno cuando se apaga el ruido externo: ahí está la respuesta práctica que buscas ahora.`,
  ];

  return followUps[turnIdx % followUps.length];
}
