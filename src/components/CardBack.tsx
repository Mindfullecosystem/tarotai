import { useId } from "react";
import { useTheme } from "../context/ThemeContext";

/* Dorso de la carta — terciopelo cosmos oro (Modo Noche) · porcelana cielo nacarado (Modo Cielo) */

export default function CardBack({ className }: { className?: string }) {
  const uid = useId().replace(/[:]/g, "");
  const { isSky } = useTheme();

  const stopA = isSky ? "#f7fbff" : "#281a4a";
  const stopB = isSky ? "#dcebff" : "#150c29";
  const stopC = isSky ? "#f4ecff" : "#0b0616";
  const outerStroke = isSky ? "#c89638" : "#c89d4c";
  const innerStroke = isSky ? "#dfa842" : "#e5c073";
  const dashedStroke = isSky ? "#9ab8e4" : "#8f6f3a";
  const patternStroke = isSky ? "#b89046" : "#a88446";
  const moonStroke = isSky ? "#a87012" : "#fbf0cf";
  const moonFill = isSky ? "rgba(234, 181, 72, 0.25)" : "rgba(243, 215, 153, 0.18)";
  const accentStar = isSky ? "#d88a32" : "#f3d799";

  return (
    <svg viewBox="0 0 240 360" className={className} role="img" aria-label="Dorso de carta de tarot">
      <defs>
        <linearGradient id={`bgb-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={stopA} />
          <stop offset="52%" stopColor={stopB} />
          <stop offset="100%" stopColor={stopC} />
        </linearGradient>
        <radialGradient id={`aura-${uid}`} cx="0.5" cy="0.5" r="0.48">
          <stop offset="0%" stopColor={isSky ? "#ffe2ef" : "#d9b15f"} stopOpacity={isSky ? "0.65" : "0.22"} />
          <stop offset="65%" stopColor={isSky ? "#dbeafe" : "#7c4dd6"} stopOpacity={isSky ? "0.25" : "0.08"} />
          <stop offset="100%" stopColor={stopB} stopOpacity="0" />
        </radialGradient>
        <pattern id={`stars-${uid}`} width="30" height="30" patternUnits="userSpaceOnUse">
          <path
            d="M15 6l2 5.5L22.5 15 17 17l-2 5.5L13 17l-5.5-2L13 13.5z"
            fill="none"
            stroke={patternStroke}
            strokeWidth="0.85"
            opacity={isSky ? "0.42" : "0.58"}
            transform="scale(0.72) translate(6 6)"
          />
          <circle cx="3" cy="24" r="0.95" fill={accentStar} opacity={isSky ? "0.45" : "0.55"} />
        </pattern>
      </defs>

      <rect x="2" y="2" width="236" height="356" rx="14" fill={`url(#bgb-${uid})`} />
      <rect x="2" y="2" width="236" height="356" rx="14" fill={`url(#stars-${uid})`} />
      <circle cx="120" cy="180" r="88" fill={`url(#aura-${uid})`} />
      <rect x="2" y="2" width="236" height="356" rx="14" fill="none" stroke={outerStroke} strokeWidth="2.5" />
      <rect x="12" y="12" width="216" height="336" rx="9" fill="none" stroke={innerStroke} strokeWidth="1.1" opacity="0.68" />
      <rect x="20" y="20" width="200" height="320" rx="6" fill="none" stroke={dashedStroke} strokeWidth="0.9" strokeDasharray="1 5" opacity="0.9" />

      {/* medallón central: luna y estrella */}
      <circle cx="120" cy="180" r="66" fill="none" stroke={innerStroke} strokeWidth="1.25" opacity="0.78" />
      <circle cx="120" cy="180" r="58" fill="none" stroke={dashedStroke} strokeWidth="0.9" strokeDasharray="3 5" />
      <path d="M132 148a36 36 0 1 0 0 64 29 29 0 1 1 0-64z" fill={moonFill} stroke={moonStroke} strokeWidth="2.8" strokeLinejoin="round" />
      <path d="M146 160l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill={accentStar} />
      <circle cx="98" cy="160" r="1.7" fill={accentStar} />
      <circle cx="104" cy="206" r="1.4" fill={isSky ? "#e27ea6" : accentStar} />

      {/* esquinas */}
      {[[26, 26], [214, 26], [26, 334], [214, 334]].map(([x, y], i) => (
        <path key={i} transform={`translate(${x} ${y})`} d="M0 -8L2 -2 8 0 2 2 0 8-2 2-8 0-2-2z" fill="none" stroke={outerStroke} strokeWidth="1.25" />
      ))}
    </svg>
  );
}

