import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { DECK } from "./tarot";
import {
  AUTHOR_CARD_IDS,
  AUTHOR_GEMINI_CARDS,
  AUTHOR_VARIANT_CARD_IDS,
  buildMergedCustomOverrides,
  CARD_FRAMING_CROPS,
  getCardFramingCrop,
  resolveAuthorCardOverride,
  TOTAL_AUTHOR_ILLUSTRATIONS,
  type CardFraming,
} from "./customCards";

const UPLOADED_MAJOR_ARCANA_ASSETS = [
  "/assets/aistudio/Gemini_Generated_Image_2i6p492i6p492i6p_cd6679ec.webp",
  "/assets/aistudio/Gemini_Generated_Image_ze27g9ze27g9ze27_bd4ecc21.webp",
  "/assets/aistudio/Gemini_Generated_Image_6fgbn16fgbn16fgb_0de44b13.webp",
  "/assets/aistudio/Gemini_Generated_Image_7knzbi7knzbi7knz_893b42d4.webp",
  "/assets/aistudio/Gemini_Generated_Image_755fj4755fj4755f_b93a8acf.webp",
  "/assets/aistudio/Gemini_Generated_Image_el4te7el4te7el4t_f4fcdd66.webp",
  "/assets/aistudio/Gemini_Generated_Image_hy8g73hy8g73hy8g_dd58bfb6.webp",
  "/assets/aistudio/Gemini_Generated_Image_iq09jsiq09jsiq09_f93c4427.webp",
  "/assets/aistudio/Gemini_Generated_Image_ji0ycjji0ycjji0y_47514dff.webp",
  "/assets/aistudio/Gemini_Generated_Image_l7lc93l7lc93l7lc_10c32de5.webp",
  "/assets/aistudio/Gemini_Generated_Image_luy0tlluy0tlluy0_471fda89.webp",
  "/assets/aistudio/Gemini_Generated_Image_m40fcnm40fcnm40f_8116996c.webp",
  "/assets/aistudio/Gemini_Generated_Image_m347c5m347c5m347_089d36eb.webp",
  "/assets/aistudio/Gemini_Generated_Image_n4vs5in4vs5in4vs_92bafce8.webp",
  "/assets/aistudio/Gemini_Generated_Image_vl1xddvl1xddvl1x_e7f9f18f.webp",
  "/assets/aistudio/Gemini_Generated_Image_yh4j9jyh4j9jyh4j_ad017c7e.webp",
  "/assets/aistudio/Gemini_Generated_Image_4bbysl4bbysl4bby_167a66d5.webp",
  "/assets/aistudio/major_el_mago.webp",
  "/assets/aistudio/major_la_papisa.webp",
  "/assets/aistudio/major_la_emperatriz.webp",
  "/assets/aistudio/major_el_emperador.webp",
  "/assets/aistudio/major_el_hierofante.webp",
  "/assets/aistudio/major_la_justicia.webp",
  "/assets/aistudio/major_el_sol.webp",
  "/assets/aistudio/major_la_templanza.webp",
];

const UPLOADED_AGUAS_BATCH_ASSETS = [
  "/assets/aistudio/copas_dos_de_aguas_alt.webp",
  "/assets/aistudio/copas_nueve_de_aguas_alt.webp",
  "/assets/aistudio/copas_diez_de_aguas.webp",
  "/assets/aistudio/copas_guardian_de_aguas_alt.webp",
  "/assets/aistudio/copas_reina_de_aguas.webp",
  "/assets/aistudio/copas_rey_de_aguas.webp",
];

const UPLOADED_FUEGOS_BATCH_ASSETS = [
  "/assets/aistudio/bastos_as_de_fuegos.webp",
  "/assets/aistudio/bastos_dos_de_fuegos.webp",
  "/assets/aistudio/bastos_tres_de_fuegos.webp",
  "/assets/aistudio/bastos_cuatro_de_fuegos.webp",
  "/assets/aistudio/bastos_cinco_de_fuegos.webp",
  "/assets/aistudio/bastos_seis_de_fuegos.webp",
  "/assets/aistudio/bastos_siete_de_fuegos.webp",
  "/assets/aistudio/bastos_ocho_de_fuegos.webp",
  "/assets/aistudio/bastos_nueve_de_fuegos.webp",
  "/assets/aistudio/bastos_diez_de_fuegos.webp",
  "/assets/aistudio/bastos_paje_de_fuegos.webp",
  "/assets/aistudio/bastos_caballero_de_fuegos.webp",
  "/assets/aistudio/bastos_reina_de_fuegos.webp",
  "/assets/aistudio/bastos_rey_de_fuegos.webp",
];

