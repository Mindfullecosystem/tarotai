import test from "node:test";
import assert from "node:assert/strict";
import { DECK } from "../data/tarot";
import { AUTHOR_CARD_IDS } from "../data/customCards";
import {
  buildSpreadCardInputs,
  composeDeterministicSpreadReading,
  cutDeckThreePiles,
  filterDeckByPool,
  getCardEsotericProfile,
  getSpreadSchema,
  SPREAD_SCHEMAS,
} from "./spreadReading";

test("SPREAD_SCHEMAS includes 5 tarot spreads with valid position counts", () => {
  assert.equal(SPREAD_SCHEMAS.length, 5);
  for (const s of SPREAD_SCHEMAS) {
    assert.equal(s.positions.length, s.cardCount);
  }
  assert.equal(getSpreadSchema("amor").positions[1], "La otra parte");
  assert.equal(getSpreadSchema("consejo").cardCount, 1);
});

test("filterDeckByPool returns only illustrated cards in illustrated mode", () => {
  const illustratedSet = new Set(AUTHOR_CARD_IDS);
  const filtered = filterDeckByPool(DECK, "illustrated", illustratedSet);
  assert.equal(filtered.length, AUTHOR_CARD_IDS.length);
  assert.ok(filtered.every((c) => illustratedSet.has(c.id)));

  const full = filterDeckByPool(DECK, "full", illustratedSet);
  assert.equal(full.length, 78);
});

test("cutDeckThreePiles preserves all cards without duplicates across piles", () => {
  const sample = DECK.slice(0, 18).map((c) => c.id);
  for (const pile of [0, 1, 2] as const) {
    const afterCut = cutDeckThreePiles(sample, pile);
    assert.equal(afterCut.length, sample.length);
    assert.equal(new Set(afterCut).size, sample.length);
  }
  assert.notDeepEqual(cutDeckThreePiles(sample, 0), cutDeckThreePiles(sample, 1));
});

test("composeDeterministicSpreadReading weaves user question, positions, and card alchemy", () => {
  const cards = buildSpreadCardInputs(
    [
      { card: DECK[8], reversed: false }, // La Fuerza
      { card: DECK[23], reversed: true }, // Dos de Copas
      { card: DECK[17], reversed: false }, // La Estrella
    ],
    getSpreadSchema("amor").positions
  );

  const res = composeDeterministicSpreadReading({
    spreadId: "amor",
    question: "¿Cómo cuidar nuestra relación en esta nueva etapa?",
    cards,
  });

  assert.ok(res.synthesis.includes("¿Cómo cuidar nuestra relación en esta nueva etapa?"));
  assert.ok(res.synthesis.includes("La Fuerza"));
  assert.ok(res.synthesis.includes("La Estrella"));
  assert.ok(res.alchemyNote.includes("Arcanos Mayores"));
  assert.ok(res.mirrorPrompt.length > 15);
});

test("getCardEsotericProfile provides astrological correspondence and prompts for all 78 cards", () => {
  for (const card of DECK) {
    const profile = getCardEsotericProfile(card);
    assert.ok(profile.correspondence.length > 3);
    assert.ok(profile.loveMeaning.length > 10);
    assert.ok(profile.workMeaning.length > 10);
    assert.ok(profile.soulMeaning.length > 10);
    assert.ok(profile.mirrorPrompt.endsWith("?"));
  }
  const pageFires = getCardEsotericProfile(DECK.find((c) => c.id === "bastos-S")!);
  assert.ok(pageFires.correspondence.includes("Tierra de Fuego"));
  const guardianWaters = getCardEsotericProfile(DECK.find((c) => c.id === "copas-S")!);
  assert.ok(guardianWaters.correspondence.includes("Tierra de Agua"));
});
