import test from "node:test";
import assert from "node:assert/strict";
import { DECK } from "../data/tarot";
import {
  generateWhatsAppShareText,
  generateWhatsAppShareUrl,
} from "./shareStoryCard";

test("generateWhatsAppShareText formats cards, headline, advice, and web link properly", () => {
  const text = generateWhatsAppShareText({
    spreadName: "Tirada del Tiempo",
    question: "¿Qué rumbo tomar en mi trabajo?",
    drawnCards: [
      { card: DECK[0], reversed: false }, // El Loco
      { card: DECK[1], reversed: true },  // El Mago (inv.)
      { card: DECK[2], reversed: false }, // La Papisa
    ],
    headline: "Un salto lúcido exige soltar el control",
    synthesis: "El ciclo invita a confiar en tu instinto primordial antes de calcular cada detalle técnico.",
    actionAdvice: "Avanza un paso firme hoy sin pedir confirmaciones externas.",
    originUrl: "https://arcana-tarot.app",
  });

  assert.ok(text.includes("Arcana"));
  assert.ok(!text.includes("Nuestra Senda"));
  assert.ok(text.includes("Tirada del Tiempo"));
  assert.ok(text.includes("¿Qué rumbo tomar en mi trabajo?"));
  assert.ok(text.includes("El Loco"));
  assert.ok(text.includes("El Mago"));
  assert.ok(text.includes("_(Invertida)_"));
  assert.ok(text.includes("Un salto lúcido exige soltar el control"));
  assert.ok(text.includes("https://arcana-tarot.app/#tirada"));
});

test("generateWhatsAppShareUrl produces a valid api.whatsapp.com url", () => {
  const url = generateWhatsAppShareUrl({
    spreadName: "Lectura de Amor",
    drawnCards: [{ card: DECK[6], reversed: false }], // Los Enamorados
    headline: "Elección consciente del corazón",
    synthesis: "Armonía profunda entre dos voluntades que se reconocen.",
  });

  assert.ok(url.startsWith("https://api.whatsapp.com/send?text="));
  assert.ok(url.includes(encodeURIComponent("Lectura de Amor")));
  assert.ok(url.includes(encodeURIComponent("Elección consciente")));
});
