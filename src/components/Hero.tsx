import { useMemo, useState } from "react";
import { BookOpen, Mic, Sparkles } from "lucide-react";
import { useCustomDeck } from "../context/CustomDeckContext";
import { useTheme } from "../context/ThemeContext";
import { useStardust } from "../context/StardustContext";
import CardFace from "./CardFace";
import MoonPhase, { moonPhase } from "./MoonPhase";

const HERO_SHOWCASE_IDS = [
  "espadas-K",
  "copas-X",
  "major-XIV",
  "bastos-C",
  "oros-A",
];

const DESKTOP_TRANSFORMS = [
  "-rotate-12 translate-y-8 -translate-x-[12rem] xl:-translate-x-[13.5rem]",
  "-rotate-6 translate-y-3 -translate-x-[6rem] xl:-translate-x-[6.75rem]",
  "rotate-0 -translate-y-2 translate-x-0 z-20",
  "rotate-6 translate-y-3 translate-x-[6rem] xl:translate-x-[6.75rem]",
  "rotate-12 translate-y-8 translate-x-[12rem] xl:translate-x-[13.5rem]",
];

export default function Hero() {
  const {
    resolvedDeck,
    openVoiceOracle,
    focusCardInCodex,
    customizedCount,
  } = useCustomDeck();
  const { isSky } = useTheme();
  const { burstFromClick } = useStardust();
  const [activeCardId, setActiveCardId] = useState<string>("major-XIV");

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
      {/* Atmósfera dual: Catedral Cósmica (Oscuro) · Cielo Nacarado con Nubes Pastel (Cielo) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden bg-night-950">
        {isSky ? (
          <>
            {/* Lavado de cielo cerúleo, lavanda y rubor rosa pastel */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_78%_56%_at_76%_34%,rgba(255,232,190,0.68),transparent_65%),radial-gradient(ellipse_70%_50%_at_18%_22%,rgba(255,216,236,0.52),transparent_60%),radial-gradient(ellipse_85%_60%_at_50%_75%,rgba(188,220,255,0.58),transparent_68%)]" />
            {/* Halo solar cálido detrás del abanico de cartas */}
            <div className="absolute right-[8%] top-[16%] h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(255,244,210,0.85)_0%,rgba(255,222,238,0.4)_48%,transparent_72%)] blur-2xl" />
            {/* Astrolabio solar fino en oro miel */}
            <svg
              viewBox="0 0 400 400"
              className="spin-slow absolute -right-24 top-12 h-80 w-80 text-gold-600/20 sm:right-6 sm:h-[460px] sm:w-[460px]"
              aria-hidden="true"
            >
              <circle cx="200" cy="200" r="184" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="3 7" />
              <circle cx="200" cy="200" r="144" fill="none" stroke="currentColor" strokeWidth="0.9" />
              <circle cx="200" cy="200" r="98" fill="none" stroke="currentColor" strokeWidth="0.8" strokeDasharray="2 5" />
              <polygon points="200,26 350,286 50,286" fill="none" stroke="currentColor" strokeWidth="0.9" />
              <polygon points="200,374 350,114 50,114" fill="none" stroke="currentColor" strokeWidth="0.9" />
            </svg>
            {/* Nubecitas altas suaves en modo cielo */}
            <svg
              viewBox="0 0 260 110"
              className="cloud-drift pointer-events-none absolute left-[6%] top-[13%] hidden h-20 w-48 opacity-75 sm:block"
              style={{ animationDuration: "24s" }}
              aria-hidden="true"
            >
              <path
                d="M28 84 H222 C240 84 250 72 246 58 C242 46 229 42 216 46 C210 24 188 12 166 20 C156 8 134 6 120 18 C102 10 80 20 74 40 C58 36 42 44 36 56 C22 58 14 72 28 84 Z"
                fill="rgba(255, 255, 255, 0.72)"
              />
            </svg>
            <svg
              viewBox="0 0 220 96"
              className="cloud-drift pointer-events-none absolute right-[26%] top-[10%] hidden h-16 w-40 opacity-65 lg:block"
              style={{ animationDuration: "29s", animationDelay: "-6s" }}
              aria-hidden="true"
            >
              <path
                d="M24 74 H186 C202 74 210 64 206 52 C202 42 190 38 179 42 C173 24 154 14 136 22 C126 12 108 12 96 22 C80 16 62 24 58 40 C44 38 30 44 26 54 C14 56 10 66 24 74 Z"
                fill="rgba(255, 243, 249, 0.74)"
              />
            </svg>
            {/* Nubecitas festoneadas y destellos cuquis flotando en el horizonte */}
            <svg
              viewBox="0 0 1440 240"
              preserveAspectRatio="none"
              className="cloud-drift absolute -bottom-2 inset-x-0 h-32 w-full opacity-90 sm:h-44"
              aria-hidden="true"
            >
              <path
                d="M-40 240 V155 Q70 95 190 140 Q290 78 420 132 Q560 88 690 142 Q820 80 960 138 Q1110 72 1250 130 Q1360 92 1480 145 V240 Z"
                fill="rgba(255, 240, 248, 0.62)"
              />
              <path
                d="M-20 240 V176 Q110 120 240 166 Q380 108 520 162 Q660 116 800 168 Q950 112 1090 164 Q1240 114 1460 170 V240 Z"
                fill="rgba(255, 255, 255, 0.82)"
              />
            </svg>
            <svg viewBox="0 0 24 24" className="twinkle absolute left-[3%] top-[17%] h-5 w-5 text-gold-500/80" aria-hidden="true">
              <path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z" fill="currentColor" />
            </svg>
            <svg viewBox="0 0 24 24" className="twinkle absolute right-[12%] top-[20%] h-4 w-4 text-rose-400/75" style={{ animationDelay: "1.1s" }} aria-hidden="true">
              <path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z" fill="currentColor" />
            </svg>
            <svg viewBox="0 0 24 24" className="twinkle absolute left-[46%] top-[16%] h-3.5 w-3.5 text-gold-400/85" style={{ animationDelay: "0.6s" }} aria-hidden="true">
              <path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z" fill="currentColor" />
            </svg>
            <svg viewBox="0 0 24 24" className="twinkle absolute right-[5%] bottom-[26%] h-4 w-4 text-plum-300/75" style={{ animationDelay: "1.8s" }} aria-hidden="true">
              <path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z" fill="currentColor" />
            </svg>
          </>
        ) : (
          <>
            {/* Nebulosas profundas de amatista imperial, índigo astral y polvo de oro */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_78%_58%_at_74%_36%,rgba(217,177,95,0.24),transparent_62%),radial-gradient(ellipse_68%_56%_at_76%_44%,rgba(128,78,218,0.32),transparent_65%),radial-gradient(ellipse_66%_52%_at_16%_80%,rgba(52,88,184,0.28),transparent_65%),linear-gradient(168deg,var(--color-night-800)_0%,var(--color-night-900)_52%,var(--color-night-950)_100%)]" />
            {/* Resplandor volumétrico detrás del abanico de arcanos */}
            <div className="pointer-events-none absolute right-[10%] top-[18%] hidden h-[390px] w-[390px] rounded-full bg-[radial-gradient(circle,rgba(243,215,153,0.24)_0%,rgba(128,78,218,0.2)_48%,transparent_74%)] blur-2xl lg:block" />
            {/* Doble astrolabio sagrado contrarrotante */}
            <svg
              viewBox="0 0 400 400"
              className="spin-slow absolute -right-24 top-10 h-80 w-80 text-gold-400/28 sm:right-6 sm:h-[470px] sm:w-[470px]"
              aria-hidden="true"
            >
              <circle cx="200" cy="200" r="186" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="4 6" />
              <circle cx="200" cy="200" r="168" fill="none" stroke="currentColor" strokeWidth="0.6" strokeDasharray="1 8" />
              <circle cx="200" cy="200" r="142" fill="none" stroke="currentColor" strokeWidth="1" />
              <polygon points="200,24 352,288 48,288" fill="none" stroke="currentColor" strokeWidth="0.9" />
              <polygon points="200,376 352,112 48,112" fill="none" stroke="currentColor" strokeWidth="0.9" />
            </svg>
            <svg
              viewBox="0 0 400 400"
              className="spin-slow-reverse absolute -right-20 top-14 h-72 w-72 text-plum-300/22 sm:right-10 sm:h-[430px] sm:w-[430px]"
              aria-hidden="true"
            >
              <circle cx="200" cy="200" r="118" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="6 6" />
              <path d="M200 58v28M200 314v28M58 200h28M314 200h28" stroke="currentColor" strokeWidth="1.2" />
            </svg>
            {/* Estrellas fugaces suaves en compositor GPU */}
            <span className="shooting-star absolute right-[22%] top-[14%] h-[2px] w-32 rounded-full bg-gradient-to-r from-gold-200 via-gold-400/80 to-transparent" />
            <span className="shooting-star absolute left-[42%] top-[24%] h-[1.5px] w-24 rounded-full bg-gradient-to-r from-plum-300 via-gold-300/70 to-transparent" style={{ animationDelay: "4.5s" }} />
            <div className="absolute inset-0 bg-gradient-to-t from-night-950 via-transparent to-night-950/60" />
          </>
        )}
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
              <span>Mazo sagrado «Agua, Fuego, Tierra y Viento»</span>
            </div>

            <h1 className="max-w-2xl font-display text-[clamp(2.35rem,4.5vw,3.9rem)] font-bold leading-[1.06] text-ivory [text-wrap:balance]">
              Un oráculo visual para escuchar{" "}
              <span className="shimmer-text sm:whitespace-nowrap">
                lo que ya intuyes
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-lg italic leading-relaxed text-parch sm:text-xl">
              Cruza cada carta de{" "}
              <strong className="not-italic text-gold-300">
                Arcanos Mayores
              </strong>
              , <strong className="not-italic text-gold-300">Agua</strong>,{" "}
              <strong className="not-italic text-gold-300">Fuego</strong>,{" "}
              <strong className="not-italic text-gold-300">Tierra</strong> y{" "}
              <strong className="not-italic text-gold-300">Viento</strong> con
              tu pregunta real, su alquimia elemental y el pulso lunar de hoy en
              una lectura viva sin determinismos.
            </p>

            {/* Un único CTA protagonista dominante */}
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <a
                href="#tirada"
                className="inline-flex min-h-[50px] shrink-0 items-center justify-center gap-2.5 whitespace-nowrap rounded-xl bg-gold-500 px-7 py-3.5 font-display text-xs font-bold tracking-[0.16em] text-night-950 shadow-[0_12px_32px_rgba(217,179,108,0.28)] transition-transform duration-200 hover:bg-gold-400 active:scale-95"
              >
                <Sparkles className="h-4 w-4" />
                Hacer mi tirada ahora
              </a>

              <span className="text-xs italic text-plum-300">
                o conversa en vivo con la{" "}
                <button
                  type="button"
                  onClick={() =>
                    openVoiceOracle({
                      title: "Diálogo en vivo con el Oráculo",
                      singleCard: activeCard,
                    })
                  }
                  className="font-semibold text-gold-300 underline decoration-gold-600/50 underline-offset-4 transition-colors hover:text-gold-200"
                >
                  Voz del Oráculo
                </button>
              </span>
            </div>

            {/* Metadatos limpios sin cápsulas ni jerga técnica */}
            <div className="mt-7 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-gold-700/25 pt-4 text-sm italic text-plum-300">
              <span>
                {customizedCount} arcanos ilustrados (86 láminas)
              </span>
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
                    onClick={(e) => {
                      burstFromClick(e, "soft");
                      setActiveCardId(card.id);
                    }}
                    aria-pressed={isSelected}
                    className={`group absolute w-[136px] cursor-pointer transition-all duration-300 ease-out xl:w-[152px] ${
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
                          ? isSky
                            ? "shadow-[0_22px_46px_rgba(216,152,52,0.34)] ring-2 ring-gold-500"
                            : "shadow-[0_24px_54px_rgba(217,177,95,0.42)] ring-2 ring-gold-400"
                          : isSky
                          ? "shadow-[0_14px_30px_rgba(90,134,204,0.22)]"
                          : "shadow-[0_18px_36px_rgba(4,2,12,0.75)]"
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
                      onClick={(e) => {
                        burstFromClick(e, "soft");
                        setActiveCardId(card.id);
                      }}
                      aria-pressed={isSelected}
                      aria-label={`Contemplar carta ${card.name}`}
                      className={`w-[136px] shrink-0 snap-center text-left transition-transform duration-200 sm:w-[156px] ${
                        isSelected ? "scale-[1.02]" : "opacity-85"
                      }`}
                    >
                      <CardFace
                        card={card}
                        priority={isSelected}
                        className={`aspect-[2/3] w-full rounded-xl ${
                          isSelected
                            ? isSky
                              ? "shadow-[0_14px_30px_rgba(216,152,52,0.32)] ring-2 ring-gold-500"
                              : "shadow-[0_16px_34px_rgba(217,177,95,0.38)] ring-2 ring-gold-400"
                            : isSky
                            ? "shadow-[0_10px_24px_rgba(90,134,204,0.2)]"
                            : "shadow-[0_10px_24px_rgba(4,2,12,0.68)]"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Ficha contemplativa de la lámina activa (pensada para el consultante) */}
            <div className="arcana-card-shadow mt-2 w-full max-w-md rounded-xl border border-gold-700/40 bg-night-900/88 p-4 backdrop-blur-md">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs italic text-gold-400">
                    Arcano en contemplación
                  </p>
                  <p className="truncate font-display text-lg font-bold text-ivory">
                    {activeCard.name}
                  </p>
                  <p className="truncate text-xs italic text-plum-300">
                    {activeCard.upright.slice(0, 2).join(" · ")}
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
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-gold-600/50 px-3 py-1.5 font-display text-xs font-semibold tracking-wider text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
                  >
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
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
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-gold-500/20 px-3 py-1.5 font-display text-xs font-bold tracking-wider text-gold-200 transition-colors hover:bg-gold-500 hover:text-night-950"
                  >
                    <Mic className="h-3.5 w-3.5" aria-hidden="true" />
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
