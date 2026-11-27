import type { DrawnCard } from "../data/tarot";
import type { CompletedTarotReading } from "../services/readingSheetExportService";
import type { VoiceTranscriptSession } from "./voiceTranscriptHistory";

export const SCHEDULE_TIMEZONE = "Europe/Madrid";

export interface TimeSlotOption {
  slotKey: string;
  dateIso: string;
  time: string;
  label: string;
  booked: boolean;
}

export interface DayScheduleOption {
  dateIso: string;
  shortLabel: string;
  fullLabel: string;
  weekdayName: string;
  slots: TimeSlotOption[];
}

const WEEKDAY_TIMES: Record<number, string[]> = {
  0: [], // Domingo descanso
  1: ["10:00", "12:00", "16:30", "18:30"],
  2: ["10:00", "12:00", "16:30", "18:30"],
  3: ["10:00", "12:00", "16:30", "18:30"],
  4: ["10:00", "12:00", "16:30", "18:30"],
  5: ["10:00", "12:00", "16:30"],
  6: ["10:30", "12:30"], // Sábados por la mañana
};

function toLocalDateIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function buildSlotKey(dateIso: string, time: string): string {
  return `${dateIso.trim()}|${time.trim()}`;
}

export function parseSlotKey(
  slotKey: string
): { dateIso: string; time: string } | null {
  const match = /^(\d{4}-\d{2}-\d{2})\|(\d{2}:\d{2})$/.exec(slotKey.trim());
  if (!match) return null;
  return { dateIso: match[1], time: match[2] };
}

export function isValidScheduleSlot(dateIso: string, time: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso) || !/^\d{2}:\d{2}$/.test(time)) {
    return false;
  }
  const [y, m, d] = dateIso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getFullYear() !== y ||
    dt.getMonth() !== m - 1 ||
    dt.getDate() !== d
  ) {
    return false;
  }
  const allowedTimes = WEEKDAY_TIMES[dt.getDay()] ?? [];
  return allowedTimes.includes(time);
}

export function generateAvailableDays(
  referenceDate: Date = new Date(),
  bookedSlotKeys: ReadonlySet<string> | string[] = [],
  totalWorkdays: number = 10
): DayScheduleOption[] {
  const bookedSet =
    bookedSlotKeys instanceof Set ? bookedSlotKeys : new Set(bookedSlotKeys);
  const days: DayScheduleOption[] = [];

  for (let offset = 1; offset <= 24 && days.length < totalWorkdays; offset++) {
    const dt = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate() + offset
    );
    const times = WEEKDAY_TIMES[dt.getDay()] ?? [];
    if (times.length === 0) continue;

    const dateIso = toLocalDateIso(dt);
    const shortLabel = dt
      .toLocaleDateString("es-ES", {
        weekday: "short",
        day: "numeric",
        month: "short",
      })
      .replace(/\./g, "");
    const fullLabel = dt.toLocaleDateString("es-ES", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
    const weekdayName = dt.toLocaleDateString("es-ES", { weekday: "long" });

    days.push({
      dateIso,
      shortLabel,
      fullLabel,
      weekdayName,
      slots: times.map((time) => {
        const slotKey = buildSlotKey(dateIso, time);
        return {
          slotKey,
          dateIso,
          time,
          label: `${time} h`,
          booked: bookedSet.has(slotKey),
        };
      }),
    });
  }

  return days;
}

export function formatBookingSlotHuman(dateIso: string, time: string): string {
  const [y, m, d] = dateIso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return `${dateIso} · ${time}`;
  const formattedDate = dt.toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return `${formattedDate} a las ${time} (hora de Madrid)`;
}

export function generateBookingCode(
  date: Date = new Date(),
  randomPart?: string
): string {
  const suffix =
    randomPart?.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4) ||
    Math.random().toString(36).slice(2, 6).toUpperCase();
  const dayToken = String(date.getDate()).padStart(2, "0");
  return `ARC-${dayToken}${suffix.padEnd(2, "X")}`;
}

