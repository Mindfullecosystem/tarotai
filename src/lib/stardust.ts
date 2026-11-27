export type StardustIntensity = "soft" | "pick" | "reveal";

export type StardustShape = "spark" | "mote";

export interface StardustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vRot: number;
  age: number;
  life: number;
  alpha: number;
  color: string;
  shape: StardustShape;
  twinklePhase: number;
}

export interface StardustBurstOptions {
  x: number;
  y: number;
  isSky?: boolean;
  intensity?: StardustIntensity;
  spreadRadius?: number;
  rng?: () => number;
}

export const MAX_STARDUST_PARTICLES = 180;

const NIGHT_PALETTE = [
  "#fbf0cf", // gold-200 starlight
  "#f3d799", // gold-300 warm gold
  "#e5c073", // gold-400 antique gold
  "#cabfe4", // plum-300 celestial lavender
  "#e79dae", // rose-400 stardust blush
] as const;

const SKY_PALETTE = [
  "#d89b2b", // warm honey gold
  "#eab548", // sunlit honey
  "#d66d98", // pastel rose-blush
  "#6b9ee8", // cerulean shimmer
  "#ffffff", // porcelain sparkle
] as const;

export function getStardustPalette(isSky: boolean): readonly string[] {
  return isSky ? SKY_PALETTE : NIGHT_PALETTE;
}

export function getBurstCount(intensity: StardustIntensity): number {
  switch (intensity) {
    case "reveal":
      return 32;
    case "pick":
      return 24;
    case "soft":
    default:
      return 16;
  }
}

export function createStardustBurst({
  x,
  y,
  isSky = false,
  intensity = "pick",
  spreadRadius = 18,
  rng = Math.random,
}: StardustBurstOptions): StardustParticle[] {
  const count = getBurstCount(intensity);
  const palette = getStardustPalette(isSky);
  const particles: StardustParticle[] = [];

  const baseSpeed = intensity === "reveal" ? 132 : intensity === "pick" ? 112 : 90;

  for (let i = 0; i < count; i += 1) {
    // Distribución angular equilibrada con variación orgánica
    const angle = ((Math.PI * 2) / count) * i + (rng() - 0.5) * 0.42;
    const radialOffset = rng() * spreadRadius;
    const speed = baseSpeed * (0.28 + rng() * 0.78);

    // Las chispas estelares de 4 puntas representan ~38% del polvo; el resto son motas suaves
    const shape: StardustShape = i % 3 === 0 || rng() < 0.18 ? "spark" : "mote";
    const size =
      shape === "spark"
        ? 3.8 + rng() * (intensity === "reveal" ? 4.4 : 3.2)
        : 1.5 + rng() * 2.5;
    const life =
      (intensity === "reveal" ? 0.92 : 0.78) + rng() * 0.42;

    const color = palette[Math.floor(rng() * palette.length) % palette.length];

    particles.push({
      x: x + Math.cos(angle) * radialOffset,
      y: y + Math.sin(angle) * radialOffset,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 22 - rng() * 26, // ligero impulso ascendente mágico
      size,
      rotation: rng() * Math.PI * 2,
      vRot: (rng() - 0.5) * 2.4,
      age: 0,
      life,
      alpha: 0.78 + rng() * 0.22,
      color,
      shape,
      twinklePhase: rng() * Math.PI * 2,
    });
  }

  return particles;
}

export function stepStardustParticle(
  p: StardustParticle,
  dtSec: number
): boolean {
  const nextAge = p.age + dtSec;
  if (nextAge >= p.life) return false;

  const drag = Math.pow(0.18, dtSec);
  p.vx *= drag;
  p.vy = p.vy * drag - 26 * dtSec; // flotación suave ascendente

  p.x += p.vx * dtSec;
  p.y += p.vy * dtSec;
  p.rotation += p.vRot * dtSec;
  p.age = nextAge;
  return true;
}

export function computeParticleOpacity(p: StardustParticle): number {
  if (p.life <= 0) return 0;
  const t = Math.min(1, Math.max(0, p.age / p.life));
  // Entrada rápida suave y desvanecimiento cuadrático sedoso
  const fadeIn = t < 0.12 ? t / 0.12 : 1;
  const fadeOut = Math.pow(1 - t, 1.55);
  const shimmer = 0.84 + 0.16 * Math.sin(p.age * 11 + p.twinklePhase);
  return Math.max(0, Math.min(1, p.alpha * fadeIn * fadeOut * shimmer));
}

export function appendWithParticleCap(
  current: StardustParticle[],
  incoming: StardustParticle[],
  cap = MAX_STARDUST_PARTICLES
): StardustParticle[] {
  const combined = [...current, ...incoming];
  if (combined.length <= cap) return combined;
  return combined.slice(combined.length - cap);
}
