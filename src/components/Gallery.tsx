import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Layers, Mic, Sparkles, Wand2 } from "lucide-react";
import { DECK, type Suit, type TarotCardData } from "../data/tarot";
import {
  AUTHOR_GEMINI_CARDS,
  TOTAL_AUTHOR_ILLUSTRATIONS,
} from "../data/customCards";
import { getCardEsotericProfile } from "../lib/spreadReading";
import { useCustomDeck } from "../context/CustomDeckContext";
import CardFace from "./CardFace";
import Reveal, { GoldRule } from "./Reveal";

type FilterKey = Suit | "all" | "custom";

export default function Gallery() {
  const {
    resolvedDeck,
    suitLabels,
    customOverrides,
    deckMode,
    setDeckMode,
    getCardVariant,
    setCardVariant,
    hasAlternateArt,
    isStudioOpen,
    openStudio,
    closeStudio,
    focusCardInStudio,
    openVoiceOracle,
    codexSelectedCardId,
    setCodexSelectedCardId,
  } = useCustomDeck();

  const [filter, setFilter] = useState<FilterKey>("custom");

  const selected = useMemo<TarotCardData | null>(() => {
    if (!codexSelectedCardId) return null;
    return (
      resolvedDeck.find((c) => c.id === codexSelectedCardId) ??
      DECK.find((c) => c.id === codexSelectedCardId) ??
      null
    );
  }, [codexSelectedCardId, resolvedDeck]);

  const selectedEsoteric = useMemo(
    () => (selected ? getCardEsotericProfile(selected) : null),
    [selected]
  );

  const selectedAuthorCard = selected
    ? AUTHOR_GEMINI_CARDS[selected.id]
    : undefined;
  const selectedHasVariants = selected ? hasAlternateArt(selected.id) : false;
  const selectedVariant = selected ? getCardVariant(selected.id) : "primary";
  const selectedActiveOverride = selected
    ? customOverrides[selected.id]
    : undefined;

  const filters = useMemo<
    Array<{ key: FilterKey; label: string; count: number }>
  >(
    () => [
      {
        key: "custom",
        label: "Colección ilustrada",
        count: resolvedDeck.filter((c) => Boolean(customOverrides[c.id]))
          .length,
      },
      { key: "all", label: "Las 78 cartas", count: resolvedDeck.length },
      {
        key: "major",
        label: "Arcanos Mayores",
        count: resolvedDeck.filter((c) => c.suit === "major").length,
      },
      {
        key: "copas",
        label: deckMode === "custom" ? "Aguas (Copas)" : "Copas",
        count: resolvedDeck.filter((c) => c.suit === "copas").length,
      },
      {
        key: "oros",
        label: deckMode === "custom" ? "Raíces (Oros)" : "Oros",
        count: resolvedDeck.filter((c) => c.suit === "oros").length,
      },
      {
        key: "espadas",
        label: "Espadas",
        count: resolvedDeck.filter((c) => c.suit === "espadas").length,
      },
      {
        key: "bastos",
        label: "Bastos",
        count: resolvedDeck.filter((c) => c.suit === "bastos").length,
      },
    ],
    [customOverrides, deckMode, resolvedDeck]
  );

  const cards = useMemo(() => {
    if (filter === "all") return resolvedDeck;
    if (filter === "custom") {
      return resolvedDeck.filter((c) => Boolean(customOverrides[c.id]));
    }
    return resolvedDeck.filter((c) => c.suit === filter);
  }, [customOverrides, filter, resolvedDeck]);

  useEffect(() => {
    if (!codexSelectedCardId) return;
    const onKey = (e: KeyboardEvent) =>
      e.key === "Escape" && setCodexSelectedCardId(null);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [codexSelectedCardId, setCodexSelectedCardId]);

  return (
    <section
      id="mazo"
      className="relative border-y border-gold-700/20 bg-night-900/50 py-16 sm:py-24"
    >
      <span id="arcanos" className="absolute -top-16" aria-hidden="true" />
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="font-display text-xs font-semibold tracking-[0.2em] text-gold-400">
                03. El Códice de Autor
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold text-ivory [text-wrap:balance] sm:text-4xl md:text-5xl">
                Estudia el simbolismo de las 78 láminas
              </h2>
              <p className="mt-3 text-lg italic leading-relaxed text-parch">
                Explora la colección ilustrada de{" "}
                <strong className="not-italic text-gold-300">
                  Arcanos Mayores, Aguas y Raíces
                </strong>{" "}
                ({TOTAL_AUTHOR_ILLUSTRATIONS} láminas originales incluidas sus
                variantes) y toca cualquier carta para abrir su correspondencia
                astrológica, su lectura en amor, trabajo y alma, y su pregunta
                espejo.
              </p>
            </div>

            {/* Conmutador de acabado visual del mazo */}
            <div
              className="inline-flex self-start rounded-xl border border-gold-700/45 bg-night-950/85 p-1"
              role="group"
              aria-label="Estilo visual del mazo"
            >
              <button
                type="button"
                onClick={() => setDeckMode("custom")}
                aria-pressed={deckMode === "custom"}
                className={`min-h-[38px] whitespace-nowrap rounded-lg px-3.5 py-1.5 font-display text-xs font-semibold tracking-wider transition-colors ${
                  deckMode === "custom"
                    ? "bg-gold-500 text-night-950"
                    : "text-plum-300 hover:text-gold-300"
                }`}
              >
                Arte Aguas y Raíces
              </button>
              <button
                type="button"
                onClick={() => setDeckMode("classic")}
                aria-pressed={deckMode === "classic"}
                className={`min-h-[38px] whitespace-nowrap rounded-lg px-3.5 py-1.5 font-display text-xs font-semibold tracking-wider transition-colors ${
                  deckMode === "classic"
                    ? "bg-gold-500 text-night-950"
                    : "text-plum-300 hover:text-gold-300"
                }`}
              >
                Grabado clásico
              </button>
            </div>
          </div>
        </Reveal>

        {/* Barra de filtros funcional */}
        <Reveal delay={80} className="mt-8">
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
            {filters.map((f) => {
              const active = filter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFilter(f.key)}
                  aria-pressed={active}
                  className={`inline-flex min-h-[42px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-3.5 py-2 font-display text-xs font-semibold tracking-wider transition-colors ${
                    active
                      ? "border-gold-400 bg-gold-500 text-night-950"
                      : "border-gold-700/50 bg-night-950/70 text-plum-300 hover:border-gold-500/70 hover:text-gold-300"
                  }`}
                >
                  {f.key === "custom" && <Sparkles className="h-3.5 w-3.5" />}
                  <span>
                    {f.label} ({f.count})
                  </span>
                </button>
              );
            })}
          </div>
        </Reveal>

        {/* Rejilla de cartas */}
        <div
          key={filter}
          className="mt-8 grid grid-cols-2 gap-3.5 sm:mt-10 sm:grid-cols-4 sm:gap-4 md:grid-cols-6 lg:grid-cols-8"
        >
          {cards.map((card) => {
            const hasCustomArt = Boolean(customOverrides[card.id]);
            const hasVariants = hasAlternateArt(card.id);
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setCodexSelectedCardId(card.id)}
                className="deal-in group flex flex-col text-left transition-transform duration-200 hover:z-10 hover:-translate-y-1.5 active:scale-[0.98]"
                aria-label={`Ver significado de ${card.name}`}
              >
                <div className="relative aspect-[2/3] w-full">
                  <CardFace
                    card={card}
                    className="h-full w-full rounded-xl shadow-[0_8px_18px_rgba(0,0,0,0.5)] transition-shadow duration-200 group-hover:shadow-[0_16px_28px_rgba(217,179,108,0.28)]"
                  />
                </div>
                <span className="mt-1.5 truncate text-center font-display text-xs font-semibold text-parch group-hover:text-gold-300">
                  {card.name}
                </span>
                {hasCustomArt &&
                  deckMode === "custom" &&
                  (hasVariants || filter !== "custom") && (
                    <span className="text-center text-[11px] italic text-gold-400/90">
                      {hasVariants ? "2 variantes" : "Ilustrada"}
                    </span>
                  )}
              </button>
            );
          })}
        </div>

        {/* Acceso discreto al Modo Creador (Taller de láminas) sin invadir al visitante */}
        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-gold-700/25 pt-6">
          <p className="text-base italic text-plum-300">
            Modo Creador: sube nuevas láminas al mazo o ajusta el encuadre de
            cualquier arcano cuando quieras ampliar la colección.
          </p>
          <button
            type="button"
            onClick={() => (isStudioOpen ? closeStudio() : openStudio())}
            aria-expanded={isStudioOpen}
            className="inline-flex min-h-[42px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-gold-600/50 bg-night-950/80 px-4 py-2 font-display text-xs font-semibold tracking-wider text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
          >
            <Wand2 className="h-3.5 w-3.5" />
            {isStudioOpen
              ? "Ocultar Taller de Láminas"
              : "Abrir Taller de Láminas (Modo Creador)"}
          </button>
        </div>

        <Reveal className="mt-10">
          <GoldRule />
        </Reveal>
      </div>

      {/* Modal enriquecido de estudio de carta */}
      {selected &&
        selectedEsoteric &&
        createPortal(
          <div
            className="fixed inset-0 z-[80] flex items-end justify-center p-0 sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label={`Significado de ${selected.name}`}
          >
            <button
              type="button"
              className="backdrop-in absolute inset-0 bg-night-950/94"
              onClick={() => setCodexSelectedCardId(null)}
              aria-label="Cerrar"
            />
            <div className="modal-in relative grid max-h-[92dvh] w-full max-w-3xl gap-0 overflow-y-auto overscroll-contain rounded-t-2xl border border-gold-600/50 bg-night-900 shadow-[0_40px_90px_rgba(0,0,0,0.8)] sm:rounded-2xl md:grid-cols-[270px_1fr]">
              <button
                type="button"
                autoFocus
                onClick={() => setCodexSelectedCardId(null)}
                className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-xl border border-gold-600/50 bg-night-950/85 text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
                aria-label="Cerrar detalle"
              >
                ✕
              </button>

              <div className="flex flex-col items-center justify-center gap-4 border-b border-gold-700/25 bg-night-950/70 p-6 md:border-b-0 md:border-r md:p-7">
                <div className="w-44 sm:w-48 md:w-52">
                  <CardFace
                    card={selected}
                    className="pulse-glow aspect-[2/3] w-full rounded-xl"
                  />
                </div>

                {selectedHasVariants &&
                  selectedAuthorCard &&
                  deckMode === "custom" && (
                    <div className="w-full max-w-[230px]">
                      <p className="mb-1.5 flex items-center justify-center gap-1.5 font-display text-[10px] font-bold tracking-[0.16em] text-gold-400">
                        <Layers className="h-3 w-3" />
                        Variante activa
                      </p>
                      <div
                        className="grid grid-cols-2 gap-1 rounded-xl border border-gold-600/45 bg-night-900 p-1"
                        role="group"
                        aria-label={`Elegir variante para ${selected.name}`}
                      >
                        <button
                          type="button"
                          onClick={() => setCardVariant(selected.id, "primary")}
                          aria-pressed={selectedVariant === "primary"}
                          className={`min-h-[38px] whitespace-nowrap rounded-lg px-2 py-1.5 font-display text-[10px] font-bold tracking-wider transition-colors ${
                            selectedVariant === "primary"
                              ? "bg-gold-500 text-night-950"
                              : "text-plum-300 hover:text-gold-300"
                          }`}
                        >
                          {selectedAuthorCard.primaryVariantLabel ??
                            "Variante I"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setCardVariant(selected.id, "alt")}
                          aria-pressed={selectedVariant === "alt"}
                          className={`min-h-[38px] whitespace-nowrap rounded-lg px-2 py-1.5 font-display text-[10px] font-bold tracking-wider transition-colors ${
                            selectedVariant === "alt"
                              ? "bg-gold-500 text-night-950"
                              : "text-plum-300 hover:text-gold-300"
                          }`}
                        >
                          {selectedAuthorCard.alternateVariantLabel ??
                            "Variante II"}
                        </button>
                      </div>
                    </div>
                  )}
              </div>

              <div className="p-5 sm:p-7">
                {/* Metadatos limpios con correspondencia astrológica */}
                <p className="pr-12 text-sm italic text-gold-400">
                  <span>
                    {selected.arcana === "major"
                      ? `Arcano ${selected.numeral}`
                      : suitLabels[selected.suit]}
                  </span>
                  <span aria-hidden="true"> · </span>
                  <span>{selectedEsoteric.correspondence}</span>
                  {selectedActiveOverride?.subtitle ? (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span className="text-parch">
                        {selectedActiveOverride.subtitle}
                      </span>
                    </>
                  ) : null}
                </p>

                <h3 className="mt-1.5 font-display text-2xl font-bold text-ivory sm:text-3xl">
                  {selected.name}
                </h3>

                <p className="mt-3 text-base italic leading-relaxed text-parch sm:text-lg">
                  {selected.description}
                </p>

                <div className="mt-4 grid gap-4 border-t border-gold-700/25 pt-4 sm:grid-cols-2">
                  <div>
                    <p className="font-display text-xs font-bold tracking-[0.16em] text-gold-400">
                      Luz · Al derecho
                    </p>
                    <p className="mt-1 text-base italic text-gold-200">
                      {selected.upright.join(" · ")}
                    </p>
                  </div>
                  <div>
                    <p className="font-display text-xs font-bold tracking-[0.16em] text-rose-400">
                      Sombra · Invertida
                    </p>
                    <p className="mt-1 text-base italic text-rose-300">
                      {selected.reversed.join(" · ")}
                    </p>
                  </div>
                </div>

                {/* Lectura aplicada a Amor, Trabajo y Alma */}
                <div className="mt-4 space-y-3 border-t border-gold-700/25 pt-4 text-base">
                  <div>
                    <span className="font-display text-xs font-bold tracking-[0.14em] text-gold-300">
                      Amor y vínculos:{" "}
                    </span>
                    <span className="text-parch">
                      {selectedEsoteric.loveMeaning}
                    </span>
                  </div>
                  <div>
                    <span className="font-display text-xs font-bold tracking-[0.14em] text-gold-300">
                      Trabajo y propósito:{" "}
                    </span>
                    <span className="text-parch">
                      {selectedEsoteric.workMeaning}
                    </span>
                  </div>
                  <div>
                    <span className="font-display text-xs font-bold tracking-[0.14em] text-gold-300">
                      Crecimiento interior:{" "}
                    </span>
                    <span className="text-parch">
                      {selectedEsoteric.soulMeaning}
                    </span>
                  </div>
                </div>

                {/* Pregunta espejo para meditar */}
                <div className="mt-4 border-t border-gold-700/25 pt-4">
                  <p className="font-display text-xs font-bold tracking-[0.16em] text-gold-400">
                    Pregunta espejo para tu diario
                  </p>
                  <p className="mt-1 text-base italic text-ivory">
                    «{selectedEsoteric.mirrorPrompt}»
                  </p>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-gold-700/30 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      const target = selected;
                      setCodexSelectedCardId(null);
                      openVoiceOracle({
                        title: `Consulta sobre ${target.name}`,
                        singleCard: target,
                      });
                    }}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gold-500 px-4 py-2 font-display text-xs font-bold tracking-wider text-night-950 transition-colors hover:bg-gold-400"
                  >
                    <Mic className="h-4 w-4" />
                    Dialogar sobre esta carta
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const targetId = selected.id;
                      setCodexSelectedCardId(null);
                      focusCardInStudio(targetId);
                    }}
                    className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-gold-700/55 px-3.5 py-2 font-display text-xs font-semibold tracking-wider text-plum-300 transition-colors hover:border-gold-400 hover:text-gold-300"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    Editar en Taller
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}
