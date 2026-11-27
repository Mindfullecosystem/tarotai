import { useEffect, useState } from "react";
import { Gamepad2, Mic, Moon, Sun } from "lucide-react";
import MoonPhase, { moonPhase } from "./MoonPhase";
import { acquireScrollLock } from "../lib/scrollLock";
import { useCustomDeck } from "../context/CustomDeckContext";
import { useTheme } from "../context/ThemeContext";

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
  const { isSky, toggleTheme, comfortText, toggleComfortText } = useTheme();

  useEffect(() => {
    const releaseScroll = open ? acquireScrollLock() : null;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      releaseScroll?.();
    };
  }, [open]);

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-gold-700/25 bg-[var(--surface-glass-header)] backdrop-blur-xl transition-colors duration-300">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:h-16 sm:gap-8 sm:px-6 lg:px-8">
        {/* Zona 1: Marca limpia en una sola línea */}
        <a
          href="#inicio"
          onClick={() => setOpen(false)}
          className="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap font-display text-base font-bold tracking-[0.26em] text-ivory transition-colors hover:text-gold-300 sm:text-lg"
        >
          ARCANA
        </a>

        {/* Zona 2: 5 enlaces de navegación limpios en una sola línea */}
        <nav
          className="hidden items-center gap-6 lg:gap-7 md:flex"
          aria-label="Secciones principales"
        >
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="group relative inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap py-2 font-display text-xs font-semibold uppercase tracking-[0.14em] text-plum-300 transition-colors hover:text-gold-300"
            >
              {l.label}
              <span className="absolute bottom-1.5 left-1/2 h-px w-0 -translate-x-1/2 bg-gold-400 transition-all duration-200 group-hover:w-full" />
            </a>
          ))}
        </nav>

        {/* Zona 3: 1 acción principal en escritorio / botón de menú en móvil */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-pressed={isSky}
            aria-label={
              isSky
                ? "Cambiar a Modo Noche"
                : "Cambiar a Modo Cielo (Azul celeste)"
            }
            title={
              isSky
                ? "Cambiar a Modo Noche"
                : "Cambiar a Modo Cielo (Azul celeste)"
            }
            className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-gold-600/40 bg-night-900/80 px-2.5 font-display text-xs font-semibold text-gold-300 transition-colors hover:border-gold-400 hover:bg-gold-500/15 hover:text-gold-200 sm:px-3"
          >
            {isSky ? (
              <>
                <Moon className="h-4 w-4 text-plum-300" aria-hidden="true" />
                <span className="hidden sm:inline">Modo Noche</span>
              </>
            ) : (
              <>
                <Sun className="h-4 w-4 text-gold-400" aria-hidden="true" />
                <span className="hidden sm:inline">Modo Cielo</span>
              </>
            )}
          </button>

          <a
            href="#tirada"
            className="hidden min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-gold-500 px-4 py-2 font-display text-xs font-bold tracking-[0.14em] text-night-950 transition-colors hover:bg-gold-400 md:inline-flex"
          >
            Hacer mi tirada
          </a>

          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-gold-600/50 text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950 md:hidden"
            aria-label={open ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={open}
            aria-controls="mobile-nav-drawer"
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

      {/* Menú desplegable móvil (solo se monta cuando está abierto para evitar foco oculto en teclado) */}
      {open && (
        <div id="mobile-nav-drawer" className="md:hidden">
          <nav
            className="max-h-[80vh] overflow-y-auto border-t border-gold-700/25 bg-night-900/98 px-4 pb-6 pt-3"
            aria-label="Menú móvil"
          >
            <div className="mb-3 space-y-2">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    openGame();
                  }}
                  className="flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gold-500 px-3 py-2.5 font-display text-xs font-bold tracking-[0.12em] text-night-950"
                >
                  <Gamepad2 className="h-4 w-4" aria-hidden="true" />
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
                  <Mic className="h-4 w-4 text-gold-400" aria-hidden="true" />
                  Oráculo de Voz
                </button>
              </div>
              <p className="text-center text-xs italic text-plum-300">
                Santuario 3D: mesa interactiva tridimensional para sacar y
                contemplar tus cartas.
              </p>
            </div>

            <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={toggleTheme}
                aria-pressed={isSky}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-gold-600/40 bg-night-950/80 px-4 py-2.5 font-display text-xs font-semibold tracking-wider text-gold-300 transition-colors hover:border-gold-400 hover:bg-gold-500/15 hover:text-gold-200"
              >
                {isSky ? (
                  <>
                    <Moon className="h-4 w-4 text-plum-300" aria-hidden="true" />
                    <span>Modo Noche (Oscuro)</span>
                  </>
                ) : (
                  <>
                    <Sun className="h-4 w-4 text-gold-400" aria-hidden="true" />
                    <span>Modo Cielo (Claro)</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={toggleComfortText}
                aria-pressed={comfortText}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-gold-600/40 bg-night-950/80 px-4 py-2.5 font-display text-xs font-semibold tracking-wider text-parch transition-colors hover:border-gold-400 hover:text-gold-300"
              >
                <span aria-hidden="true" className="font-bold text-gold-300">
                  Aa
                </span>
                <span>
                  {comfortText
                    ? "Texto amplio: Activado"
                    : "Activar texto amplio"}
                </span>
              </button>
            </div>

            <div className="divide-y divide-gold-700/20 rounded-xl border border-gold-700/30 bg-night-950/60">
              {LINKS.map((l) => (
                <a
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="group flex min-h-[48px] items-center justify-between px-4 py-3 font-display text-xs font-semibold tracking-[0.16em] text-ivory transition-colors hover:bg-night-800 hover:text-gold-300"
                >
                  {l.label}
                  <span
                    aria-hidden="true"
                    className="text-gold-500 transition-transform duration-200 group-hover:translate-x-1"
                  >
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
      )}
    </header>
  );
}
