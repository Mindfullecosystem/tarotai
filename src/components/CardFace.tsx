import { useEffect, useId, useState } from "react";
import type { TarotCardData } from "../data/tarot";
import { getCardFramingCrop, type CardFraming } from "../data/customCards";
import { useCustomDeck } from "../context/CustomDeckContext";
import { useTheme } from "../context/ThemeContext";
import Glyph from "./Glyph";

/* Frente híbrido de la carta:
   - Si existe ilustración personalizada (Arcanos Mayores, Agua, Fuego, Tierra, Viento o subida al Taller),
   - renderiza la lámina en alta resolución encuadrada a proporción 2:3.
   - Si no existe (o si se activa el modo Grabado Clásico), dibuja el grabado dorado procedural. */

const ROMAN_TO_N: Record<string, number> = {
  A: 1,
  II: 2,
  III: 3,
  IV: 4,
  V: 5,
  VI: 6,
  VII: 7,
  VIII: 8,
  IX: 9,
  X: 10,
};

const PIPS: Record<number, Array<[number, number]>> = {
  1: [[0.5, 0.5]],
  2: [
    [0.5, 0.18],
    [0.5, 0.82],
  ],
  3: [
    [0.5, 0.15],
    [0.5, 0.5],
    [0.5, 0.85],
  ],
  4: [
    [0.28, 0.22],
    [0.72, 0.22],
    [0.28, 0.78],
    [0.72, 0.78],
  ],
  5: [
    [0.28, 0.22],
    [0.72, 0.22],
    [0.5, 0.5],
    [0.28, 0.78],
    [0.72, 0.78],
  ],
  6: [
    [0.28, 0.16],
    [0.72, 0.16],
    [0.28, 0.5],
    [0.72, 0.5],
    [0.28, 0.84],
    [0.72, 0.84],
  ],
  7: [
    [0.28, 0.16],
    [0.72, 0.16],
    [0.5, 0.33],
    [0.28, 0.5],
    [0.72, 0.5],
    [0.28, 0.84],
    [0.72, 0.84],
  ],
  8: [
    [0.28, 0.12],
    [0.72, 0.12],
    [0.28, 0.37],
    [0.72, 0.37],
    [0.28, 0.63],
    [0.72, 0.63],
    [0.28, 0.88],
    [0.72, 0.88],
  ],
  9: [
    [0.25, 0.14],
    [0.5, 0.14],
    [0.75, 0.14],
    [0.25, 0.5],
    [0.5, 0.5],
    [0.75, 0.5],
    [0.25, 0.86],
    [0.5, 0.86],
    [0.75, 0.86],
  ],
  10: [
    [0.28, 0.12],
    [0.72, 0.12],
    [0.5, 0.25],
    [0.28, 0.38],
    [0.72, 0.38],
    [0.28, 0.62],
    [0.72, 0.62],
    [0.5, 0.75],
    [0.28, 0.88],
    [0.72, 0.88],
  ],
};

function CornerFleuron({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <path
      transform={`translate(${x} ${y}) rotate(${r})`}
      d="M0 -9 L2.4 -2.4 L9 0 L2.4 2.4 L0 9 L-2.4 2.4 L-9 0 L-2.4 -2.4 Z"
      fill="none"
      stroke="#b8934f"
      strokeWidth="1.4"
      opacity="0.9"
    />
  );
}

