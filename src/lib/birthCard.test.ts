import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateSoulNumber,
  calculateTarotBirthProfile,
  getZodiacSignFromDate,
  isValidCalendarDate,
  parseIsoBirthDate,
  reduceTarotNumber,
} from "./birthCard";

test("reduceTarotNumber reduces numbers to <= 22 correctly", () => {
  assert.equal(reduceTarotNumber(2011), 4); // 2+0+1+1 = 4
  assert.equal(reduceTarotNumber(2027), 11); // 2+0+2+7 = 11
  assert.equal(reduceTarotNumber(1972), 19); // 1+9+7+2 = 19
  assert.equal(reduceTarotNumber(22), 22);
  assert.equal(reduceTarotNumber(1), 1);
  assert.equal(reduceTarotNumber(23), 5); // 2+3 = 5
});

test("calculateSoulNumber resolves secondary cards for double-digit majors", () => {
  assert.equal(calculateSoulNumber(4), undefined);
  assert.equal(calculateSoulNumber(11), 2); // 1+1=2 (Justicia -> Sacerdotisa)
  assert.equal(calculateSoulNumber(14), 5); // 1+4=5 (Templanza -> Hierofante)
  assert.equal(calculateSoulNumber(19), 1); // 1+9=10 -> 1 (Sol -> Mago)
  assert.equal(calculateSoulNumber(22), 4); // 2+2=4 (Loco -> Emperador)
});

test("getZodiacSignFromDate maps day and month to astronomical signs", () => {
  assert.equal(getZodiacSignFromDate(21, 3).id, "aries");
  assert.equal(getZodiacSignFromDate(14, 7).id, "cancer");
  assert.equal(getZodiacSignFromDate(15, 8).id, "leo");
  assert.equal(getZodiacSignFromDate(25, 12).id, "capricornio");
});

test("calculateTarotBirthProfile generates complete profile with cards and mantras", () => {
  const profile = calculateTarotBirthProfile(14, 7, 1990);
  assert.equal(profile.primaryNumeral, "IV");
  assert.equal(profile.primaryCard.name, "El Emperador");
  assert.equal(profile.zodiacSign.name, "Cáncer");
  assert.ok(profile.anchorMantra.includes("Construyo"));
  assert.ok(profile.esotericSummary.includes("Soberano"));

  const mundo = calculateTarotBirthProfile(3, 3, 1950);
  assert.equal(mundo.primaryNumber, 21);
  assert.ok(mundo.anchorMantra.includes("Danzo en armonía"));
});

test("isValidCalendarDate and parseIsoBirthDate validate leap years and reject impossible dates", () => {
  assert.equal(isValidCalendarDate(29, 2, 2020), true);
  assert.equal(isValidCalendarDate(29, 2, 2021), false);
  assert.equal(isValidCalendarDate(31, 2, 2020), false);
  assert.equal(isValidCalendarDate(31, 4, 2024), false);

  assert.deepEqual(parseIsoBirthDate("1994-06-21"), {
    day: 21,
    month: 6,
    year: 1994,
  });
  assert.equal(parseIsoBirthDate("2021-02-29"), null);
  assert.equal(parseIsoBirthDate("2020-02-31"), null);
  assert.equal(parseIsoBirthDate("not-a-date"), null);
});

