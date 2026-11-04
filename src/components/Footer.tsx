import MoonPhase, { moonPhase } from "./MoonPhase";
import { useCustomDeck } from "../context/CustomDeckContext";

export default function Footer() {
  const { name } = moonPhase();
  const { openGame, openVoiceOracle, openStudio } = useCustomDeck();

  return (
    <footer className="relative border-t border-gold-700/25 bg-night-950/92 pb-20 lg:pb-0">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.25fr_1fr_1fr] lg:px-8 lg:py-14">
        <div>
          <p className="font-display text-lg font-bold tracking-[0.26em] text-ivory">
            ARCANA
          </p>
          <p className="mt-4 max-w-sm text-lg italic leading-relaxed text-plum-300">
            Santuario de Tarot evolutivo ilustrado con la baraja de autor{" "}
            <em className="text-parch">«Aguas y Raíces»</em>, diálogo en vivo
            por voz, diario lunar privado y sesiones personales con Elena
            Morales.
          </p>
          <p className="mt-5 flex items-center gap-3 rounded-xl border border-gold-700/35 bg-night-900/65 px-4 py-3 text-[15px] italic text-parch">
            <MoonPhase size={24} />
            <span>
              Esta noche nos acompaña la{" "}
              <strong className="not-italic text-gold-300">
                {name.toLowerCase()}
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
              ["#reserva", "Sesiones con Elena Morales"],
            ].map(([href, label]) => (
              <li key={href}>
                <a
                  href={href}
                  className="group inline-flex min-h-[38px] items-center gap-2 text-lg italic text-plum-300 transition-colors hover:text-gold-300"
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
            Espacios interactivos
          </p>
          <div className="mt-4 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={openGame}
              className="flex min-h-[44px] items-center justify-between rounded-xl border border-gold-500/50 bg-night-800/75 px-4 py-2.5 text-left font-display text-[11px] font-bold uppercase tracking-[0.16em] text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
            >
              <span className="whitespace-nowrap">Entrar al Santuario 3D</span>
              <span aria-hidden="true">→</span>
            </button>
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
              onClick={openStudio}
              className="flex min-h-[44px] items-center justify-between rounded-xl border border-gold-700/35 bg-night-900/50 px-4 py-2.5 text-left font-display text-[11px] font-semibold uppercase tracking-[0.16em] text-plum-300 transition-colors hover:border-gold-500/60 hover:text-gold-300"
            >
              <span className="whitespace-nowrap">Modo Creador · Taller de Láminas</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>

          <p className="mt-5 text-sm italic text-plum-300">
            Reserva segura con SumUp · Visa · Mastercard · Apple Pay · Google Pay
          </p>
        </div>
      </div>

      <div className="border-t border-gold-700/20 py-5">
        <p className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 font-display text-[10px] uppercase tracking-[0.22em] text-plum-400 sm:px-6 lg:px-8">
          <span>© {new Date().getFullYear()} Arcana · Aguas, Raíces y Estrellas</span>
          <span>78 arcanos · Voz en directo · Santuario 3D</span>
        </p>
      </div>
    </footer>
  );
}
