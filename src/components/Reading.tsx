import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Gamepad2, Mic, Sparkles } from "lucide-react";
import {
  shuffle,
  type DrawnCard,
  type TarotCardData,
} from "../data/tarot";
import {
  buildSpreadCardInputs,
  composeDeterministicSpreadReading,
  cutDeckThreePiles,
  filterDeckByPool,
  getCardEsotericProfile,
  getSpreadSchema,
  SPREAD_SCHEMAS,
  type DeckPoolMode,
  type SpreadReadingResult,
  type SpreadSchemaId,
} from "../lib/spreadReading";
import { useWorkspace } from "../context/WorkspaceContext";
import { useCustomDeck } from "../context/CustomDeckContext";
import { useAccess } from "../context/AccessContext";
import {
  ASYNC_READING_PLAN,
  DIGITAL_PASS_PLAN,
  formatEuroPrice,
} from "../lib/accessQuota";
import {
  buildCompletedThreeCardReading,
  type CompletedTarotReading,
} from "../services/readingSheetExportService";
import CardBack from "./CardBack";
import CardFace from "./CardFace";
import Reveal, { GoldRule } from "./Reveal";

type Phase = "idle" | "shuffling" | "cutting" | "picking" | "revealing" | "done";

export default function Reading() {
  const [spreadId, setSpreadId] = useState<SpreadSchemaId>("tiempo");
  const [poolMode, setPoolMode] = useState<DeckPoolMode>("illustrated");
  const [allowReversed, setAllowReversed] = useState<boolean>(true);

  const [phase, setPhase] = useState<Phase>("idle");
  const [question, setQuestion] = useState("");
  const [personalNotes, setPersonalNotes] = useState("");
  const [readingId, setReadingId] = useState<string>("");
  const [completedAt, setCompletedAt] = useState<Date | null>(null);
  const [shuffledDeck, setShuffledDeck] = useState<TarotCardData[]>([]);
  const [spread, setSpread] = useState<TarotCardData[]>([]);
  const [pickedIdx, setPickedIdx] = useState<number[]>([]);
  const [drawnRaw, setDrawnRaw] = useState<DrawnCard[]>([]);
  const [flippedCount, setFlippedCount] = useState(0);

  const [aiReading, setAiReading] = useState<SpreadReadingResult | null>(null);
  const [loadingAiReading, setLoadingAiReading] = useState(false);

  const [unlockEmail, setUnlockEmail] = useState("");
  const [unlockName, setUnlockName] = useState("");
  const [unlockError, setUnlockError] = useState("");
  const [unlockSuccessMsg, setUnlockSuccessMsg] = useState("");

  const timers = useRef<number[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const recordedReadingIdsRef = useRef<Set<string>>(new Set());

  const {
    resolvedDeck,
    customOverrides,
    customizedCount,
    resolveCard,
    openVoiceOracle,
    openGame,
    focusCardInCodex,
  } = useCustomDeck();

  const {
    checkSpreadAccess,
    recordCompletedSpread,
    unlockWithEmail,
    openCheckout,
  } = useAccess();

  const {
    exportReceipts,
    exportingReadingId,
    upsertSessionReading,
    requestExportReadingToSheet,
    requestSaveManuscriptToDrive,
  } = useWorkspace();

  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
      abortRef.current?.abort();
    },
    []
  );

  const later = (fn: () => void, ms: number) =>
    timers.current.push(window.setTimeout(fn, ms));

  const activeSchema = useMemo(() => getSpreadSchema(spreadId), [spreadId]);
  const targetCount = activeSchema.cardCount;

  const illustratedIds = useMemo(
    () => new Set(Object.keys(customOverrides)),
    [customOverrides]
  );

  const activeDeckPool = useMemo(
    () => filterDeckByPool(resolvedDeck, poolMode, illustratedIds),
    [illustratedIds, poolMode, resolvedDeck]
  );

  const drawn = useMemo<DrawnCard[]>(
    () =>
      drawnRaw.map((d) => ({
        card: resolveCard(d.card),
        reversed: d.reversed,
      })),
    [drawnRaw, resolveCard]
  );

  const spreadAccess = checkSpreadAccess(targetCount);

  const resetTableToIdle = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    abortRef.current?.abort();
    setPickedIdx([]);
    setDrawnRaw([]);
    setFlippedCount(0);
    setPersonalNotes("");
    setReadingId("");
    setCompletedAt(null);
    setAiReading(null);
    setPhase("idle");
  };

  const handleSelectSpread = (nextId: SpreadSchemaId) => {
    setSpreadId(nextId);
    setUnlockError("");
    if (phase !== "idle") {
      resetTableToIdle();
    }
  };

  const startShuffle = () => {
    const accessNow = checkSpreadAccess(targetCount);
    if (!accessNow.allowed) {
      resetTableToIdle();
      return;
    }

    timers.current.forEach(clearTimeout);
    timers.current = [];
    abortRef.current?.abort();

    setPickedIdx([]);
    setDrawnRaw([]);
    setFlippedCount(0);
    setPersonalNotes("");
    setReadingId("");
    setCompletedAt(null);
    setAiReading(null);
    setUnlockSuccessMsg("");
    setPhase("shuffling");

    later(() => {
      const mixed = shuffle(activeDeckPool);
      setShuffledDeck(mixed);
      setPhase("cutting");
    }, 520);
  };

  const handleEmailUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await unlockWithEmail(
      unlockEmail,
      unlockName,
      "reading-second-spread"
    );
    if (!res.ok) {
      setUnlockError(
        res.error || "Introduce un correo electrónico válido para continuar."
      );
      return;
    }
    setUnlockError("");
    setUnlockSuccessMsg(
      "Bienvenida al Círculo Lunar. Tu 2.ª lectura profunda gratuita ya está abierta."
    );
  };

  const handleCutDeck = (pileIndex: 0 | 1 | 2) => {
    const cut = cutDeckThreePiles(shuffledDeck, pileIndex);
    setSpread(cut.slice(0, 12));
    setPhase("picking");
  };

  const handleSkipCut = () => {
    setSpread(shuffledDeck.slice(0, 12));
    setPhase("picking");
  };

  const pickCard = (idx: number) => {
    if (phase !== "picking" || pickedIdx.includes(idx)) return;
    const nextPicked = [...pickedIdx, idx];
    setPickedIdx(nextPicked);
    const reversed = allowReversed ? Math.random() < 0.3 : false;
    const nextDrawn = [
      ...drawnRaw,
      { card: spread[idx], reversed } as DrawnCard,
    ];
    setDrawnRaw(nextDrawn);

    if (nextPicked.length === targetCount) {
      later(() => {
        setPhase("revealing");
        nextDrawn.forEach((_, i) =>
          later(() => setFlippedCount(i + 1), 260 + i * 550)
        );
        later(() => {
          const finishDate = new Date();
          const prefix = targetCount === 1 ? "TIR1" : "TIR3";
          const generatedId = `${prefix}-${finishDate
            .getTime()
            .toString(36)
            .slice(-5)
            .toUpperCase()}`;
          if (!recordedReadingIdsRef.current.has(generatedId)) {
            recordedReadingIdsRef.current.add(generatedId);
            recordCompletedSpread(targetCount);
          }
          setReadingId(generatedId);
          setCompletedAt(finishDate);
          setPhase("done");
        }, 260 + targetCount * 550 + 360);
      }, 340);
    }
  };

  const deterministicReading = useMemo<SpreadReadingResult | null>(() => {
    if ((phase !== "done" && phase !== "revealing") || drawn.length !== targetCount) {
      return null;
    }
    return composeDeterministicSpreadReading({
      spreadId,
      question,
      cards: buildSpreadCardInputs(drawn, activeSchema.positions),
    });
  }, [activeSchema.positions, drawn, phase, question, spreadId, targetCount]);

  const elementalAlchemy = useMemo(() => {
    if (drawn.length === 0) return [];
    const counts: Record<string, number> = { Fuego: 0, Tierra: 0, Aire: 0, Agua: 0, Éter: 0 };
    for (const d of drawn) {
      if (d.card.arcana === "major") {
        counts.Éter += 1;
      } else if (d.card.suit === "copas") {
        counts.Agua += 1;
      } else if (d.card.suit === "oros") {
        counts.Tierra += 1;
      } else if (d.card.suit === "espadas") {
        counts.Aire += 1;
      } else if (d.card.suit === "bastos") {
        counts.Fuego += 1;
      }
    }
    return Object.entries(counts).filter(([, c]) => c > 0);
  }, [drawn]);

  // Enriquecer con interpretación en vivo del servidor cuando se revela la tirada
  useEffect(() => {
    if (phase !== "done" || drawn.length !== targetCount || !readingId) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoadingAiReading(true);

    fetch("/api/spread-reading", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        spreadId,
        question,
        cards: buildSpreadCardInputs(drawn, activeSchema.positions),
      }),
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as SpreadReadingResult;
        if (data?.synthesis) {
          setAiReading(data);
        }
      })
      .catch(() => {
        // Mantenemos la síntesis determinista instantánea
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingAiReading(false);
        }
      });

    return () => controller.abort();
  }, [activeSchema.positions, drawn, phase, question, readingId, spreadId, targetCount]);

  const activeSynthesisResult = aiReading ?? deterministicReading;
  const synthesisText = activeSynthesisResult?.synthesis ?? "";

  const completedReading = useMemo<CompletedTarotReading | null>(() => {
    if (
      phase !== "done" ||
      drawn.length !== targetCount ||
      !readingId ||
      !completedAt ||
      !synthesisText
    ) {
      return null;
    }
    return buildCompletedThreeCardReading({
      id: readingId,
      completedAt,
      drawn,
      synthesis: synthesisText,
      question,
      personalNotes,
      spreadLabel: activeSchema.name,
      positions: activeSchema.positions,
    });
  }, [
    activeSchema.name,
    activeSchema.positions,
    completedAt,
    drawn,
    personalNotes,
    phase,
    question,
    readingId,
    synthesisText,
    targetCount,
  ]);

  useEffect(() => {
    if (completedReading) {
      upsertSessionReading(completedReading);
    }
  }, [completedReading, upsertSessionReading]);

  const currentReceipt = readingId ? exportReceipts[readingId] : undefined;
  const isExporting = Boolean(readingId && exportingReadingId === readingId);

  return (
    <section id="tirada" className="relative py-16 sm:py-24 md:py-28">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(217,179,108,0.08),transparent_55%)]" />
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="font-display text-xs font-semibold tracking-[0.2em] text-gold-400">
                02. La Mesa de Consulta
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold text-ivory [text-wrap:balance] sm:text-4xl md:text-5xl">
                Elige tu tirada y formula tu pregunta
              </h2>
            </div>

            <button
              type="button"
              onClick={openGame}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-gold-500/50 bg-night-900/85 px-4 py-2 font-display text-xs font-semibold tracking-wider text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
            >
              <Gamepad2 className="h-4 w-4" />
              Tirar caminando en 3D
            </button>
          </div>

          {/* Selector de esquema de tirada (5 tiradas reales) */}
          <div className="mt-7">
            <p className="mb-2.5 text-sm italic text-plum-300">
              1. Escoge el esquema que mejor abraza tu consulta de hoy:
            </p>
            <div
              className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
              role="group"
              aria-label="Esquema de tirada"
            >
              {SPREAD_SCHEMAS.map((schema) => {
                const isSelected = schema.id === spreadId;
                return (
                  <button
                    key={schema.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectSpread(schema.id)}
                    className={`min-h-[42px] shrink-0 whitespace-nowrap rounded-xl border px-4 py-2 font-display text-[11px] font-semibold uppercase tracking-wider transition-colors ${
                      isSelected
                        ? "border-gold-400 bg-gold-500 text-night-950"
                        : "border-gold-700/45 bg-night-900/75 text-parch hover:border-gold-500/70 hover:text-gold-300"
                    }`}
                  >
                    {schema.shortLabel}
                  </button>
                );
              })}
            </div>
            <p className="mt-2.5 text-base italic text-parch sm:text-lg">
              <strong className="not-italic text-gold-300">
                {activeSchema.name}:
              </strong>{" "}
              {activeSchema.subtitle}
            </p>
            <p className="mt-1.5 text-sm italic text-gold-300/90 tabular-nums">
              {spreadAccess.statusText}
            </p>
          </div>

          {/* Pregunta + ajustes rituales de mazo e invertidas */}
          <div className="mt-6 grid grid-cols-1 gap-5 rounded-2xl border border-gold-700/35 bg-night-900/65 p-5 sm:p-6 lg:grid-cols-[1.25fr_0.95fr] lg:items-end">
            <div className="min-w-0">
              <label
                htmlFor="reading-question"
                className="block font-display text-xs font-bold tracking-[0.16em] text-gold-400"
              >
                Tu pregunta o intención concreta
              </label>
              <input
                id="reading-question"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={`Ej. ${activeSchema.sampleQuestion}`}
                className="mt-2 min-h-[46px] w-full rounded-xl border border-gold-700/50 bg-night-950/90 px-4 py-2.5 text-base text-ivory placeholder:italic placeholder:text-plum-400 focus:border-gold-400 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Selector Mazo Ilustrado vs Completo (78) */}
              <div
                className="inline-flex rounded-xl border border-gold-700/45 bg-night-950/85 p-1"
                role="group"
                aria-label="Cartas en juego"
              >
                <button
                  type="button"
                  onClick={() => setPoolMode("illustrated")}
                  aria-pressed={poolMode === "illustrated"}
                  className={`min-h-[38px] whitespace-nowrap rounded-lg px-3 py-1.5 font-display text-xs font-semibold tracking-wider transition-colors ${
                    poolMode === "illustrated"
                      ? "bg-gold-500 text-night-950"
                      : "text-plum-300 hover:text-gold-300"
                  }`}
                >
                  Ilustradas ({customizedCount})
                </button>
                <button
                  type="button"
                  onClick={() => setPoolMode("full")}
                  aria-pressed={poolMode === "full"}
                  className={`min-h-[38px] whitespace-nowrap rounded-lg px-3 py-1.5 font-display text-xs font-semibold tracking-wider transition-colors ${
                    poolMode === "full"
                      ? "bg-gold-500 text-night-950"
                      : "text-plum-300 hover:text-gold-300"
                  }`}
                >
                  78 cartas
                </button>
              </div>

              {/* Conmutador de cartas invertidas */}
              <button
                type="button"
                onClick={() => setAllowReversed((r) => !r)}
                aria-pressed={allowReversed}
                className={`min-h-[46px] shrink-0 whitespace-nowrap rounded-xl border px-3.5 py-2 font-display text-xs font-semibold tracking-wider transition-colors ${
                  allowReversed
                    ? "border-gold-500/60 bg-night-950/85 text-gold-300"
                    : "border-gold-700/45 bg-night-950/60 text-plum-300 hover:text-ivory"
                }`}
              >
                {allowReversed ? "Invertidas: Sí" : "Solo al derecho"}
              </button>
            </div>
          </div>
        </Reveal>

        {/* Altar de posiciones dinámico (1 o 3 cartas) */}
        <div
          className={`mt-10 grid gap-3 sm:mt-12 sm:gap-6 ${
            targetCount === 1
              ? "mx-auto max-w-xs grid-cols-1"
              : "grid-cols-3"
          }`}
        >
          {activeSchema.positions.map((pos, i) => {
            const d = drawn[i];
            const isFlipped = flippedCount > i;
            return (
              <div key={pos} className="flex flex-col items-center">
                <span className="mb-2 text-center font-display text-xs font-semibold tracking-[0.16em] text-gold-400">
                  {pos}
                </span>
                <div
                  className={`card3d aspect-[2/3] w-full max-w-[196px] ${
                    isFlipped && d ? "flipped" : ""
                  }`}
                >
                  <div className="card3d-inner">
                    <div className="card3d-face rounded-xl border border-dashed border-gold-700/60 bg-night-800/55 sm:rounded-[14px]">
                      <div className="flex h-full flex-col items-center justify-center gap-2 p-2 text-center sm:gap-3 sm:p-4">
                        <svg
                          viewBox="0 0 24 24"
                          className="h-6 w-6 text-gold-700 sm:h-8 sm:w-8"
                          aria-hidden="true"
                        >
                          <path
                            d="M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.4"
                          />
                        </svg>
                        <span className="text-xs italic text-plum-400 sm:text-sm">
                          {d
                            ? d.reversed
                              ? "invertida"
                              : "al derecho"
                            : `carta ${i + 1}`}
                        </span>
                      </div>
                    </div>
                    {d && (
                      <div className="card3d-face card3d-front">
                        <div
                          className={`h-full w-full ${
                            d.reversed ? "rotate-180" : ""
                          }`}
                        >
                          <CardFace
                            card={d.card}
                            className="h-full w-full rounded-xl shadow-[0_14px_26px_rgba(0,0,0,0.55)] sm:rounded-[14px]"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Nombre y claves limpias sin cápsulas estáticas */}
                <div className="mt-2.5 min-h-[2.6rem] text-center sm:mt-3.5 sm:min-h-[3.2rem]">
                  {isFlipped && d ? (
                    <div className="deal-in">
                      <p className="font-display text-xs font-bold leading-snug text-gold-300 sm:text-base">
                        {d.card.name}
                      </p>
                      <p
                        className={`mt-0.5 hidden text-xs italic sm:block ${
                          d.reversed ? "text-rose-400" : "text-parch"
                        }`}
                      >
                        {(d.reversed ? d.card.reversed : d.card.upright).join(
                          " · "
                        )}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs italic text-plum-400">
                      {d ? "elegida" : "en espera"}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Zona interactiva de barajado, corte en 3 montones, elección y lectura */}
        <div className="mt-8 sm:mt-10">
          {phase === "idle" && spreadAccess.allowed && (
            <div className="flex flex-col items-center gap-4 text-center">
              <GoldRule className="w-full max-w-xl" />
              {unlockSuccessMsg && (
                <p className="text-base italic text-gold-300" role="status">
                  ✓ {unlockSuccessMsg}
                </p>
              )}
              <button
                type="button"
                onClick={startShuffle}
                className="inline-flex min-h-[50px] shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl bg-gold-500 px-8 py-3.5 font-display text-xs font-bold uppercase tracking-[0.18em] text-night-950 shadow-[0_12px_30px_rgba(217,179,108,0.26)] transition-transform duration-200 hover:bg-gold-400 active:scale-95"
              >
                <Sparkles className="h-4 w-4" />
                Barajar el mazo
              </button>
              <p className="max-w-md text-base italic text-plum-300">
                Tirando con{" "}
                <span className="text-gold-300">
                  {poolMode === "illustrated"
                    ? `las ${customizedCount} láminas ilustradas de autor`
                    : "el mazo completo de 78 cartas"}
                </span>{" "}
                · {allowReversed ? "con cartas invertidas" : "solo al derecho"}.
              </p>
            </div>
          )}

          {phase === "idle" &&
            !spreadAccess.allowed &&
            spreadAccess.reason === "needs_email" && (
              <div className="mx-auto max-w-xl rounded-2xl border border-gold-500/45 bg-night-900/85 p-6 text-center sm:p-8">
                <p className="font-display text-xs font-semibold uppercase tracking-[0.2em] text-gold-400">
                  Círculo Lunar · Cortesía Gratuita
                </p>
                <h3 className="mt-2 font-display text-2xl font-bold text-ivory [text-wrap:balance]">
                  Desbloquea tu 2.ª lectura profunda gratis
                </h3>
                <p className="mt-2.5 text-base italic leading-relaxed text-parch">
                  Acabas de completar tu primera tirada de bienvenida. Déjanos
                  tu correo para abrir ahora mismo una segunda lectura completa
                  de 3 cartas, conservar tu Diario Lunar y recibir las lecturas
                  de cada Luna Nueva.
                </p>

                <form
                  onSubmit={handleEmailUnlockSubmit}
                  className="mt-5 space-y-3 text-left"
                  noValidate
                >
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="font-display text-[11px] font-bold uppercase tracking-[0.14em] text-plum-300">
                        Tu nombre (opcional)
                      </span>
                      <input
                        value={unlockName}
                        onChange={(e) => setUnlockName(e.target.value)}
                        placeholder="¿Cómo te llamamos?"
                        className="mt-1.5 min-h-[44px] w-full rounded-xl border border-gold-700/50 bg-night-950/90 px-3.5 py-2 text-base text-ivory placeholder:italic placeholder:text-plum-400 focus:border-gold-400 focus:outline-none"
                      />
                    </label>
                    <label className="block">
                      <span className="font-display text-[11px] font-bold uppercase tracking-[0.14em] text-plum-300">
                        Tu correo electrónico *
                      </span>
                      <input
                        type="email"
                        value={unlockEmail}
                        onChange={(e) => {
                          setUnlockEmail(e.target.value);
                          if (unlockError) setUnlockError("");
                        }}
                        placeholder="tu@correo.com"
                        aria-required="true"
                        className="mt-1.5 min-h-[44px] w-full rounded-xl border border-gold-700/50 bg-night-950/90 px-3.5 py-2 text-base text-ivory placeholder:italic placeholder:text-plum-400 focus:border-gold-400 focus:outline-none"
                      />
                    </label>
                  </div>

                  {unlockError && (
                    <p
                      className="text-sm italic text-rose-400"
                      role="alert"
                    >
                      {unlockError}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="flex min-h-[48px] w-full items-center justify-center whitespace-nowrap rounded-xl bg-gold-500 px-6 py-3 font-display text-xs font-bold uppercase tracking-[0.16em] text-night-950 transition-colors hover:bg-gold-400"
                  >
                    Desbloquear 2.ª tirada gratis
                  </button>
                </form>

                {spreadAccess.canSwitchToFreeDailySingle && (
                  <button
                    type="button"
                    onClick={() => handleSelectSpread("consejo")}
                    className="mt-4 min-h-[40px] text-sm italic text-gold-300 underline decoration-gold-600/50 underline-offset-4 hover:text-gold-200"
                  >
                    O sacar ahora mi Consejo gratuito de 1 carta de hoy →
                  </button>
                )}
              </div>
            )}

          {phase === "idle" &&
            !spreadAccess.allowed &&
            spreadAccess.reason !== "needs_email" && (
              <div className="mx-auto max-w-xl rounded-2xl border border-gold-500/45 bg-night-900/85 p-6 text-center sm:p-8">
                <p className="font-display text-xs font-semibold uppercase tracking-[0.2em] text-gold-400">
                  Umbral del Círculo Lunar
                </p>
                <h3 className="mt-2 font-display text-2xl font-bold text-ivory [text-wrap:balance]">
                  {spreadAccess.reason === "daily_single_exhausted"
                    ? "Has completado tu Consejo rápido de hoy"
                    : "Has completado tus lecturas profundas de cortesía de esta semana"}
                </h3>
                <p className="mt-2.5 text-base italic leading-relaxed text-parch">
                  {spreadAccess.nextResetLabel
                    ? `Tu próxima lectura gratuita se abre el ${spreadAccess.nextResetLabel}. `
                    : ""}
                  Si tu momento vital pide seguir consultando hoy sin límite,
                  activa el Pase Digital de 30 días o encarga una lectura
                  personal grabada por Elena Morales.
                </p>

                <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
                  <button
                    type="button"
                    onClick={() => openCheckout(DIGITAL_PASS_PLAN)}
                    className="inline-flex min-h-[48px] items-center justify-center whitespace-nowrap rounded-xl bg-gold-500 px-5 py-3 font-display text-xs font-bold uppercase tracking-[0.15em] text-night-950 transition-colors hover:bg-gold-400"
                  >
                    Pase 30 días ({formatEuroPrice(DIGITAL_PASS_PLAN.price)})
                  </button>
                  <button
                    type="button"
                    onClick={() => openCheckout(ASYNC_READING_PLAN)}
                    className="inline-flex min-h-[48px] items-center justify-center whitespace-nowrap rounded-xl border border-gold-500/60 px-5 py-3 font-display text-xs font-bold uppercase tracking-[0.15em] text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
                  >
                    Audio de Elena ({formatEuroPrice(ASYNC_READING_PLAN.price)})
                  </button>
                </div>

                {spreadAccess.canSwitchToFreeDailySingle && (
                  <button
                    type="button"
                    onClick={() => handleSelectSpread("consejo")}
                    className="mt-4 min-h-[40px] text-sm italic text-gold-300 underline decoration-gold-600/50 underline-offset-4 hover:text-gold-200"
                  >
                    Todavía tienes disponible tu Consejo gratuito de 1 carta de hoy →
                  </button>
                )}
              </div>
            )}

          {phase === "shuffling" && (
            <div className="flex flex-col items-center gap-4 py-6 text-center">
              <div className="relative h-24 w-36">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="shuffle-jitter absolute inset-0 flex justify-center"
                  >
                    <CardBack className="h-full w-auto rounded-lg" />
                  </div>
                ))}
              </div>
              <p className="font-display text-xs tracking-[0.22em] text-gold-300 sm:text-sm">
                Barajando las cartas con tu intención…
              </p>
            </div>
          )}

          {phase === "cutting" && (
            <div className="deal-in mx-auto max-w-xl text-center">
              <p className="font-display text-xs font-semibold tracking-[0.2em] text-gold-300 sm:text-sm">
                Corta el mazo · Elige con qué montón encabezar el abanico
              </p>
              <div className="mt-5 grid grid-cols-3 gap-4 sm:gap-6">
                {(
                  [
                    [0, "Montón izquierdo"],
                    [1, "Montón central"],
                    [2, "Montón derecho"],
                  ] as const
                ).map(([pileIdx, label]) => (
                  <button
                    key={pileIdx}
                    type="button"
                    onClick={() => handleCutDeck(pileIdx)}
                    className="group flex flex-col items-center gap-2 rounded-xl border border-gold-700/40 bg-night-900/70 p-3 transition-transform duration-200 hover:-translate-y-1.5 hover:border-gold-400 active:scale-95"
                  >
                    <div className="relative aspect-[2/3] w-20 sm:w-24">
                      <CardBack className="absolute inset-0 translate-x-1 translate-y-1 rounded-lg opacity-60" />
                      <CardBack className="relative h-full w-full rounded-lg shadow-[0_10px_20px_rgba(0,0,0,0.5)]" />
                    </div>
                    <span className="font-display text-xs font-semibold tracking-wider text-parch group-hover:text-gold-300">
                      {label}
                    </span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleSkipCut}
                className="mt-4 min-h-[38px] text-sm italic text-plum-300 underline decoration-gold-700/50 underline-offset-4 hover:text-gold-300"
              >
                Extender directamente sin cortar
              </button>
            </div>
          )}

          {phase === "picking" && (
            <div>
              <p className="mb-5 text-center font-display text-xs font-semibold tracking-[0.2em] text-gold-300 sm:text-sm tabular-nums">
                Toca {targetCount - pickedIdx.length} carta
                {targetCount - pickedIdx.length === 1 ? "" : "s"} más (
                {pickedIdx.length}/{targetCount})
              </p>
              <div className="mx-auto grid max-w-3xl grid-cols-3 gap-2.5 sm:grid-cols-6 sm:gap-4">
                {spread.map((card, idx) => {
                  const taken = pickedIdx.includes(idx);
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => pickCard(idx)}
                      disabled={taken}
                      className={`deal-in group relative aspect-[2/3] transition-all duration-200 ${
                        taken
                          ? "scale-90 opacity-25"
                          : "cursor-pointer hover:-translate-y-2 active:scale-95"
                      }`}
                      aria-label={
                        taken ? "Carta elegida" : `Elegir carta ${idx + 1}`
                      }
                    >
                      <CardBack className="h-full w-full rounded-lg drop-shadow-[0_10px_18px_rgba(0,0,0,0.5)] transition-shadow duration-200 group-hover:drop-shadow-[0_14px_26px_rgba(217,179,108,0.3)]" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {(phase === "revealing" || phase === "done") && (
            <div className="mx-auto max-w-3xl space-y-6">
              <div
                className={`rounded-2xl border border-gold-700/40 bg-night-900/80 p-5 transition-opacity duration-300 sm:p-8 ${
                  phase === "done" ? "opacity-100" : "opacity-65"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-display text-xs font-semibold tracking-[0.2em] text-gold-400">
                      Lectura de {activeSchema.name}
                      {loadingAiReading ? " · Afinando matices…" : ""}
                    </p>
                    {phase === "done" && activeSynthesisResult && (
                      <h3 className="mt-1 font-display text-xl font-bold text-ivory sm:text-2xl">
                        {activeSynthesisResult.headline}
                      </h3>
                    )}
                  </div>

                  {phase === "done" && (
                    <button
                      type="button"
                      onClick={() =>
                        openVoiceOracle({
                          title: `${activeSchema.name} · Voz en vivo`,
                          question,
                          drawnCards: drawn,
                          extraNotes: synthesisText,
                        })
                      }
                      className="inline-flex min-h-[42px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-gold-500 px-4 py-2 font-display text-xs font-bold tracking-wider text-night-950 transition-colors hover:bg-gold-400"
                    >
                      <Mic className="h-3.5 w-3.5" />
                      Conversar sobre esta tirada
                    </button>
                  )}
                </div>

                {phase === "revealing" ? (
                  <p className="mt-4 text-lg italic text-plum-300">
                    Revelando las cartas sobre el tapete…
                  </p>
                ) : (
                  activeSynthesisResult && (
                    <div className="deal-in mt-4 space-y-5">
                      <p className="text-lg leading-relaxed text-ivory sm:text-xl">
                        {activeSynthesisResult.synthesis}
                      </p>

                      {/* Alquimia elemental + Consejo y Pregunta espejo */}
                      <div className="grid gap-4 border-t border-gold-700/25 pt-5 sm:grid-cols-2">
                        <div>
                          <p className="font-display text-xs font-bold tracking-[0.16em] text-gold-400">
                            Alquimia en la mesa
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs italic text-gold-300">
                            {elementalAlchemy.map(([elem, cnt]) => (
                              <span
                                key={elem}
                                className="rounded-md border border-gold-700/40 bg-night-950/70 px-2 py-0.5"
                              >
                                {elem}: {cnt}/{targetCount}
                              </span>
                            ))}
                          </div>
                          <p className="mt-2 text-base italic leading-relaxed text-parch">
                            {activeSynthesisResult.alchemyNote}
                          </p>
                        </div>
                        <div>
                          <p className="font-display text-xs font-bold tracking-[0.16em] text-gold-400">
                            Consejo y pregunta espejo
                          </p>
                          <p className="mt-1.5 text-base leading-relaxed text-ivory">
                            {activeSynthesisResult.actionAdvice}
                          </p>
                          <p className="mt-1.5 text-base italic text-gold-300">
                            {activeSynthesisResult.mirrorPrompt}
                          </p>
                        </div>
                      </div>

                      {/* Desglose simbólico de cada carta extraída */}
                      <div className="divide-y divide-gold-700/20 border-t border-gold-700/25 pt-2">
                        {drawn.map((d, i) => {
                          const eso = getCardEsotericProfile(d.card);
                          return (
                            <div
                              key={`${d.card.id}-${i}`}
                              className="flex flex-col gap-2 py-4 sm:flex-row sm:items-start sm:justify-between"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-x-2 text-xs">
                                  <span className="font-display font-bold tracking-[0.16em] text-gold-300">
                                    {activeSchema.positions[i]} — {d.card.name}
                                    {d.reversed ? " (Invertida)" : ""}
                                  </span>
                                  <span aria-hidden="true" className="text-plum-400">·</span>
                                  <span className="italic text-gold-400/90">{eso.correspondence}</span>
                                </div>
                                <p className="mt-1.5 italic leading-relaxed text-parch">
                                  {d.card.description}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  focusCardInCodex(d.card.id);
                                  document
                                    .getElementById("mazo")
                                    ?.scrollIntoView({ behavior: "smooth" });
                                }}
                                className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 self-start whitespace-nowrap text-xs font-semibold text-gold-400 underline decoration-gold-700/50 underline-offset-4 hover:text-gold-200"
                              >
                                <BookOpen className="h-3.5 w-3.5" />
                                Estudiar carta
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )
                )}
              </div>

              {phase === "done" && completedReading && (
                <div className="deal-in space-y-5">
                  {/* Bloque íntimo de nota para el Diario Lunar + sincronización opcional */}
                  <div className="rounded-2xl border border-gold-700/35 bg-night-900/65 p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-display text-xs font-bold tracking-[0.16em] text-gold-400">
                        Guardada en Mi Diario Lunar
                      </p>
                      <a
                        href="#diario"
                        className="text-sm italic text-gold-300 underline decoration-gold-600/50 underline-offset-4 hover:text-gold-200"
                      >
                        Abrir mi diario →
                      </a>
                    </div>

                    <div className="mt-3">
                      <label htmlFor="reading-personal-note" className="sr-only">
                        Añade una reflexión personal a esta tirada
                      </label>
                      <input
                        id="reading-personal-note"
                        value={personalNotes}
                        onChange={(e) => setPersonalNotes(e.target.value)}
                        placeholder="Escribe qué te resuena de esta lectura para conservarlo en tu Diario…"
                        className="min-h-[46px] w-full rounded-xl border border-gold-700/45 bg-night-950/85 px-3.5 py-2.5 text-base text-ivory placeholder:italic placeholder:text-plum-400 focus:border-gold-400 focus:outline-none"
                      />
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        disabled={isExporting}
                        onClick={() =>
                          requestExportReadingToSheet(completedReading)
                        }
                        className="min-h-[42px] shrink-0 whitespace-nowrap rounded-xl border border-gold-500/55 px-4 py-2 font-display text-xs font-semibold tracking-wider text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950 disabled:opacity-60"
                      >
                        {isExporting
                          ? "Sincronizando…"
                          : currentReceipt
                          ? "✓ Sincronizada en Sheets"
                          : "Respaldar en Google Sheets"}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const mdLines = [
                            `# ${completedReading.spreadLabel} · Arcana`,
                            `ID: ${completedReading.id}`,
                            `Fecha: ${completedReading.displayDate}`,
                            `Fase lunar: ${completedReading.moonPhaseName}`,
                            `Pregunta: ${completedReading.question}`,
                            ``,
                            `## Síntesis del Oráculo`,
                            completedReading.synthesis,
                            ``,
                            `## Cartas reveladas`,
                            ...completedReading.cards.map(
                              (c) =>
                                `- **${c.position} — ${c.card.name}${
                                  c.reversed ? " (Invertida)" : " (Al derecho)"
                                }**: ${c.card.description}`
                            ),
                            ...(completedReading.personalNotes
                              ? [
                                  ``,
                                  `## Notas personales`,
                                  completedReading.personalNotes,
                                ]
                              : []),
                            ``,
                          ].join("\n");
                          requestSaveManuscriptToDrive({
                            name: `Tirada Arcana · ${new Date()
                              .toISOString()
                              .slice(0, 10)} (${completedReading.id})`,
                            content: mdLines,
                            asGoogleDoc: true,
                          });
                        }}
                        className="min-h-[42px] shrink-0 whitespace-nowrap rounded-xl border border-gold-700/55 px-4 py-2 font-display text-xs font-semibold tracking-wider text-parch transition-colors hover:border-gold-400 hover:text-gold-300"
                      >
                        Guardar pergamino en Drive
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <button
                      type="button"
                      onClick={startShuffle}
                      className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-gold-500/60 px-6 py-2.5 font-display text-xs font-semibold tracking-[0.16em] text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
                    >
                      ↺ Realizar nueva tirada
                    </button>
                    <a
                      href="#reserva"
                      className="group inline-flex min-h-[44px] items-center justify-center gap-2 text-center text-lg italic text-gold-300 transition-colors hover:text-gold-200"
                    >
                      ¿Quieres profundizar con una sesión en directo? Ver sesiones privadas
                      <span className="transition-transform duration-200 group-hover:translate-x-1">
                        →
                      </span>
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
