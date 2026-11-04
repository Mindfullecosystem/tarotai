import { BookOpen, Gamepad2, Mic, Moon, Sparkles } from "lucide-react";
import { useCustomDeck } from "../context/CustomDeckContext";

export default function MobileBottomNav() {
  const { openGame, openVoiceOracle } = useCustomDeck();

  return (
    <nav
      aria-label="Navegación rápida móvil"
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-gold-700/35 bg-night-950/94 backdrop-blur-xl md:hidden"
    >
      <div className="mx-auto grid h-14 max-w-lg grid-cols-5 items-center px-1.5">
        <a
          href="#ritual"
          className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg text-plum-300 transition-colors hover:text-gold-300 active:scale-95"
        >
          <Moon className="h-4 w-4 text-gold-400" />
          <span className="whitespace-nowrap font-display text-[9px] font-semibold tracking-[0.1em]">
            Ritual
          </span>
        </a>

        <a
          href="#tirada"
          className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg text-plum-300 transition-colors hover:text-gold-300 active:scale-95"
        >
          <Sparkles className="h-4 w-4 text-gold-400" />
          <span className="whitespace-nowrap font-display text-[9px] font-semibold tracking-[0.1em]">
            Tirada
          </span>
        </a>

        <button
          type="button"
          onClick={openGame}
          className="mx-auto flex min-h-[44px] w-full max-w-[78px] flex-col items-center justify-center gap-0.5 rounded-xl bg-gold-500 text-night-950 transition-transform active:scale-95"
        >
          <Gamepad2 className="h-4 w-4" />
          <span className="whitespace-nowrap font-display text-[9px] font-bold tracking-[0.08em]">
            Juego 3D
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            openVoiceOracle({ title: "Consulta directa con el Oráculo" })
          }
          className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg text-plum-300 transition-colors hover:text-gold-300 active:scale-95"
        >
          <Mic className="h-4 w-4 text-gold-300" />
          <span className="whitespace-nowrap font-display text-[9px] font-semibold tracking-[0.1em]">
            Voz viva
          </span>
        </button>

        <a
          href="#diario"
          className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg text-plum-300 transition-colors hover:text-gold-300 active:scale-95"
        >
          <BookOpen className="h-4 w-4 text-gold-400" />
          <span className="whitespace-nowrap font-display text-[9px] font-semibold tracking-[0.1em]">
            Diario
          </span>
        </a>
      </div>
    </nav>
  );
}
