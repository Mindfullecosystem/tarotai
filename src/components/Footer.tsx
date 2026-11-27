import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Mail, ShieldCheck, Wand2 } from "lucide-react";
import MoonPhase, { moonPhase } from "./MoonPhase";
import { getLunarPhaseWithArticle } from "../lib/dailyHorizon";
import {
  resolveInitialCreatorMode,
  setCreatorModeEnabled,
} from "../lib/creatorMode";
import { acquireScrollLock } from "../lib/scrollLock";
import { useCustomDeck } from "../context/CustomDeckContext";
import { useTheme } from "../context/ThemeContext";

export default function Footer() {
  const { name } = moonPhase();
  const { openGame, openVoiceOracle, openStudio } = useCustomDeck();
  const { isSky, comfortText, toggleComfortText } = useTheme();
  const [legalOpen, setLegalOpen] = useState(false);
  const [creatorEnabled, setCreatorEnabled] = useState<boolean>(
    resolveInitialCreatorMode
  );

  useEffect(() => {
    if (!legalOpen) return;
    const releaseScroll = acquireScrollLock();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setLegalOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      releaseScroll();
    };
  }, [legalOpen]);

  const handleToggleCreatorFromLegal = () => {
    const next = !creatorEnabled;
    setCreatorEnabled(next);
    setCreatorModeEnabled(next);
    if (next) {
      setLegalOpen(false);
      openStudio();
    }
  };

  return (
    <footer className="relative border-t border-gold-700/25 bg-night-950/92 pb-28 sm:pb-24 md:pb-0">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.25fr_1fr_1fr] lg:px-8 lg:py-14">
        <div>
          <p className="font-display text-lg font-bold tracking-[0.26em] text-ivory">
            ARCANA
          </p>
          <p className="mt-4 max-w-sm text-lg italic leading-relaxed text-plum-300">
            Santuario de Tarot evolutivo ilustrado con la baraja de autor{" "}
            <em className="text-parch">«Agua, Fuego, Tierra y Viento»</em>,
            diálogo en vivo por voz, diario lunar privado y sesiones personales
            con Elena Morales.
          </p>
          <p className="mt-5 flex items-center gap-3 rounded-xl border border-gold-700/35 bg-night-900/65 px-4 py-3 text-[15px] italic text-parch">
            <MoonPhase size={24} />
            <span>
              {isSky ? "Bajo este cielo nos acompaña " : "Esta noche nos acompaña "}
              <strong className="not-italic text-gold-300">
                {getLunarPhaseWithArticle(name)}
              </strong>{" "}
              — buen momento para abrir una pregunta sincera.
            </span>
          </p>
        </div>

        <nav aria-label="Mapa del sitio">
          <p className="font-display text-[11px] font-semibold uppercase tracking-[0.28em] text-gold-400">
            El recorrido
          </p>
          <ul className="mt-4 space-y-2">
            {[
              ["#ritual", "El Ritual de Hoy"],
              ["#tirada", "Mesa de Tirada (5 esquemas)"],
              ["#mazo", "Códice de los 78 Arcanos"],
              ["#diario", "Mi Diario Lunar"],
              ["#reserva", "Sesiones y Mazo Físico"],
            ].map(([href, label]) => (
              <li key={href}>
                <a
                  href={href}
                  className="group inline-flex min-h-[44px] items-center gap-2 text-lg italic text-plum-300 transition-colors hover:text-gold-300"
                >
                  <span className="h-px w-4 bg-gold-700 transition-all duration-200 group-hover:w-7 group-hover:bg-gold-400" />
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <p className="font-display text-[11px] font-semibold uppercase tracking-[0.28em] text-gold-400">
            Espacios y atención directa
          </p>
          <div className="mt-4 flex flex-col gap-2.5">
            <a
              href="#reserva"
              className="flex min-h-[44px] items-center justify-between rounded-xl border border-gold-500/50 bg-night-800/75 px-4 py-2.5 text-left font-display text-[11px] font-bold uppercase tracking-[0.16em] text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
            >
              <span className="whitespace-nowrap">Reservar sesión con Elena</span>
              <span aria-hidden="true">→</span>
            </a>
            <button
              type="button"
              onClick={() =>
                openVoiceOracle({ title: "Conversación nocturna con el Oráculo" })
              }
              className="flex min-h-[44px] items-center justify-between rounded-xl border border-gold-700/50 bg-night-800/55 px-4 py-2.5 text-left font-display text-[11px] font-semibold uppercase tracking-[0.16em] text-parch transition-colors hover:border-gold-400 hover:text-gold-300"
            >
              <span className="whitespace-nowrap">Hablar con el Oráculo por Voz</span>
              <span aria-hidden="true">→</span>
            </button>
            <button
              type="button"
              onClick={openGame}
              className="flex min-h-[44px] items-center justify-between rounded-xl border border-gold-700/35 bg-night-900/50 px-4 py-2.5 text-left font-display text-[11px] font-semibold uppercase tracking-[0.16em] text-plum-300 transition-colors hover:border-gold-500/60 hover:text-gold-300"
            >
              <span className="whitespace-nowrap">Entrar al Santuario 3D</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>

          <p className="mt-5 flex flex-wrap items-center gap-2 text-sm italic text-plum-300">
            <Mail className="h-3.5 w-3.5 text-gold-400" aria-hidden="true" />
            <span>Contacto directo:</span>
            <a
              href="mailto:hola@arcana-tarot.es"
              className="text-gold-300 underline decoration-gold-600/40 underline-offset-4 hover:text-gold-200"
            >
              hola@arcana-tarot.es
            </a>
          </p>
        </div>
      </div>

      <div className="border-t border-gold-700/20 py-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 font-display text-xs uppercase tracking-[0.16em] text-plum-400 sm:px-6 lg:px-8">
          <span>© {new Date().getFullYear()} Arcana · Agua, Fuego, Tierra y Viento</span>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setLegalOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 text-parch underline decoration-gold-600/40 underline-offset-4 transition-colors hover:text-gold-300"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-gold-400" aria-hidden="true" />
              <span>Privacidad, Envíos y Aviso Legal</span>
            </button>
            <button
              type="button"
              onClick={toggleComfortText}
              aria-pressed={comfortText}
              className="inline-flex min-h-[44px] items-center gap-1.5 text-gold-300 underline decoration-gold-600/40 underline-offset-4 transition-colors hover:text-gold-200"
            >
              <span aria-hidden="true">Aa</span>
              <span>{comfortText ? "Texto amplio activo" : "Lectura amplia"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Modal claro de Privacidad, Envíos, Devoluciones y Aviso Legal */}
      {legalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[99] flex items-end justify-center p-0 sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Privacidad, Envíos y Aviso Legal"
          >
            <button
              type="button"
              className="backdrop-in absolute inset-0 bg-night-950/90 backdrop-blur-sm"
              onClick={() => setLegalOpen(false)}
              aria-label="Cerrar"
            />
            <div className="modal-in relative max-h-[90dvh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-t-2xl border border-gold-600/50 bg-night-900 p-6 shadow-2xl sm:rounded-2xl sm:p-7">
              <button
                type="button"
                autoFocus
                onClick={() => setLegalOpen(false)}
                className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-xl border border-gold-600/50 bg-night-950/85 text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
                aria-label="Cerrar aviso legal"
              >
                ✕
              </button>

              <p className="font-display text-xs font-semibold uppercase tracking-[0.2em] text-gold-400">
                Información transparente
              </p>
              <h3 className="mt-1.5 pr-10 font-display text-2xl font-bold text-ivory">
                Privacidad, Envíos y Aviso Legal
              </h3>

              <div className="mt-5 space-y-4 text-base leading-relaxed text-parch">
                <div>
                  <h4 className="font-display text-xs font-bold uppercase tracking-[0.14em] text-gold-300">
                    1. Privacidad y guardado de tus lecturas
                  </h4>
                  <p className="mt-1 italic">
                    Tus cartas del día, tiradas y apuntes del Diario Lunar se
                    guardan localmente en tu propio navegador. Si decides conectar
                    Google Drive o Google Sheets, solo sincronizamos las
                    entradas que tú marques. El correo que dejas en reservas o en
                    el Pase Digital se emplea únicamente para remitir tu lectura,
                    recordar tu acceso o enviarte el número de seguimiento postal.
                  </p>
                </div>

                <div>
                  <h4 className="font-display text-xs font-bold uppercase tracking-[0.14em] text-gold-300">
                    2. Envíos físicos y reposición sin coste
                  </h4>
                  <p className="mt-1 italic">
                    Preparamos cada mazo en 24–48 horas laborables. Envío
                    certificado incluido: 3–5 días laborables en España
                    peninsular y 7–12 días laborables en envíos internacionales.
                    Si el paquete sufre cualquier daño durante el transporte, lo
                    reponemos gratis en 48 horas.
                  </p>
                </div>

                <div>
                  <h4 className="font-display text-xs font-bold uppercase tracking-[0.14em] text-gold-300">
                    3. Sesiones, cambios y carácter orientativo
                  </h4>
                  <p className="mt-1 italic">
                    Las sesiones 1 a 1 pueden reprogramarse sin coste con al menos
                    12 horas de antelación. El Tarot y el Oráculo de Arcana
                    tienen un enfoque simbólico, creativo y de reflexión
                    personal; no sustituyen asesoramiento médico, psicológico ni
                    jurídico profesional.
                  </p>
                </div>

                <div className="rounded-xl border border-gold-700/35 bg-night-950/70 p-4 text-sm">
                  <p className="font-display text-xs font-bold uppercase tracking-[0.14em] text-gold-300">
                    Atención directa al cliente
                  </p>
                  <p className="mt-1 italic text-parch">
                    Responsable: Elena Morales · Correo:{" "}
                    <a
                      href="mailto:hola@arcana-tarot.es"
                      className="not-italic text-gold-300 underline underline-offset-4"
                    >
                      hola@arcana-tarot.es
                    </a>
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gold-700/25 pt-4 text-xs">
                  <button
                    type="button"
                    onClick={handleToggleCreatorFromLegal}
                    className="inline-flex min-h-[38px] items-center gap-1.5 text-plum-300 underline decoration-gold-700/40 underline-offset-4 hover:text-gold-300"
                  >
                    <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {creatorEnabled
                        ? "Desactivar Modo Creador (Taller)"
                        : "Acceso de autora: activar Taller de Láminas"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLegalOpen(false)}
                    className="min-h-[40px] rounded-xl border border-gold-500/60 px-4 py-1.5 font-display text-xs font-semibold uppercase tracking-wider text-gold-300 hover:bg-gold-500 hover:text-night-950"
                  >
                    Entendido
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </footer>
  );
}