const UPLOADED_LUCES_BATCH_ASSETS = [
  "/assets/aistudio/oros_as_de_luces.webp",
  "/assets/aistudio/oros_dos_de_luces.webp",
  "/assets/aistudio/oros_tres_de_luces.webp",
  "/assets/aistudio/oros_tres_de_luces_alt.webp",
  "/assets/aistudio/oros_cuatro_de_luces.webp",
  "/assets/aistudio/oros_cinco_de_luces.webp",
  "/assets/aistudio/oros_seis_de_luces.webp",
  "/assets/aistudio/oros_siete_de_luces.webp",
  "/assets/aistudio/oros_ocho_de_luces.webp",
  "/assets/aistudio/oros_nueve_de_luces.webp",
  "/assets/aistudio/oros_diez_de_luces.webp",
  "/assets/aistudio/oros_paje_de_luces.webp",
  "/assets/aistudio/oros_caballero_de_luces.webp",
  "/assets/aistudio/oros_reina_de_luces.webp",
  "/assets/aistudio/oros_rey_de_luces.webp",
];

const UPLOADED_VIENTOS_BATCH_ASSETS = [
  "/assets/aistudio/espadas_as_de_vientos.webp",
  "/assets/aistudio/espadas_dos_de_vientos.webp",
  "/assets/aistudio/espadas_tres_de_vientos.webp",
  "/assets/aistudio/espadas_cuatro_de_vientos.webp",
  "/assets/aistudio/espadas_cinco_de_vientos.webp",
  "/assets/aistudio/espadas_seis_de_vientos.webp",
  "/assets/aistudio/espadas_siete_de_vientos.webp",
  "/assets/aistudio/espadas_ocho_de_vientos.webp",
  "/assets/aistudio/espadas_nueve_de_vientos.webp",
  "/assets/aistudio/espadas_diez_de_vientos.webp",
  "/assets/aistudio/espadas_paje_de_vientos.webp",
  "/assets/aistudio/espadas_caballero_de_vientos.webp",
  "/assets/aistudio/espadas_reina_de_vientos.webp",
  "/assets/aistudio/espadas_rey_de_vientos.webp",
];

test("all custom cards map to valid canonical IDs in the 78-card tarot deck", () => {
  assert.equal(DECK.length, 78);
  assert.equal(AUTHOR_CARD_IDS.length, 78);
  assert.equal(TOTAL_AUTHOR_ILLUSTRATIONS, 86);

  const deckIds = new Set(DECK.map((c) => c.id));
  for (const id of AUTHOR_CARD_IDS) {
    assert.ok(deckIds.has(id), `Expected ${id} to exist in DECK`);
    assert.equal(AUTHOR_GEMINI_CARDS[id].cardId, id);
  }

  const majors = AUTHOR_CARD_IDS.filter((id) => id.startsWith("major-"));
  const copas = AUTHOR_CARD_IDS.filter((id) => id.startsWith("copas-"));
  const bastos = AUTHOR_CARD_IDS.filter((id) => id.startsWith("bastos-"));
  const oros = AUTHOR_CARD_IDS.filter((id) => id.startsWith("oros-"));
  const espadas = AUTHOR_CARD_IDS.filter((id) => id.startsWith("espadas-"));
  assert.equal(majors.length, 22);
  assert.equal(copas.length, 14);
  assert.equal(bastos.length, 14);
  assert.equal(oros.length, 14);
  assert.equal(espadas.length, 14);
});

