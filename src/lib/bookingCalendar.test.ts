import assert from "node:assert/strict";
import test from "node:test";
import { DECK } from "../data/tarot.ts";
import {
  buildGoogleCalendarTemplateUrl,
  buildSessionIcsContent,
  buildSlotKey,
  formatBookingSlotHuman,
  formatGrimoireAsTxt,
  formatReadingAsTxt,
  generateAvailableDays,
  generateBookingCode,
  isValidScheduleSlot,
} from "./bookingCalendar.ts";

test("generateAvailableDays skips Sundays, starts tomorrow, and flags booked slots", () => {
  // Saturday 2026-11-21 -> tomorrow is Sunday 2026-11-22 (skipped), first available day is Monday 2026-11-23
  const ref = new Date(2026, 10, 21, 10, 0, 0);
  const booked = new Set([buildSlotKey("2026-11-23", "16:30")]);
  const days = generateAvailableDays(ref, booked, 5);

  assert.equal(days.length, 5);
  assert.equal(days[0].dateIso, "2026-11-23");
  assert.equal(days[0].slots.length, 4);
  const slot1630 = days[0].slots.find((s) => s.time === "16:30");
  assert.equal(slot1630?.booked, true);
  const slot1000 = days[0].slots.find((s) => s.time === "10:00");
  assert.equal(slot1000?.booked, false);
});

test("isValidScheduleSlot rejects Sundays and non-existent calendar dates", () => {
  assert.equal(isValidScheduleSlot("2026-11-23", "16:30"), true); // Monday
  assert.equal(isValidScheduleSlot("2026-11-22", "10:00"), false); // Sunday
  assert.equal(isValidScheduleSlot("2026-11-28", "10:30"), true); // Saturday
  assert.equal(isValidScheduleSlot("2026-02-30", "10:00"), false); // Invalid day
});

test("buildGoogleCalendarTemplateUrl generates an official Google Calendar template link", () => {
  const url = buildGoogleCalendarTemplateUrl({
    bookingCode: "ARC-23AB",
    planName: "Sesión Privada 1 a 1 en Directo",
    dateIso: "2026-11-23",
    time: "18:30",
    modality: "Videollamada privada",
    clientEmail: "clara@ejemplo.es",
    topic: "Decisión laboral",
  });

  const parsed = new URL(url);
  assert.equal(parsed.origin, "https://calendar.google.com");
  assert.equal(parsed.pathname, "/calendar/render");
  assert.equal(parsed.searchParams.get("action"), "TEMPLATE");
  assert.equal(parsed.searchParams.get("dates"), "20261123T183000/20261123T191500");
  assert.equal(parsed.searchParams.get("ctz"), "Europe/Madrid");
  assert.match(parsed.searchParams.get("text") ?? "", /ARC-23AB/);
  assert.match(parsed.searchParams.get("details") ?? "", /Decisión laboral/);
});

test("buildSessionIcsContent builds valid RFC 5545 VEVENT content", () => {
  const ics = buildSessionIcsContent({
    bookingCode: "ARC-23AB",
    planName: "Sesión Privada 1 a 1 en Directo",
    dateIso: "2026-11-23",
    time: "10:00",
    modality: "Solo voz en directo",
  });

  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /UID:ARC-23AB@arcana-tarot\.es/);
  assert.match(ics, /DTSTART;TZID=Europe\/Madrid:20261123T100000/);
  assert.match(ics, /DTEND;TZID=Europe\/Madrid:20261123T104500/);
  assert.match(ics, /END:VCALENDAR/);
});

test("generateBookingCode & formatters return human-readable Spanish strings", () => {
  const code = generateBookingCode(new Date(2026, 10, 23), "9f4k");
  assert.equal(code, "ARC-239F4K");

  const slotLabel = formatBookingSlotHuman("2026-11-23", "16:30");
  assert.match(slotLabel, /16:30/);
  assert.match(slotLabel, /Madrid/);

  const readingTxt = formatReadingAsTxt({
    spreadName: "Pasado · Presente · Futuro",
    question: "¿Qué camino me da más serenidad?",
    positions: ["Pasado", "Presente", "Futuro"],
    drawnCards: [
      { card: DECK[0], reversed: false },
      { card: DECK[1], reversed: true },
      { card: DECK[2], reversed: false },
    ],
    headline: "Claridad tras la pausa",
    synthesis: "Las cartas señalan un umbral sereno.",
    actionAdvice: "Da el primer paso esta semana.",
    mirrorPrompt: "¿Qué sueltas hoy?",
  });
  assert.match(readingTxt, /Claridad tras la pausa/);
  assert.match(readingTxt, /El Loco/);

  const grimoireTxt = formatGrimoireAsTxt([]);
  assert.match(grimoireTxt, /DIARIO LUNAR/);

  const voiceExportTxt = formatGrimoireAsTxt([], [
    {
      id: "VOZ-1",
      title: "Consulta de prueba",
      question: "¿Qué necesito ver hoy?",
      voice: "Kore",
      moonPhaseName: "Luna llena",
      createdAt: "2026-11-22T18:00:00Z",
      updatedAt: "2026-11-22T18:05:00Z",
      cards: [{ cardId: "major-0", name: "El Loco", numeral: "0", reversed: false }],
      turns: [
        {
          id: "t1",
          role: "user",
          text: "Siento dudas ante el cambio.",
          timestamp: "2026-11-22T18:01:00Z",
        },
        {
          id: "t2",
          role: "oracle",
          text: "El Loco te invita a dar el primer paso ligero.",
          timestamp: "2026-11-22T18:02:00Z",
        },
      ],
    },
  ]);
  assert.match(voiceExportTxt, /DIÁLOGOS CON EL ORÁCULO/);
  assert.match(voiceExportTxt, /Consulta de prueba/);
  assert.match(voiceExportTxt, /El Loco/);
});

