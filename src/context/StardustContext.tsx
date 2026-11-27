import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import {
  appendWithParticleCap,
  computeParticleOpacity,
  createStardustBurst,
  stepStardustParticle,
  type StardustIntensity,
  type StardustParticle,
} from "../lib/stardust";
import { useTheme } from "./ThemeContext";

interface StardustContextValue {
  burstAtPoint: (
    x: number,
    y: number,
    intensity?: StardustIntensity,
    spreadRadius?: number
  ) => void;
  burstAtElement: (
    el: HTMLElement | null,
    intensity?: StardustIntensity
  ) => void;
  burstFromClick: (
    e: ReactMouseEvent<HTMLElement>,
    intensity?: StardustIntensity
  ) => void;
}

const NOOP = () => {};

const StardustContext = createContext<StardustContextValue>({
  burstAtPoint: NOOP,
  burstAtElement: NOOP,
  burstFromClick: NOOP,
});

function drawFourPointSpark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rotation: number,
  color: string,
  alpha: number,
  isSky: boolean
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.globalAlpha = alpha;

  // Halo difuso alrededor de la chispa
  ctx.shadowColor = color;
  ctx.shadowBlur = isSky ? radius * 1.4 : radius * 2.3;
  ctx.fillStyle = color;

  const inner = radius * 0.24;
  ctx.beginPath();
  ctx.moveTo(0, -radius);
  ctx.lineTo(inner, -inner);
  ctx.lineTo(radius, 0);
  ctx.lineTo(inner, inner);
  ctx.lineTo(0, radius);
  ctx.lineTo(-inner, inner);
  ctx.lineTo(-radius, 0);
  ctx.lineTo(-inner, -inner);
  ctx.closePath();
  ctx.fill();

  // Núcleo luminoso central en Modo Oscuro o brillo perlado
  ctx.shadowBlur = 0;
  ctx.globalAlpha = alpha * 0.9;
  ctx.fillStyle = isSky ? "#fffdf7" : "#ffffff";
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0.7, radius * 0.16), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawMote(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  alpha: number,
  isSky: boolean
) {
  ctx.save();
  ctx.globalAlpha = alpha * 0.35;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius * (isSky ? 2.0 : 2.5), 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function StardustProvider({ children }: { children: ReactNode }) {
  const { isSky } = useTheme();
  const isSkyRef = useRef(isSky);
  isSkyRef.current = isSky;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<StardustParticle[]>([]);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const burstCounterRef = useRef<number>(0);

  const syncCanvasSize = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    }
  }, []);

  useEffect(() => {
    syncCanvasSize();
    window.addEventListener("resize", syncCanvasSize);
    return () => {
      window.removeEventListener("resize", syncCanvasSize);
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [syncCanvasSize]);

  const startLoop = useCallback(() => {
    if (rafRef.current !== null) return;
    lastTimeRef.current = performance.now();

    const tick = (now: number) => {
      const dtSec = Math.min(0.05, Math.max(0.001, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (!canvas || !ctx) {
        rafRef.current = null;
        return;
      }

      syncCanvasSize();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      const alive: StardustParticle[] = [];
      const skyMode = isSkyRef.current;

      for (const p of particlesRef.current) {
        if (!stepStardustParticle(p, dtSec)) continue;
        alive.push(p);
        const opacity = computeParticleOpacity(p);
        if (opacity <= 0.01) continue;

        if (p.shape === "spark") {
          drawFourPointSpark(
            ctx,
            p.x,
            p.y,
            p.size,
            p.rotation,
            p.color,
            opacity,
            skyMode
          );
        } else {
          drawMote(ctx, p.x, p.y, p.size, p.color, opacity, skyMode);
        }
      }

      particlesRef.current = alive;
      canvas.dataset.activeParticles = String(alive.length);

      if (alive.length > 0) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [syncCanvasSize]);

  const burstAtPoint = useCallback(
    (
      x: number,
      y: number,
      intensity: StardustIntensity = "pick",
      spreadRadius = 20
    ) => {
      if (typeof window === "undefined") return;
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        return;
      }

      const incoming = createStardustBurst({
        x,
        y,
        isSky: isSkyRef.current,
        intensity,
        spreadRadius,
      });

      particlesRef.current = appendWithParticleCap(
        particlesRef.current,
        incoming
      );
      burstCounterRef.current += 1;

      if (canvasRef.current) {
        canvasRef.current.dataset.bursts = String(burstCounterRef.current);
        canvasRef.current.dataset.activeParticles = String(
          particlesRef.current.length
        );
      }

      startLoop();
    },
    [startLoop]
  );

  const burstAtElement = useCallback(
    (el: HTMLElement | null, intensity: StardustIntensity = "reveal") => {
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;
      burstAtPoint(
        rect.left + rect.width / 2,
        rect.top + rect.height / 2,
        intensity,
        Math.min(44, Math.max(18, rect.width * 0.28))
      );
    },
    [burstAtPoint]
  );

  const burstFromClick = useCallback(
    (e: ReactMouseEvent<HTMLElement>, intensity: StardustIntensity = "pick") => {
      const hasPointerCoords = e.clientX !== 0 || e.clientY !== 0;
      if (hasPointerCoords) {
        burstAtPoint(e.clientX, e.clientY, intensity, 22);
        return;
      }
      burstAtElement(e.currentTarget, intensity);
    },
    [burstAtElement, burstAtPoint]
  );

  const value = useMemo(
    () => ({ burstAtPoint, burstAtElement, burstFromClick }),
    [burstAtElement, burstAtPoint, burstFromClick]
  );

  return (
    <StardustContext.Provider value={value}>
      {children}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        data-testid="stardust-canvas"
        data-bursts="0"
        data-active-particles="0"
        className="pointer-events-none fixed inset-0 z-40"
      />
    </StardustContext.Provider>
  );
}

export function useStardust(): StardustContextValue {
  return useContext(StardustContext);
}
