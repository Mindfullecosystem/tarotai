import test from "node:test";
import assert from "node:assert/strict";
import {
  appendWithParticleCap,
  computeParticleOpacity,
  createStardustBurst,
  getBurstCount,
  getStardustPalette,
  MAX_STARDUST_PARTICLES,
  stepStardustParticle,
} from "./stardust";

function createSeededRng(seed = 12345): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test("createStardustBurst spawns expected count and palette per theme and intensity", () => {
  const nightPick = createStardustBurst({
    x: 400,
    y: 300,
    isSky: false,
    intensity: "pick",
    rng: createSeededRng(1),
  });
  assert.equal(nightPick.length, getBurstCount("pick"));
  const nightPalette = new Set(getStardustPalette(false));
  for (const p of nightPick) {
    assert.ok(nightPalette.has(p.color));
    assert.ok(p.life >= 0.78 && p.life <= 1.25);
  }

  const skyReveal = createStardustBurst({
    x: 220,
    y: 180,
    isSky: true,
    intensity: "reveal",
    rng: createSeededRng(2),
  });
  assert.equal(skyReveal.length, getBurstCount("reveal"));
  const skyPalette = new Set(getStardustPalette(true));
  for (const p of skyReveal) {
    assert.ok(skyPalette.has(p.color));
  }
  assert.ok(skyReveal.some((p) => p.shape === "spark"));
  assert.ok(skyReveal.some((p) => p.shape === "mote"));
});

test("stepStardustParticle advances physics, applies drag + gentle lift, and expires after life", () => {
  const [p] = createStardustBurst({
    x: 100,
    y: 200,
    intensity: "soft",
    rng: createSeededRng(99),
  });
  const initialAge = p.age;
  const alive = stepStardustParticle(p, 0.05);
  assert.equal(alive, true);
  assert.ok(p.age > initialAge);

  // Al principio la opacidad es positiva y al superar life se extingue
  assert.ok(computeParticleOpacity(p) > 0);
  const expired = stepStardustParticle(p, p.life + 0.5);
  assert.equal(expired, false);
});

test("appendWithParticleCap caps active particle list without overflowing", () => {
  const existing = createStardustBurst({
    x: 0,
    y: 0,
    intensity: "reveal",
    rng: createSeededRng(5),
  });
  const many = Array.from({ length: 6 }, (_, i) =>
    createStardustBurst({
      x: i * 10,
      y: 0,
      intensity: "reveal",
      rng: createSeededRng(10 + i),
    })
  ).flat();

  const capped = appendWithParticleCap(existing, many);
  assert.equal(capped.length, MAX_STARDUST_PARTICLES);
});
