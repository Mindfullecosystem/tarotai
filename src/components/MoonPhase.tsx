/* Fase lunar real calculada a partir del ciclo sinódico */

import {
  computeLunarPhaseInfo,
  formatLocalDateIso,
  parseLocalIsoDate,
} from "../lib/dailyHorizon";
import { useTheme } from "../context/ThemeContext";

export function moonPhase(date?: Date | string): {
  fraction: number;
  name: string;
  illuminationPct: number;
} {
  const target =
    typeof date === "string"
      ? parseLocalIsoDate(date)
      : parseLocalIsoDate(formatLocalDateIso(date instanceof Date ? date : new Date()));
  return computeLunarPhaseInfo(target);
}

export default function MoonPhase({
  size = 22,
  dateIso,
}: {
  size?: number;
  dateIso?: string;
}) {
  const { isSky } = useTheme();
  const { fraction, name } = moonPhase(dateIso);
  const waxing = fraction <= 0.5;
  const illum = (1 - Math.cos(2 * Math.PI * fraction)) / 2;
  const rx = Math.max(0.01, Math.abs(Math.cos(2 * Math.PI * fraction)) * 8.4);
  const bulgeRight = (waxing && illum < 0.5) || (!waxing && illum > 0.5);

  const half = `M10 1.6 A8.4 8.4 0 0 ${waxing ? 1 : 0} 10 18.4`;
  const terminator = `A${rx.toFixed(2)} 8.4 0 0 ${bulgeRight ? 0 : 1} 10 1.6`;
  const d = `${half} ${terminator} Z`;

  return (
    <svg viewBox="0 0 20 20" width={size} height={size} role="img" aria-label={`Fase lunar de hoy: ${name}`} className="shrink-0">
      <circle
        cx="10"
        cy="10"
        r="8.4"
        fill={isSky ? "#4d6fa3" : "#22163b"}
        stroke={isSky ? "#b8821c" : "#a88446"}
        strokeWidth="1"
      />
      {illum > 0.02 && (
        <path
          d={d}
          fill={isSky ? "#fff5d6" : "#f5dc9f"}
          opacity="0.96"
        />
      )}
      <title>{name}</title>
    </svg>
  );
}