export default function CardFace({
  card,
  className = "",
  artOverride,
  priority = false,
}: {
  card: TarotCardData;
  className?: string;
  artOverride?: { imageUrl: string; framing: CardFraming } | null;
  priority?: boolean;
}) {
  const uid = useId().replace(/[:]/g, "");
  const { getCardArt, resolveCard } = useCustomDeck();
  const { isSky } = useTheme();
  const resolved = resolveCard(card);
  const customArt = artOverride ?? getCardArt(card.id);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [customArt?.imageUrl]);

  if (customArt && customArt.imageUrl && !imgFailed) {
    const framingCrop = getCardFramingCrop(customArt.framing);
    return (
      <div
        className={`relative aspect-[2/3] select-none overflow-hidden bg-night-900 ${className}`}
      >
        {/* Silueta celestial de espera mientras decodifica la lámina */}
        <div
          className="pointer-events-none absolute inset-0 flex items-center justify-center bg-gradient-to-b from-night-800/80 via-night-900 to-night-950 ring-1 ring-inset ring-gold-700/25"
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" className="h-8 w-8 text-gold-500/25">
            <path
              d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
            />
          </svg>
        </div>
        <img
          src={customArt.imageUrl}
          alt={resolved.name}
          width={512}
          height={768}
          loading={priority ? "eager" : "lazy"}
          decoding={priority ? "sync" : "async"}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`relative z-[1] h-full w-full object-cover object-center ${framingCrop.imgScaleClass}`}
        />
        {/* Bisel dorado sutil para unificar todas las láminas con el altar nocturno */}
        <div
          className="pointer-events-none absolute inset-0 z-[2] rounded-[inherit] ring-1 ring-inset ring-gold-400/45"
          aria-hidden="true"
        />
      </div>
    );
  }

  const isMinor = resolved.arcana === "minor";
  const pipCount = ROMAN_TO_N[resolved.numeral];
  const isCourt = isMinor && !pipCount;
  const nameSize = resolved.name.length > 15 ? 11.8 : 14.5;

  const plateBgA = isSky ? "#fcfdff" : "#281a4a";
  const plateBgB = isSky ? "#ebf3ff" : "#18102c";
  const plateBgC = isSky ? "#f5edff" : "#0e081c";
  const haloColor = isSky ? "#eab548" : "#d9b15f";
  const borderColor = isSky ? "#a66f14" : "#99773c";
  const lineColor = isSky ? "#b8821c" : "#e5c073";
  const numeralFill = isSky ? "#7c5008" : "#f5dc9f";
  const titleFill = isSky ? "#13284a" : "#f5ecdc";
  const subFill = isSky ? "#3d547c" : "#a293c9";

  return (
    <svg
      viewBox="0 0 240 360"
      className={className}
      role="img"
      aria-label={resolved.name}
    >
      <defs>
        <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={plateBgA} />
          <stop offset="55%" stopColor={plateBgB} />
          <stop offset="100%" stopColor={plateBgC} />
        </linearGradient>
        <radialGradient id={`halo-${uid}`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor={haloColor} stopOpacity={isSky ? "0.28" : "0.26"} />
          <stop offset="70%" stopColor={haloColor} stopOpacity="0.06" />
          <stop offset="100%" stopColor={haloColor} stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect x="2" y="2" width="236" height="356" rx="14" fill={`url(#bg-${uid})`} />
      <rect
        x="2"
        y="2"
        width="236"
        height="356"
        rx="14"
        fill="none"
        stroke={borderColor}
        strokeWidth="2.5"
      />
      <rect
        x="11"
        y="11"
        width="218"
        height="338"
        rx="9"
        fill="none"
        stroke={lineColor}
        strokeWidth="1"
        opacity="0.62"
      />

      <CornerFleuron x={26} y={26} r={0} />
      <CornerFleuron x={214} y={26} r={0} />
      <CornerFleuron x={26} y={334} r={0} />
      <CornerFleuron x={214} y={334} r={0} />

      <text
        x="120"
        y="52"
        textAnchor="middle"
        fontFamily="Cinzel, serif"
        fontWeight="700"
        fontSize="25"
        fill={numeralFill}
        letterSpacing="2"
      >
        {resolved.numeral}
      </text>
      <path d="M84 64h72" stroke={borderColor} strokeWidth="1" opacity="0.7" />
      <circle cx="120" cy="64" r="2.4" fill={lineColor} />

      <circle cx="120" cy="180" r="82" fill={`url(#halo-${uid})`} />
      <circle
        cx="120"
        cy="180"
        r="72"
        fill="none"
        stroke={lineColor}
        strokeWidth="1.2"
        opacity="0.68"
      />
      <circle
        cx="120"
        cy="180"
        r="79"
        fill="none"
        stroke={borderColor}
        strokeWidth="0.8"
        strokeDasharray="2 6"
        opacity="0.8"
      />
      {Array.from({ length: 16 }).map((_, i) => {
        const a = (i * 22.5 * Math.PI) / 180;
        return (
          <line
            key={i}
            x1={120 + 72 * Math.cos(a)}
            y1={180 + 72 * Math.sin(a)}
            x2={120 + 66 * Math.cos(a)}
            y2={180 + 66 * Math.sin(a)}
            stroke="#d9b36c"
            strokeWidth="1"
            opacity="0.5"
          />
        );
      })}

      {!isMinor && (
        <svg x="63" y="123" width="114" height="114">
          <Glyph
            id={resolved.glyph}
            className="h-full w-full text-gold-500"
            strokeWidth={3.4}
          />
        </svg>
      )}

      {isMinor && pipCount && (
        <>
          {PIPS[pipCount].map(([fx, fy], i) => {
            const s =
              pipCount <= 1
                ? 92
                : pipCount <= 3
                ? 60
                : pipCount <= 6
                ? 46
                : 34;
            return (
              <svg
                key={i}
                x={62 + fx * 116 - s / 2}
                y={110 + fy * 140 - s / 2}
                width={s}
                height={s}
              >
                <Glyph
                  id={resolved.glyph}
                  className="h-full w-full text-gold-500"
                  strokeWidth={5.2}
                />
              </svg>
            );
          })}
        </>
      )}

      {isCourt && (
        <>
          <text
            x="120"
            y="140"
            textAnchor="middle"
            fontFamily="Cinzel, serif"
            fontWeight="700"
            fontSize="30"
            fill={numeralFill}
          >
            {resolved.numeral}
          </text>
          <svg x="75" y="148" width="90" height="90">
            <Glyph
              id={resolved.glyph}
              className="h-full w-full text-gold-500"
              strokeWidth={4.2}
            />
          </svg>
          <path d="M88 246h64" stroke={borderColor} strokeWidth="1" opacity="0.7" />
        </>
      )}

      <text
        x="120"
        y="306"
        textAnchor="middle"
        fontFamily="Cinzel, serif"
        fontWeight="600"
        fontSize={nameSize}
        fill={titleFill}
        letterSpacing="1.5"
      >
        {resolved.name.toUpperCase()}
      </text>
      <text
        x="120"
        y="324"
        textAnchor="middle"
        fontFamily="Cormorant Garamond, serif"
        fontStyle="italic"
        fontSize="11"
        fill={subFill}
        letterSpacing="2"
      >
        {resolved.arcana === "major"
          ? "· arcano mayor ·"
          : `· ${resolved.element} ·`}
      </text>
      <path
        d="M96 336l4-4 4 4-4 4z"
        fill={lineColor}
        transform="translate(16 0)"
      />
      <path
        d="M96 336l4-4 4 4-4 4z"
        fill="none"
        stroke={borderColor}
        transform="translate(-16 0)"
      />
    </svg>
  );
}
