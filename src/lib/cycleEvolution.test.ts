import test from "node:test";
import assert from "node:assert/strict";
import { DECK, type TarotCardData } from "../data/tarot.ts";
import { AUTHOR_GEMINI_CARDS } from "../data/customCards.ts";
import {
  buildElenaCheckoutTopic,
  buildOracleCycleMemory,
  composeCycleEvolutionReport,
  inferArcaneElement,
} from "./cycleEvolution.ts";
import type { CompletedTarotReading } from "../services/readingSheetExportService.ts";

function resolveAuthorCard(card: TarotCardData): TarotCardData {
  const custom = AUTHOR_GEMINI_CARDS[card.id];
  return custom?.customName ? { ...card, name: custom.customName } : card;
}

function makeCard(id: string): TarotCardData {
  const card = DECK.find((c) => c.id === id);
  assert.ok(card, `Card ${id} should exist in DECK`);
  return resolveAuthorCard(card);
}

function makeReading(overrides: Partial<CompletedTarotReading>): CompletedTarotReading {
  return {
    id: "TIR-TEST-1",
    completedAt: new Date("2026-11-10T12:00:00Z").toISOString(),
    displayDate: "10/11/2026",
    moonPhaseName: "Cuarto creciente",
    spreadType: "three-card",
    spreadLabel: "Pasado · Presente · Futuro",
    question: "¿Cómo ordeno mi próximo cambio laboral?",
    cards: [
      { position: "Pasado", card: makeCard("bastos-A"), reversed: false },
      { position: "Presente", card: makeCard("bastos-III"), reversed: false },
      { position: "Futuro", card: makeCard("espadas-K"), reversed: true },
    ],
    synthesis: "Impulso creativo buscando dirección clara.",
    personalNotes: "",
    ...overrides,
  };
}

test("inferArcaneElement maps suits and majors accurately", () => {
  assert.equal(inferArcaneElement(makeCard("copas-II")), "Agua");
  assert.equal(inferArcaneElement(makeCard("bastos-A")), "Fuego");
  assert.equal(inferArcaneElement(makeCard("espadas-K")), "Aire");
  assert.equal(inferArcaneElement(makeCard("oros-VI")), "Tierra");
  assert.equal(inferArcaneElement(makeCard("major-IX")), "Tierra");
});

test("buildOracleCycleMemory aggregates repeated guide cards, elements, birth card, and notes", () => {
  const r1 = makeReading({ id: "R1" });
  const r2 = makeReading({
    id: "R2",
    question: "Sueño con un puente iluminado",
    spreadType: "custom",
    spreadLabel: "Nota del Diario Lunar",
    cards: [],
    synthesis: "Sentí mucha calma al cruzar el umbral.",
  });
  const r3 = makeReading({
    id: "R3",
    cards: [{ position: "Augurio del día", card: makeCard("bastos-A"), reversed: false }],
  });

  const memory = buildOracleCycleMemory({
    readings: [r1, r2, r3],
    birthDateIso: "1992-07-14",
    moonPhaseName: "Cuarto creciente",
    resolveCard: resolveAuthorCard,
  });

  assert.equal(memory.hasMemory, true);
  assert.equal(memory.totalReadings, 3);
  assert.equal(memory.topGuideCard?.name, "As de Fuego");
  assert.equal(memory.topGuideCard?.count, 2);
  assert.equal(memory.dominantElement, "Fuego");
  assert.ok(memory.birthCardName);
  assert.ok(memory.promptText.includes("As de Fuego"));
  assert.ok(memory.promptText.includes("Sueño con un puente iluminado"));
  assert.ok(memory.badgeSummary.includes("Guía: As de Fuego"));
});

test("composeCycleEvolutionReport produces 30-day synthesis with scarce element counterbalance", () => {
  const now = new Date("2026-11-15T12:00:00Z");
  const r1 = makeReading({
    id: "R1",
    completedAt: "2026-11-12T10:00:00Z",
    moonPhaseName: "Luna nueva",
  });
  const r2 = makeReading({
    id: "R2",
    completedAt: "2026-11-14T10:00:00Z",
    moonPhaseName: "Cuarto creciente",
    cards: [
      { position: "Presente", card: makeCard("bastos-A"), reversed: false },
      { position: "Futuro", card: makeCard("bastos-IX"), reversed: false },
    ],
  });

  const report = composeCycleEvolutionReport({
    readings: [r1, r2],
    moonPhaseName: "Cuarto creciente",
    birthDateIso: "1990-05-03",
    now,
    resolveCard: resolveAuthorCard,
  });

  assert.ok(report);
  assert.equal(report.windowLabel, "Últimos 30 días");
  assert.equal(report.readingsCount, 2);
  assert.equal(report.dominantElement, "Fuego");
  assert.ok(report.scarceElement === "Agua" || report.scarceElement === "Tierra");
  assert.equal(report.topGuideCard?.name, "As de Fuego");
  assert.ok(report.evolutionNarrative.includes("As de Fuego"));
  assert.ok(report.nextLunationMirrorQuestion.endsWith("?"));
});

test("buildElenaCheckoutTopic formats spread details cleanly within length budget", () => {
  const topic = buildElenaCheckoutTopic({
    question: "¿Qué decisión tomar este mes?",
    spreadLabel: "La Encrucijada",
    cards: [
      { position: "Camino A", card: makeCard("copas-X"), reversed: false },
      { position: "Camino B", card: makeCard("espadas-K"), reversed: true },
    ],
  });

  assert.ok(topic.includes("¿Qué decisión tomar este mes?"));
  assert.ok(topic.includes("La Encrucijada"));
  assert.ok(topic.includes("Diez de Agua"));
  assert.ok(topic.includes("Rey de Viento (Invertida)"));
  assert.ok(topic.length <= 380);
});

test("composeCycleEvolutionReport handles notes-only grimoire without claiming card elemental concentration", () => {
  const noteOnly = makeReading({
    id: "NOTA-1",
    spreadType: "custom",
    spreadLabel: "Nota del Diario Lunar",
    question: "Sueño con lluvia suave",
    cards: [],
    synthesis: "Amanecí con sensación de alivio.",
  });

  const report = composeCycleEvolutionReport({
    readings: [noteOnly],
    moonPhaseName: "Luna llena",
    resolveCard: resolveAuthorCard,
  });

  assert.ok(report);
  assert.equal(report.totalCardsDrawn, 0);
  assert.equal(report.headline, "Tu ciclo íntimo empieza a tomar voz");
  assert.ok(report.openingTeaser.includes("1 apunte personal"));
  assert.ok(!report.openingTeaser.includes("clara concentración en Agua"));
});

