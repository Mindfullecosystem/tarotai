import test from "node:test";
import assert from "node:assert/strict";
import { DECK } from "../data/tarot";
import {
  buildHorizonCacheKey,
  composeDeterministicDailyHorizon,
  computeElementalResonance,
  extractPulledCardsHistory,
  getSolarZodiacForDate,
  parseLocalIsoDate,
  parseSheetCardSlot,
} from "./dailyHorizon";

test("getSolarZodiacForDate resolves tropical zodiac signs across seasons and cusps", () => {
  assert.equal(getSolarZodiacForDate(parseLocalIsoDate("2026-10-28")).id, "escorpio");
  assert.equal(getSolarZodiacForDate(parseLocalIsoDate("2026-03-21")).id, "aries");
  assert.equal(getSolarZodiacForDate(parseLocalIsoDate("2026-06-22")).id, "cancer");
  assert.equal(getSolarZodiacForDate(parseLocalIsoDate("2026-12-25")).id, "capricornio");
  assert.equal(getSolarZodiacForDate(parseLocalIsoDate("2026-01-10")).id, "capricornio");
  assert.equal(getSolarZodiacForDate(parseLocalIsoDate("2026-02-02")).id, "acuario");
});

test("parseSheetCardSlot matches classic and personalized Aguas/Raices names and orientation", () => {
  const customTwoWaters = parseSheetCardSlot("Dos de Aguas (II · Al derecho)", DECK);
  assert.ok(customTwoWaters);
  assert.equal(customTwoWaters.card.id, "copas-II");
  assert.equal(customTwoWaters.reversed, false);

  const reversedStar = parseSheetCardSlot("La Estrella (XVII · Invertida)", DECK);
  assert.ok(reversedStar);
  assert.equal(reversedStar.card.id, "major-XVII");
  assert.equal(reversedStar.reversed, true);
});

test("extractPulledCardsHistory merges sessionReadings and sheetRows in recency order without duplicates", () => {
  const cardA = DECK.find((c) => c.id === "copas-II")!;
  const cardB = DECK.find((c) => c.id === "oros-X")!;

  const history = extractPulledCardsHistory({
    sessionReadings: [
      {
        completedAt: "2026-10-28T15:00:00.000Z",
        spreadLabel: "Carta del día",
        cards: [{ position: "Augurio del día", card: cardA, reversed: false }],
      },
      {
        completedAt: "2026-10-28T16:00:00.000Z",
        spreadLabel: "Tirada de las tres cartas",
        cards: [
          { position: "Pasado", card: cardB, reversed: true },
          { position: "Presente", card: cardA, reversed: false },
        ],
      },
    ],
    sheetRows: [
      ["ID", "Fecha", "Luna", "Tipo", "Pregunta", "Carta I", "Carta II", "Carta III"],
      [
        "TIR3-1",
        "27/10/2026",
        "Luna llena",
        "Tirada de las tres cartas",
        "Mi senda",
        "El Mago (I · Al derecho)",
        "Dos de Aguas (II · Al derecho)",
        "—",
      ],
    ],
    deck: DECK,
    maxCards: 5,
  });

  assert.equal(history.length, 3);
  assert.equal(history[0].cardId, "oros-X");
  assert.equal(history[0].reversed, true);
  assert.equal(history[1].cardId, "copas-II");
  assert.equal(history[2].cardId, "major-I");
});

test("composeDeterministicDailyHorizon weaves current date, sign, and previously pulled cards", () => {
  const emptyReading = composeDeterministicDailyHorizon({
    dateIso: "2026-10-28",
    zodiacSignId: "auto",
    pulledCards: [],
  });
  assert.equal(emptyReading.solarSign.id, "escorpio");
  assert.equal(emptyReading.isPersonalSign, false);
  assert.equal(emptyReading.referencedCards.length, 0);
  assert.match(emptyReading.horoscope, /Escorpio/);

  const pulled = extractPulledCardsHistory({
    sessionReadings: [
      {
        completedAt: "2026-10-28T15:30:00.000Z",
        spreadLabel: "Tirada de las tres cartas",
        cards: [
          {
            position: "Presente",
            card: { ...DECK.find((c) => c.id === "copas-II")!, name: "Dos de Aguas" },
            reversed: false,
          },
          {
            position: "Futuro",
            card: { ...DECK.find((c) => c.id === "oros-X")!, name: "Diez de Raíces" },
            reversed: true,
          },
        ],
      },
    ],
    deck: DECK,
  });

  const personalized = composeDeterministicDailyHorizon({
    dateIso: "2026-10-28",
    zodiacSignId: "leo",
    pulledCards: pulled,
  });

  assert.equal(personalized.activeSign.id, "leo");
  assert.equal(personalized.isPersonalSign, true);
  assert.deepEqual(personalized.referencedCards, ["Dos de Aguas", "Diez de Raíces"]);
  assert.ok(personalized.horoscope.includes("Dos de Aguas"));
  assert.ok(personalized.horoscope.includes("Diez de Raíces"));
  assert.ok(personalized.cardEcho.includes("Dos de Aguas"));
});

test("computeElementalResonance and buildHorizonCacheKey respond to pulled card updates", () => {
  const escorpio = getSolarZodiacForDate(parseLocalIsoDate("2026-10-28"));
  const earthCards = [
    {
      cardId: "oros-X",
      name: "Diez de Raíces",
      numeral: "X",
      suit: "oros" as const,
      element: "Tierra",
      reversed: false,
      position: "Presente",
      pulledAt: "2026-10-28T10:00:00Z",
      spreadLabel: "Carta del día",
      keywords: ["Plenitud"],
    },
    {
      cardId: "oros-C",
      name: "Explorador de Raíces",
      numeral: "C",
      suit: "oros" as const,
      element: "Tierra",
      reversed: false,
      position: "Futuro",
      pulledAt: "2026-10-28T10:05:00Z",
      spreadLabel: "Tirada",
      keywords: ["Movimiento"],
    },
  ];

  const resonance = computeElementalResonance({
    activeSign: escorpio,
    pulledCards: earthCards,
  });
  assert.equal(resonance.dominantElement, "Tierra");

  const keyBefore = buildHorizonCacheKey({ dateIso: "2026-10-28", pulledCards: [] });
  const keyAfter = buildHorizonCacheKey({ dateIso: "2026-10-28", pulledCards: earthCards });
  assert.notEqual(keyBefore, keyAfter);
});
