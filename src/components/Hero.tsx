import { useMemo, useState } from "react";
import { BookOpen, Gamepad2, Mic, Sparkles } from "lucide-react";
import { useCustomDeck } from "../context/CustomDeckContext";
import CardFace from "./CardFace";
import MoonPhase, { moonPhase } from "./MoonPhase";

const HERO_SHOWCASE_IDS = [
  "major-0",
  "copas-C",
  "major-VIII",
  "oros-A",
  "major-XVIII",
];

const DESKTOP_TRANSFORMS = [
  "-rotate-12 translate-y-7 -translate-x-28",
  "-rotate-6 translate-y-2.5 -translate-x-14",
  "rotate-0 -translate-y-2 translate-x-0 z-20",
  "rotate-6 translate-y-2.5 translate-x-14",
  "rotate-12 translate-y-7 translate-x-28",
];

export default function Hero() {
  const {
    resolvedDeck,
    openGame,
    openVoiceOracle,
    focusCardInCodex,
    customizedCount,
  } = useCustomDeck();
  const [activeCardId, setActiveCardId] = useState<string>("major-VIII");

  const { name: lunarName } = moonPhase();
  const todayLabel = new Date().toLocaleDateString("es-ES", {
    day: "numeric",
    month: "long",
  });

  const showcaseCards = useMemo(
    () =>
      HERO_SHOWCASE_IDS.map(
        (id) => resolvedDeck.find((c) => c.id === id) ?? resolvedDeck[0]
      ),
    [resolvedDeck]
  );

  const activeCard = useMemo(
    () =>
      showcaseCards.find((c) => c.id === activeCardId) ?? showcaseCards[2],
    [activeCardId, showcaseCards]
  );

  return (
    <section
      id="inicio"
      className="relative flex min-h-[calc(100svh-3.5rem)] flex-col justify-center overflow-hidden pt-16 pb-12 sm:pt-24 lg:min-h-screen lg:pb-16"
    >
      {/* Atmósfera nocturna + geometría sagrada sutil */}
      <div className="pointer-events-none absolute inset-0 bg-night-950">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_75%_30%,rgba(217,179,108,0.15),transparent_65%),radial-gradient(ellipse_70%_55%_at_18%_82%,rgba(111,95,146,0.24),transparent_65%),linear-gradient(165deg,#171027_0%,#100a1c_55%,#0b0713_100%)]" />
        <svg
          viewBox="0 0 400 400"
          className="spin-slow absolute -right-24 top-12 h-80 w-80 text-gold-500/10 sm:right-6 sm:h-[460px] sm:w-[460px]"
          aria-hidden="true"
        >
          <circle
            cx="200"
            cy="200"
            r="182"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="4 6"
          />
          <circle
            cx="200"
            cy="200"
            r="142"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.9"
          />
          <polygon
            points="200,26 350,286 50,286"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.9"
          />
          <polygon
            points="200,374 350,114 50,114"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.9"
          />
        </svg>
        <div className="absolute inset-0 bg-gradient-to-t from-night-950 via-transparent to-night-950/60" />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12">
          {/* Columna editorial orientada a quien consulta */}
          <div className="min-w-0">
            <div className="mb-4 flex flex-wrap items-center gap-2 text-sm italic text-gold-300">
              <MoonPhase size={16} />
              <span>{lunarName}</span>
              <span aria-hidden="true" className="text-plum-400">
                ·
              </span>
              <span className="text-parch">{todayLabel}</span>
              <span aria-hidden="true" className="text-plum-400">
                ·
              </span>
              <span>Mazo de autor «Aguas y Raíces»</span>
            </div>

            <h1 className="max-w-2xl font-display text-[clamp(2.35rem,4.5vw,3.9rem)] font-bold leading-[1.06] text-ivory [text-wrap:balance]">
              Un oráculo vivo para escuchar lo que ya intuyes
            </h1>

            <p className="mt-5 max-w-xl text-lg italic leading-relaxed text-parch sm:text-xl">
              Realiza tu lectura con la colección ilustrada de{" "}
              <strong className="not-italic text-gold-300">
                Arcanos Mayores
              </strong>
              , <strong className="not-italic text-gold-300">Aguas</strong> y{" "}
              <strong className="not-italic text-gold-300">Raíces</strong>,
              conversa a viva voz con el Oráculo o camina por el Santuario 3D
              para elegir tus cartas.
            </p>

            {/* Un único CTA primario dominante + puertas sensoriales secundarias */}
            <div className="mt-7 grid grid-cols-1 gap-3 sm:flex sm:flex-wrap sm:items-center">
              <a
                href="#tirada"
                className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2.5 whitespace-nowrap rounded-xl bg-gold-500 px-6 py-3 font-display text-xs font-bold tracking-[0.16em] text-night-950 shadow-[0_12px_32px_rgba(217,179,108,0.26)] transition-transform duration-200 hover:bg-gold-400 active:scale-95"
              >
                <Sparkles className="h-4 w-4" />
                Hacer mi tirada ahora
              </a>

              <button
                type="button"
                onClick={() =>
                  openVoiceOracle({
                    title: "Diálogo en vivo con el Oráculo",
                    singleCard: activeCard,
                  })
                }
                className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-gold-500/55 bg-night-900/85 px-5 py-3 font-display text-xs font-semibold tracking-[0.14em] text-gold-200 transition-colors hover:border-gold-300 hover:text-ivory active:scale-95"
              >
                <Mic className="h-4 w-4 text-gold-400" />
                Hablar con el Oráculo
              </button>

              <button
                type="button"
                onClick={openGame}
                className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-gold-700/55 bg-night-900/65 px-5 py-3 font-display text-xs font-semibold tracking-[0.14em] text-parch transition-colors hover:border-gold-400 hover:text-gold-200 active:scale-95"
              >
                <Gamepad2 className="h-4 w-4 text-gold-400" />
                Entrar al Santuario 3D
              </button>
            </div>

            {/* Metadatos limpios sin cápsulas ni jerga técnica */}
            <div className="mt-7 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-gold-700/25 pt-4 text-sm italic text-plum-300">
              <span>{customizedCount} láminas ilustradas de autor</span>
              <span aria-hidden="true">·</span>
              <span>5 tipos de tirada</span>
              <span aria-hidden="true">·</span>
              <a
                href="#diario"
                className="text-gold-300 underline decoration-gold-600/50 underline-offset-4 transition-colors hover:text-gold-200"
              >
                Diario Lunar personal
              </a>
              <span aria-hidden="true">·</span>
              <a
                href="#reserva"
                className="text-parch underline decoration-gold-700/50 underline-offset-4 transition-colors hover:text-gold-300"
              >
                Sesiones privadas con Elena
              </a>
            </div>
          </div>

          {/* Escaparate interactivo del mazo de autor */}
          <div className="flex min-w-0 w-full flex-col items-center">
            {/* Abanico interactivo en escritorio */}
            <div className="relative hidden h-[390px] w-full items-center justify-center select-none lg:flex">
              {showcaseCards.map((card, idx) => {
                const isSelected = card.id === activeCard.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setActiveCardId(card.id)}
                    className={`group absolute w-[168px] cursor-pointer transition-all duration-300 ease-out ${
                      DESKTOP_TRANSFORMS[idx]
                    } ${
                      isSelected
                        ? "z-30 !-translate-y-7 scale-105"
                        : "hover:z-30 hover:-translate-y-6 hover:scale-105"
                    }`}
                    aria-label={`Contemplar carta ${card.name}`}
                  >
                    <CardFace
                      card={card}
                      priority={isSelected}
                      className={`aspect-[2/3] w-full rounded-xl transition-shadow duration-300 ${
                        isSelected
                          ? "shadow-[0_24px_50px_rgba(217,179,108,0.36)] ring-2 ring-gold-400"
                          : "shadow-[0_18px_34px_rgba(0,0,0,0.65)]"
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Carrusel táctil horizontal en móvil y tablet */}
            <div className="w-full lg:hidden">
              <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-3 pt-1">
                {showcaseCards.map((card) => {
                  const isSelected = card.id === activeCard.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => setActiveCardId(card.id)}
                      className={`w-[136px] shrink-0 snap-center text-left transition-transform duration-200 sm:w-[156px] ${
                        isSelected ? "scale-[1.02]" : "opacity-85"
                      }`}
                    >
                      <CardFace
                        card={card}
                        priority={isSelected}
                        className={`aspect-[2/3] w-full rounded-xl ${
                          isSelected
                            ? "shadow-[0_14px_30px_rgba(217,179,108,0.32)] ring-2 ring-gold-400"
                            : "shadow-[0_10px_22px_rgba(0,0,0,0.55)]"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Ficha contemplativa de la lámina activa (pensada para el consultante) */}
            <div className="mt-2 w-full max-w-md rounded-xl border border-gold-700/40 bg-night-900/85 p-4 backdrop-blur-md">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-xs italic text-gold-400">
                    Arcano en contemplación · {activeCard.upright.slice(0, 2).join(" · ")}
                  </p>
                  <p className="truncate font-display text-lg font-bold text-ivory">
                    {activeCard.name}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      focusCardInCodex(activeCard.id);
                      document
                        .getElementById("mazo")
                        ?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-gold-600/50 px-3 py-1.5 font-display text-xs font-semibold tracking-wider text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Simbolismo
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openVoiceOracle({
                        title: `Voz sobre ${activeCard.name}`,
                        singleCard: activeCard,
                      })
                    }
                    className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-gold-500/20 px-3 py-1.5 font-display text-xs font-bold tracking-wider text-gold-200 transition-colors hover:bg-gold-500 hover:text-night-950"
                  >
                    <Mic className="h-3.5 w-3.5" />
                    Escuchar
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