function addMinutesToTime(
  dateIso: string,
  time: string,
  durationMinutes: number
): { endDateIso: string; endTime: string } {
  const [y, m, d] = dateIso.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const totalMins = hh * 60 + mm + durationMinutes;
  const endDt = new Date(y, m - 1, d + Math.floor(totalMins / 1440));
  const remMins = ((totalMins % 1440) + 1440) % 1440;
  const eh = String(Math.floor(remMins / 60)).padStart(2, "0");
  const em = String(remMins % 60).padStart(2, "0");
  return {
    endDateIso: toLocalDateIso(endDt),
    endTime: `${eh}:${em}`,
  };
}

function toCompactCalendarStamp(dateIso: string, time: string): string {
  return `${dateIso.replace(/-/g, "")}T${time.replace(":", "")}00`;
}

export interface CalendarEventInput {
  bookingCode: string;
  planName: string;
  dateIso: string;
  time: string;
  durationMinutes?: number;
  modality?: string;
  clientEmail?: string;
  topic?: string;
}

export function buildGoogleCalendarTemplateUrl(
  input: CalendarEventInput
): string {
  const duration = input.durationMinutes ?? 45;
  const startStamp = toCompactCalendarStamp(input.dateIso, input.time);
  const { endDateIso, endTime } = addMinutesToTime(
    input.dateIso,
    input.time,
    duration
  );
  const endStamp = toCompactCalendarStamp(endDateIso, endTime);

  const title = `Sesión de Tarot con Elena Morales · Arcana (${input.bookingCode})`;
  const detailsLines = [
    `Reserva: ${input.planName} (${input.bookingCode})`,
    input.modality ? `Modalidad: ${input.modality}` : null,
    input.clientEmail ? `Correo vinculado: ${input.clientEmail}` : null,
    input.topic ? `Contexto e intención: ${input.topic}` : null,
    "",
    "Contacto directo: hola@arcana-tarot.es",
    "Si necesitas reprogramar sin coste, avisa con al menos 12 horas de antelación.",
  ].filter((line): line is string => line !== null);

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${startStamp}/${endStamp}`,
    ctz: SCHEDULE_TIMEZONE,
    details: detailsLines.join("\n"),
    location: input.modality || "Sala privada online · Arcana",
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

export function buildSessionIcsContent(input: CalendarEventInput): string {
  const duration = input.durationMinutes ?? 45;
  const startStamp = toCompactCalendarStamp(input.dateIso, input.time);
  const { endDateIso, endTime } = addMinutesToTime(
    input.dateIso,
    input.time,
    duration
  );
  const endStamp = toCompactCalendarStamp(endDateIso, endTime);
  const summary = `Sesión de Tarot con Elena Morales · Arcana (${input.bookingCode})`;
  const description = [
    `Reserva: ${input.planName}`,
    `Código: ${input.bookingCode}`,
    input.modality ? `Modalidad: ${input.modality}` : "",
    input.topic ? `Tema: ${input.topic}` : "",
    "Contacto: hola@arcana-tarot.es",
  ]
    .filter(Boolean)
    .join("\n");

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Arcana Tarot//Reservas//ES",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${input.bookingCode}@arcana-tarot.es`,
    `DTSTART;TZID=${SCHEDULE_TIMEZONE}:${startStamp}`,
    `DTEND;TZID=${SCHEDULE_TIMEZONE}:${endStamp}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `LOCATION:${escapeIcsText(input.modality || "Sala privada online · Arcana")}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

export function formatReadingAsTxt(params: {
  spreadName: string;
  question?: string;
  displayDate?: string;
  moonPhaseName?: string;
  positions: string[];
  drawnCards: DrawnCard[];
  headline: string;
  synthesis: string;
  alchemyNote?: string;
  actionAdvice: string;
  mirrorPrompt: string;
  personalNotes?: string;
}): string {
  const lines = [
    `ARCANA · LECTURA DE TAROT (${params.spreadName.toUpperCase()})`,
    "================================================================",
    params.displayDate ? `Fecha: ${params.displayDate}` : null,
    params.moonPhaseName ? `Fase lunar: ${params.moonPhaseName}` : null,
    params.question?.trim() ? `Pregunta: «${params.question.trim()}»` : null,
    "",
    `TITULAR: ${params.headline}`,
    "",
    "SÍNTESIS DEL ORÁCULO",
    params.synthesis,
    "",
    params.alchemyNote ? `ALQUIMIA ELEMENTAL\n${params.alchemyNote}\n` : null,
    "CARTAS REVELADAS",
    ...params.drawnCards.map((d, idx) => {
      const pos = params.positions[idx] ?? `Carta ${idx + 1}`;
      const orient = d.reversed ? "Invertida" : "Al derecho";
      return `${idx + 1}. ${pos} — ${d.card.name} (${orient})\n   ${d.card.description}`;
    }),
    "",
    `CONSEJO PRÁCTICO: ${params.actionAdvice}`,
    `PREGUNTA ESPEJO: ${params.mirrorPrompt}`,
    params.personalNotes?.trim()
      ? `\nNOTAS PERSONALES\n${params.personalNotes.trim()}`
      : null,
    "",
    "— Guardado desde Arcana · Agua, Fuego, Tierra y Viento —",
  ];

  return lines.filter((item): item is string => item !== null).join("\n");
}

export function formatGrimoireAsTxt(
  readings: CompletedTarotReading[],
  transcripts: VoiceTranscriptSession[] = []
): string {
  if (readings.length === 0 && transcripts.length === 0) {
    return "ARCANA · DIARIO LUNAR\n\nTodavía no hay lecturas ni diálogos registrados en este navegador.\n";
  }

  const header = [
    "ARCANA · MI DIARIO LUNAR (GRIMORIO PERSONAL)",
    `Lecturas y apuntes: ${readings.length} · Diálogos con el Oráculo: ${transcripts.length}`,
    `Exportado el: ${new Date().toLocaleString("es-ES")}`,
    "================================================================",
    "",
  ];

  const blocks = readings.map((r, idx) => {
    const cardsLine =
      r.cards.length > 0
        ? `Cartas: ${r.cards
            .map(
              (c) =>
                `${c.position ? `${c.position}: ` : ""}${c.card.name}${
                  c.reversed ? " (Invertida)" : ""
                }`
            )
            .join(" | ")}`
        : "Apunte íntimo sin cartas";
    return [
      `${idx + 1}. [${r.displayDate}] ${r.spreadLabel} · ${r.moonPhaseName}`,
      `   Motivo: ${r.question}`,
      `   ${cardsLine}`,
      `   Lectura: ${r.synthesis}`,
      r.personalNotes ? `   Nota personal: «${r.personalNotes}»` : null,
      "",
    ]
      .filter((line): line is string => line !== null)
      .join("\n");
  });

  const voiceSection =
    transcripts.length > 0
      ? [
          "",
          "DIÁLOGOS CON EL ORÁCULO",
          "----------------------------------------------------------------",
          "",
          ...transcripts.map((s, idx) => {
            const when = new Date(s.updatedAt).toLocaleString("es-ES");
            const cardsLabel =
              s.cards.length > 0
                ? `Cartas: ${s.cards.map((c) => c.name).join(" · ")}`
                : "Sin cartas vinculadas";
            const turnsBlock = s.turns
              .map(
                (t) =>
                  `   ${t.role === "user" ? "Tú" : "Oráculo"}: ${t.text}`
              )
              .join("\n");
            return [
              `${idx + 1}. [${when}] ${s.title} · ${s.moonPhaseName} · Voz ${s.voice}`,
              s.question ? `   Pregunta: ${s.question}` : null,
              `   ${cardsLabel}`,
              turnsBlock,
              "",
            ]
              .filter((line): line is string => line !== null)
              .join("\n");
          }),
        ]
      : [];

  return [...header, ...blocks, ...voiceSection].join("\n");
}

export function triggerTextFileDownload(filename: string, content: string): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
