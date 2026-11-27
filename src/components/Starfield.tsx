import { useEffect, useRef } from "react";

/* Cielo atmosférico dual — Nebulosas y estrellas radiantes (Noche) · Nubes pastel y destellos cuquis (Cielo) */

interface Star {
  x: number;
  y: number;
  r: number;
  base: number;
  amp: number;
  speed: number;
  phase: number;
  gold: boolean;
  blush: boolean;
}

interface CloudPuff {
  xFrac: number;
  yFrac: number;
  rx: number;
  ry: number;
  driftAmp: number;
  speed: number;
  phase: number;
  tint: "white" | "blush" | "lavender" | "nebulaViolet" | "nebulaBlue" | "nebulaGold";
}

function drawSparkle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  lineWidth = 0.8
) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.moveTo(x - radius, y);
  ctx.lineTo(x + radius, y);
  ctx.moveTo(x, y - radius);
  ctx.lineTo(x, y + radius);
  ctx.stroke();
}

export default function Starfield() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let stars: Star[] = [];
    let puffs: CloudPuff[] = [];
    let raf = 0;

    const seed = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(
        165,
        Math.max(48, Math.floor((window.innerWidth * window.innerHeight) / 9600))
      );
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        r: Math.random() * 1.45 + 0.35,
        base: Math.random() * 0.36 + 0.14,
        amp: Math.random() * 0.52 + 0.22,
        speed: Math.random() * 0.9 + 0.25,
        phase: Math.random() * Math.PI * 2,
        gold: Math.random() < 0.36,
        blush: Math.random() < 0.24,
      }));

      puffs = [
        { xFrac: 0.14, yFrac: 0.2, rx: 240, ry: 120, driftAmp: 16, speed: 0.12, phase: 0.4, tint: "white" },
        { xFrac: 0.84, yFrac: 0.16, rx: 270, ry: 135, driftAmp: 18, speed: 0.1, phase: 1.8, tint: "blush" },
        { xFrac: 0.48, yFrac: 0.34, rx: 290, ry: 140, driftAmp: 14, speed: 0.09, phase: 3.1, tint: "lavender" },
        { xFrac: 0.22, yFrac: 0.72, rx: 260, ry: 125, driftAmp: 15, speed: 0.11, phase: 4.2, tint: "blush" },
        { xFrac: 0.78, yFrac: 0.78, rx: 280, ry: 130, driftAmp: 16, speed: 0.08, phase: 5.1, tint: "white" },
        { xFrac: 0.76, yFrac: 0.22, rx: 320, ry: 220, driftAmp: 10, speed: 0.06, phase: 0.7, tint: "nebulaViolet" },
        { xFrac: 0.2, yFrac: 0.56, rx: 300, ry: 210, driftAmp: 10, speed: 0.05, phase: 2.3, tint: "nebulaBlue" },
        { xFrac: 0.54, yFrac: 0.82, rx: 260, ry: 170, driftAmp: 8, speed: 0.07, phase: 4.0, tint: "nebulaGold" },
      ];
    };

    let hasPaintedOnce = false;
    let lastPaint = 0;

    const paint = (t: number, force = false) => {
      const modalCovering = document.body.style.overflow === "hidden";
      if (
        !force &&
        hasPaintedOnce &&
        (document.hidden || modalCovering || t - lastPaint < 190)
      ) {
        if (!reduced) raf = requestAnimationFrame((ts) => paint(ts));
        return;
      }
      hasPaintedOnce = true;
      lastPaint = t;

      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);
      const isSky = document.documentElement.classList.contains("theme-sky");

      // Capas suaves de atmósfera (nubes acuarela pastel en Cielo · nebulosas cósmicas en Noche)
      for (const p of puffs) {
        const isSkyPuff =
          p.tint === "white" || p.tint === "blush" || p.tint === "lavender";
        if (isSky !== isSkyPuff) continue;

        const dx = reduced ? 0 : Math.sin(t * 0.00025 * p.speed * 10 + p.phase) * p.driftAmp;
        const dy = reduced ? 0 : Math.cos(t * 0.0002 * p.speed * 10 + p.phase) * (p.driftAmp * 0.35);
        const cx = p.xFrac * w + dx;
        const cy = p.yFrac * h + dy;
        const radius = Math.max(p.rx, p.ry);

        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, p.ry / p.rx);
        const grad = ctx.createRadialGradient(0, 0, radius * 0.08, 0, 0, radius);
        if (p.tint === "white") {
          grad.addColorStop(0, "rgba(255, 255, 255, 0.55)");
          grad.addColorStop(0.55, "rgba(255, 255, 255, 0.22)");
          grad.addColorStop(1, "rgba(255, 255, 255, 0)");
        } else if (p.tint === "blush") {
          grad.addColorStop(0, "rgba(255, 224, 238, 0.48)");
          grad.addColorStop(0.55, "rgba(255, 232, 244, 0.18)");
          grad.addColorStop(1, "rgba(255, 232, 244, 0)");
        } else if (p.tint === "lavender") {
          grad.addColorStop(0, "rgba(224, 228, 255, 0.45)");
          grad.addColorStop(0.55, "rgba(224, 228, 255, 0.16)");
          grad.addColorStop(1, "rgba(224, 228, 255, 0)");
        } else if (p.tint === "nebulaViolet") {
          grad.addColorStop(0, "rgba(128, 78, 218, 0.12)");
          grad.addColorStop(0.55, "rgba(92, 52, 168, 0.05)");
          grad.addColorStop(1, "rgba(92, 52, 168, 0)");
        } else if (p.tint === "nebulaBlue") {
          grad.addColorStop(0, "rgba(56, 108, 204, 0.1)");
          grad.addColorStop(0.55, "rgba(38, 72, 152, 0.04)");
          grad.addColorStop(1, "rgba(38, 72, 152, 0)");
        } else {
          grad.addColorStop(0, "rgba(217, 177, 95, 0.09)");
          grad.addColorStop(0.6, "rgba(217, 177, 95, 0.03)");
          grad.addColorStop(1, "rgba(217, 177, 95, 0)");
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Estrellas, destellos y perlitas celestiales
      for (const s of stars) {
        const a = reduced
          ? s.base + s.amp * 0.55
          : s.base + s.amp * (0.5 + 0.5 * Math.sin(t * 0.001 * s.speed + s.phase));

        if (!isSky && s.r > 1.35) {
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r * 3.1, 0, Math.PI * 2);
          ctx.fillStyle = s.gold
            ? `rgba(243, 215, 153, ${a * 0.16})`
            : `rgba(196, 181, 253, ${a * 0.14})`;
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(s.x, s.y, isSky ? s.r * 1.15 : s.r, 0, Math.PI * 2);
        ctx.fillStyle = isSky
          ? s.blush
            ? `rgba(232, 125, 166, ${a * 0.55})`
            : s.gold
            ? `rgba(218, 155, 42, ${a * 0.62})`
            : `rgba(88, 136, 212, ${a * 0.48})`
          : s.gold
          ? `rgba(245, 220, 162, ${Math.min(1, a * 1.05)})`
          : s.blush
          ? `rgba(232, 200, 245, ${a * 0.85})`
          : `rgba(222, 215, 245, ${a * 0.85})`;
        ctx.fill();

        if (s.r > 1.12) {
          drawSparkle(
            ctx,
            s.x,
            s.y,
            s.r * (isSky ? 3.5 : 3.8),
            isSky
              ? s.blush
                ? `rgba(232, 125, 166, ${a * 0.42})`
                : `rgba(208, 145, 36, ${a * 0.48})`
              : s.gold
              ? `rgba(245, 220, 162, ${a * 0.48})`
              : `rgba(224, 215, 252, ${a * 0.35})`,
            isSky ? 0.75 : 0.65
          );
        }
      }
      if (!reduced) raf = requestAnimationFrame((ts) => paint(ts));
    };

    seed();
    raf = requestAnimationFrame((ts) => paint(ts, true));

    const observer = new MutationObserver(() => {
      paint(performance.now(), true);
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    const onResize = () => {
      seed();
      hasPaintedOnce = false;
      paint(performance.now(), true);
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-0" aria-hidden="true" />;
}

