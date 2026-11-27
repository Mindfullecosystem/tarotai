import { BookOpen, CalendarHeart, Mic, Moon, Sparkles } from "lucide-react";
import { useCustomDeck } from "../context/CustomDeckContext";

export default function MobileBottomNav() {
  const { openVoiceOracle } = useCustomDeck();

  return (
    <nav
      aria-label="Navegación rápida móvil"
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-gold-700/35 bg-[var(--surface-glass-header)] backdrop-blur-xl md:hidden"
    >
      <div className="mx-auto grid h-14 max-w-lg grid-cols-5 items-center px-1">
        <a
          href="#ritual"
          className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg text-parch transition-colors hover:text-gold-300 active:scale-95"
        >
          <Moon className="h-4 w-4 text-gold-400" aria-hidden="true" />
          <span className="whitespace-nowrap font-display text-[10px] font-semibold tracking-[0.04em]">
            Ritual
          </span>
        </a>

        <a
          href="#diario"
          className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg text-parch transition-colors hover:text-gold-300 active:scale-95"
        >
          <BookOpen className="h-4 w-4 text-gold-400" aria-hidden="true" />
          <span className="whitespace-nowrap font-display text-[10px] font-semibold tracking-[0.04em]">
            Diario
          </span>
        </a>

        <a
          href="#tirada"
          className="mx-auto flex min-h-[44px] w-full max-w-[78px] flex-col items-center justify-center gap-0.5 rounded-xl bg-gold-500 text-night-950 shadow-[0_8px_20px_rgba(217,177,95,0.3)] transition-transform active:scale-95"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span className="whitespace-nowrap font-display text-[10px] font-bold tracking-[0.04em]">
            Tirada
          </span>
        </a>

        <button
          type="button"
          onClick={() =>
            openVoiceOracle({ title: "Consulta directa con el Oráculo" })
          }
          className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg text-parch transition-colors hover:text-gold-300 active:scale-95"
        >
          <Mic className="h-4 w-4 text-gold-300" aria-hidden="true" />
          <span className="whitespace-nowrap font-display text-[10px] font-semibold tracking-[0.04em]">
            Voz viva
          </span>
        </button>

        <a
          href="#reserva"
          className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg text-parch transition-colors hover:text-gold-300 active:scale-95"
        >
          <CalendarHeart className="h-4 w-4 text-gold-400" aria-hidden="true" />
          <span className="whitespace-nowrap font-display text-[10px] font-semibold tracking-[0.04em]">
            Sesiones
          </span>
        </a>
      </div>
    </nav>
  );
}
