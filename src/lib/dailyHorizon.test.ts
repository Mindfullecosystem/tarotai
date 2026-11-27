import test from "node:test";
import assert from "node:assert/strict";
import { DECK } from "../data/tarot";
import {
  buildHorizonCacheKey,
  composeDeterministicDailyHorizon,
  computeElementalResonance,
  computeLunarPhaseInfo,
  extractPulledCardsHistory,
  formatLocalDateIso,
  getLunarPhaseWithArticle,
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

test("parseSheetCardSlot matches classic, Agua/Fuego/Tierra/Viento, and legacy suit names", () => {
  const customTwoWaters = parseSheetCardSlot("Dos de Agua (II · Al derecho)", DECK);
  assert.ok(customTwoWaters);
  assert.equal(customTwoWaters.card.id, "copas-II");
  assert.equal(customTwoWaters.reversed, false);

  const customPageFires = parseSheetCardSlot("Paje de Fuego (S · Al derecho)", DECK);
  assert.ok(customPageFires);
  assert.equal(customPageFires.card.id, "bastos-S");
  assert.equal(customPageFires.reversed, false);

  const customKnightEarth = parseSheetCardSlot("Caballero de Tierra (C · Invertida)", DECK);
  assert.ok(customKnightEarth);
  assert.equal(customKnightEarth.card.id, "oros-C");
  assert.equal(customKnightEarth.reversed, true);

  const customKingWinds = parseSheetCardSlot("Rey de Viento (K · Al derecho)", DECK);
  assert.ok(customKingWinds);
  assert.equal(customKingWinds.card.id, "espadas-K");
  assert.equal(customKingWinds.reversed, false);

  const legacyKnightLights = parseSheetCardSlot("Caballero de Luces (C · Invertida)", DECK);
  assert.ok(legacyKnightLights);
  assert.equal(legacyKnightLights.card.id, "oros-C");
  assert.equal(legacyKnightLights.reversed, true);

  const legacyTenRoots = parseSheetCardSlot("Diez de Raíces (X · Al derecho)", DECK);
  assert.ok(legacyTenRoots);
  assert.equal(legacyTenRoots.card.id, "oros-X");
  assert.equal(legacyTenRoots.reversed, false);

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

test("getLunarPhaseWithArticle applies correct Spanish grammatical gender and no 'la cuarto' errors", () => {
  assert.equal(getLunarPhaseWithArticle("Cuarto creciente"), "el cuarto creciente");
  assert.equal(getLunarPhaseWithArticle("Cuarto menguante"), "el cuarto menguante");
  assert.equal(getLunarPhaseWithArticle("Luna llena"), "la luna llena");
  assert.equal(getLunarPhaseWithArticle("Creciente iluminante"), "la creciente iluminante");

  const horizon = composeDeterministicDailyHorizon({
    dateIso: "2026-11-15",
    zodiacSignId: "auto",
    pulledCards: [],
  });
  const lunar = computeLunarPhaseInfo(parseLocalIsoDate("2026-11-15"));
  assert.equal(horizon.moonPhaseName, lunar.name);
  assert.equal(horizon.horoscope.includes("la cuarto"), false);
});

test("formatLocalDateIso + parseLocalIsoDate keeps lunar phase consistent regardless of hour of day", () => {
  const earlyMorning = new Date(2026, 10, 15, 2, 18, 0);
  const lateEvening = new Date(2026, 10, 15, 23, 50, 0);
  const earlyPhase = computeLunarPhaseInfo(parseLocalIsoDate(formatLocalDateIso(earlyMorning)));
  const latePhase = computeLunarPhaseInfo(parseLocalIsoDate(formatLocalDateIso(lateEvening)));
  assert.equal(earlyPhase.name, "Cuarto creciente");
  assert.equal(latePhase.name, earlyPhase.name);
});

test("parseSheetCardSlot resolves custom names like La Papisa and Viento/Tierra/Fuego/Agua back to canonical DECK", () => {
  const papisa = parseSheetCardSlot("La Papisa (Invertida)", DECK);
  assert.ok(papisa);
  assert.equal(papisa.card.id, "major-II");
  assert.equal(papisa.reversed, true);

  const pajeViento = parseSheetCardSlot("Paje de Viento", DECK);
  assert.ok(pajeViento);
  assert.equal(pajeViento.card.id, "espadas-S");
  assert.equal(pajeViento.reversed, false);
});