test("all 25 Major Arcana, 18 Agua, 14 Fuego, 15 Tierra, and 14 Viento WebP illustrations (86 total) exist on disk, stay under 300KB each, and are uniquely wired", () => {
  const wiredUrls: string[] = [];
  for (const card of Object.values(AUTHOR_GEMINI_CARDS)) {
    wiredUrls.push(card.imageUrl);
    if (card.alternateImageUrl) {
      wiredUrls.push(card.alternateImageUrl);
    }
  }

  assert.equal(wiredUrls.length, 86);
  assert.equal(new Set(wiredUrls).size, 86, "Every illustration URL should be unique");

  const wiredSet = new Set(wiredUrls);
  for (const uploadedUrl of [
    ...UPLOADED_MAJOR_ARCANA_ASSETS,
    ...UPLOADED_AGUAS_BATCH_ASSETS,
    ...UPLOADED_FUEGOS_BATCH_ASSETS,
    ...UPLOADED_LUCES_BATCH_ASSETS,
    ...UPLOADED_VIENTOS_BATCH_ASSETS,
  ]) {
    assert.ok(
      wiredSet.has(uploadedUrl),
      `Uploaded card asset ${uploadedUrl} must be wired into AUTHOR_GEMINI_CARDS`
    );
  }

  for (const assetUrl of wiredUrls) {
    assert.ok(assetUrl.endsWith(".webp"), `Expected optimized .webp asset URL, got ${assetUrl}`);
    const diskPath = path.join(process.cwd(), "public", assetUrl);
    assert.ok(fs.existsSync(diskPath), `Expected asset file to exist at ${diskPath}`);
    const stat = fs.statSync(diskPath);
    assert.ok(stat.size > 1024, `Expected non-empty image file at ${diskPath}`);
    assert.ok(
      stat.size < 300 * 1024,
      `Expected optimized card asset < 300KB at ${diskPath}, got ${stat.size} bytes`
    );
  }
});

test("resolveAuthorCardOverride and buildMergedCustomOverrides switch cleanly between primary and alternate art variants", () => {
  assert.deepEqual(
    [...AUTHOR_VARIANT_CARD_IDS].sort(),
    [
      "copas-II",
      "copas-III",
      "copas-IX",
      "copas-S",
      "major-XV",
      "major-XVI",
      "major-XVIII",
      "oros-III",
    ]
  );

  for (const cardId of AUTHOR_VARIANT_CARD_IDS) {
    const primary = resolveAuthorCardOverride(cardId, {});
    const alt = resolveAuthorCardOverride(cardId, { [cardId]: "alt" });
    assert.ok(primary);
    assert.ok(alt);
    assert.notEqual(primary.imageUrl, alt.imageUrl);
    assert.equal(alt.imageUrl, AUTHOR_GEMINI_CARDS[cardId].alternateImageUrl);
    if (AUTHOR_GEMINI_CARDS[cardId].alternateFraming) {
      assert.equal(alt.framing, AUTHOR_GEMINI_CARDS[cardId].alternateFraming);
    }
  }

  const mergedAlt = buildMergedCustomOverrides({
    "major-XVI": "alt",
    "major-XVIII": "alt",
    "copas-II": "alt",
    "oros-III": "alt",
  });
  assert.equal(
    mergedAlt["copas-II"].imageUrl,
    "/assets/aistudio/copas_dos_de_aguas_alt.webp"
  );
  assert.equal(
    mergedAlt["major-XVI"].imageUrl,
    "/assets/aistudio/Gemini_Generated_Image_luy0tlluy0tlluy0_471fda89.webp"
  );
  assert.equal(
    mergedAlt["major-XVIII"].imageUrl,
    "/assets/aistudio/Gemini_Generated_Image_4bbysl4bbysl4bby_167a66d5.webp"
  );
  assert.equal(
    mergedAlt["oros-III"].imageUrl,
    "/assets/aistudio/oros_tres_de_luces_alt.webp"
  );
  assert.equal(mergedAlt["oros-III"].framing, "full-bleed");
});

test("getCardFramingCrop returns valid normalized [0..1] crop boxes and Tailwind scale classes", () => {
  const framings = Object.keys(CARD_FRAMING_CROPS) as CardFraming[];
  assert.equal(framings.length, 6);

  for (const f of framings) {
    const crop = getCardFramingCrop(f);
    assert.ok(crop.sx >= 0 && crop.sx < 1);
    assert.ok(crop.sy >= 0 && crop.sy < 1);
    assert.ok(crop.sw > 0 && crop.sx + crop.sw <= 1.0001);
    assert.ok(crop.sh > 0 && crop.sy + crop.sh <= 1.0001);
    assert.ok(crop.imgScaleClass.includes("scale"));
  }

  assert.equal(AUTHOR_GEMINI_CARDS["copas-X"].framing, "square-inset");
  assert.equal(AUTHOR_GEMINI_CARDS["oros-II"].framing, "square-sheet");
  assert.equal(AUTHOR_GEMINI_CARDS["oros-VIII"].framing, "square-tall");
  assert.equal(AUTHOR_GEMINI_CARDS["oros-X"].framing, "square-sheet");
  assert.equal(AUTHOR_GEMINI_CARDS["oros-S"].framing, "square-sheet");
  assert.equal(AUTHOR_GEMINI_CARDS["oros-Q"].framing, "square-compact");
});

