import { useEffect, useState } from "react";
import { Gamepad2, Mic } from "lucide-react";
import MoonPhase, { moonPhase } from "./MoonPhase";
import { useCustomDeck } from "../context/CustomDeckContext";

const LINKS = [
  { href: "#ritual", label: "Ritual" },
  { href: "#tirada", label: "Tirada" },
  { href: "#mazo", label: "El Mazo" },
  { href: "#diario", label: "Mi Diario" },
  { href: "#reserva", label: "Sesiones" },
];

export default function Nav() {
  const { name } = moonPhase();
  const today = new Date().toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
  });
  const [open, setOpen] = useState(false);
  const { openGame, openVoiceOracle } = useCustomDeck();

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-gold-700/25 bg-night-950/90 backdrop-blur-lg">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-8 px-4 sm:h-16 sm:px-6 lg:px-8">
        {/* Zona 1: Marca limpia en una sola línea */}
        <a
          href="#inicio"
          onClick={() => setOpen(false)}
          className="shrink-0 whitespace-nowrap font-display text-base font-bold tracking-[0.26em] text-ivory transition-colors hover:text-gold-300 sm:text-lg"
        >
          ARCANA
        </a>

        {/* Zona 2: 5 enlaces de navegación limpios en una sola línea */}
        <nav
          className="hidden items-center gap-7 md:flex"
          aria-label="Secciones principales"
        >
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="group relative shrink-0 whitespace-nowrap py-2 font-display text-[11px] font-semibold uppercase tracking-[0.16em] text-plum-300 transition-colors hover:text-gold-300"
            >
              {l.label}
              <span className="absolute bottom-0.5 left-1/2 h-px w-0 -translate-x-1/2 bg-gold-400 transition-all duration-200 group-hover:w-full" />
            </a>
          ))}
        </nav>

        {/* Zona 3: 1 acción principal en escritorio / botón de menú en móvil */}
        <div className="flex shrink-0 items-center gap-2.5">
          <a
            href="#tirada"
            className="hidden min-h-[40px] shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-gold-500 px-4 py-2 font-display text-xs font-bold tracking-[0.14em] text-night-950 transition-colors hover:bg-gold-400 md:inline-flex"
          >
            Hacer mi tirada
          </a>

          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-gold-600/50 text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950 md:hidden"
            aria-label={open ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={open}
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              {open ? (
                <path d="M6 6l12 12M18 6L6 18" />
              ) : (
                <path d="M4 7h16M4 12h16M4 17h10" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Menú desplegable móvil */}
      <div
        className={`overflow-hidden transition-[max-height,opacity] duration-200 ease-out md:hidden ${
          open ? "max-h-[82vh] opacity-100" : "max-h-0 opacity-0"
        }`}
        aria-hidden={!open}
      >
        <nav
          className="max-h-[80vh] overflow-y-auto border-t border-gold-700/25 bg-night-900/98 px-4 pb-6 pt-3"
          aria-label="Menú móvil"
        >
          <div className="mb-3 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                openGame();
              }}
              className="flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gold-500 px-3 py-2.5 font-display text-xs font-bold tracking-[0.12em] text-night-950"
            >
              <Gamepad2 className="h-4 w-4" />
              Santuario 3D
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                openVoiceOracle({ title: "Consulta de voz con el Oráculo" });
              }}
              className="flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-gold-500/60 bg-night-800 px-3 py-2.5 font-display text-xs font-bold tracking-[0.12em] text-gold-200"
            >
              <Mic className="h-4 w-4 text-gold-400" />
              Oráculo de Voz
            </button>
          </div>

          <div className="divide-y divide-gold-700/20 rounded-xl border border-gold-700/30 bg-night-950/60">
            {LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="group flex min-h-[46px] items-center justify-between px-4 py-3 font-display text-xs font-semibold tracking-[0.16em] text-ivory transition-colors hover:bg-night-800 hover:text-gold-300"
              >
                {l.label}
                <span className="text-gold-500 transition-transform duration-200 group-hover:translate-x-1">
                  →
                </span>
              </a>
            ))}
          </div>

          <p className="mt-4 flex items-center justify-center gap-2 text-sm italic text-plum-300">
            <MoonPhase size={16} />
            <span>
              {name} · {today}
            </span>
          </p>
        </nav>
      </div>
    </header>
  );
}
