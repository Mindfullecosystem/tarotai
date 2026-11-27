import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Check,
  Cloud,
  Copy,
  Download,
  Gamepad2,
  MessageCircle,
  Mic,
  Share2,
  Sparkles,
} from "lucide-react";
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
import {
  generateWhatsAppShareUrl,
  shareOrDownloadStoryImage,
} from "../lib/shareStoryCard";
import { useWorkspace } from "../context/WorkspaceContext";
import { useCustomDeck } from "../context/CustomDeckContext";
import { useAccess } from "../context/AccessContext";
import { useStardust } from "../context/StardustContext";
import {
  ASYNC_READING_PLAN,
  DIGITAL_PASS_PLAN,
  formatEuroPrice,
} from "../lib/accessQuota";
import { buildElenaCheckoutTopic } from "../lib/cycleEvolution";
import {
  buildCompletedThreeCardReading,
  type CompletedTarotReading,
} from "../services/readingSheetExportService";
import {
  formatReadingAsTxt,
  triggerTextFileDownload,
} from "../lib/bookingCalendar";
import CardBack from "./CardBack";
import CardFace from "./CardFace";
import Reveal, { GoldRule } from "./Reveal";

const CATEGORIZED_QUICK_INTENTIONS: Array<{
  icon: string;
  category: string;
  prompt: string;
  spread: SpreadSchemaId;
}> = [
  {
    icon: "💛",
    category: "Amor & Vínculo",
    prompt: "¿Qué necesita nuestro vínculo para crecer desde la calma y la verdad?",
    spread: "amor",
  },
  {
    icon: "💼",
    category: "Trabajo & Rumbo",
    prompt: "¿Hacia qué oportunidad se abre mi sendero si actúo con calma?",
    spread: "tiempo",
  },
  {
    icon: "🌿",
    category: "Sanación Interior",
    prompt: "¿Cómo desbloquear mi energía creativa y llevar mi propósito a tierra?",
    spread: "brujula",
  },
  {
    icon: "✨",
    category: "Consejo del Día",
    prompt: "¿Cuál es la medicina o actitud que mi espíritu necesita escuchar hoy?",
    spread: "consejo",
  },
];

const SUGGESTED_INTENTIONS: Record<SpreadSchemaId, string[]> = {
  tiempo: [
    "¿Cómo evoluciona este ciclo en las próximas semanas?",
    "¿Qué semilla del pasado debo honrar y qué debo soltar?",
    "¿Hacia qué oportunidad se abre mi sendero si actúo con calma?",
  ],
  amor: [
    "¿Qué necesita nuestro vínculo para crecer desde la calma y la verdad?",
    "¿Qué silencios o expectativas no dichas pesan entre los dos?",
    "¿Cómo encontrar armonía sin perderme a mí mismo?",
  ],
  decision: [
    "¿Qué me aporta dar este salto frente a mantener mi rumbo actual?",
    "¿Desde qué miedo o anhelo inconsciente estoy decidiendo?",
    "¿Cuál es el criterio ético que me traerá mayor serenidad?",
  ],
  brujula: [
    "¿Cómo desbloquear mi energía creativa y llevar mi propósito a tierra?",
    "¿Qué contradicción hay hoy entre lo que pienso y lo que siento?",
    "¿Cuál es el primer paso terrenal que debo dar sin aplazar?",
  ],
  consejo: [
    "¿En qué actitud debo apoyarme hoy ante este reto?",
    "¿Qué verdad me niego a ver en este momento?",
    "¿Cuál es la medicina que mi espíritu necesita escuchar hoy?",
  ],
};

type Phase = "idle" | "shuffling" | "cutting" | "picking" | "revealing" | "done";

export default function Reading() {
  const [spreadId, setSpreadId] = useState<SpreadSchemaId>("tiempo");
  const [poolMode, setPoolMode] = useState<DeckPoolMode>("illustrated");
  const [allowReversed, setAllowReversed] = useState<boolean>(true);
  const [showAdvancedSettings, setShowAdvancedSettings] = useState(false);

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
  const [showPassRecovery, setShowPassRecovery] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [recoveryFeedback, setRecoveryFeedback] = useState("");
  const [recoveringPass, setRecoveringPass] = useState(false);
  const [showGoogleSyncOptions, setShowGoogleSyncOptions] = useState(false);

  const timers = useRef<number[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const recordedReadingIdsRef = useRef<Set<string>>(new Set());
  const slotRefs = useRef<Array<HTMLDivElement | null>>([]);
  const { burstFromClick, burstAtElement } = useStardust();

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
    restorePassByEmail,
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
    fetchedReadingIdRef.current = "";
    setLoadingAiReading(false);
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
    fetchedReadingIdRef.current = "";
    setLoadingAiReading(false);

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

  const handleReadingPassRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveringPass(true);
    const res = await restorePassByEmail(recoveryEmail);
    setRecoveringPass(false);
    setRecoveryFeedback(res.message);
  };

  const handleCutDeck = (
    pileIndex: 0 | 1 | 2,
    e?: React.MouseEvent<HTMLButtonElement>
  ) => {
    if (e) burstFromClick(e, "soft");
    const cut = cutDeckThreePiles(shuffledDeck, pileIndex);
    setSpread(cut.slice(0, 12));
    setPhase("picking");
  };

  const handleSkipCut = () => {
    setSpread(shuffledDeck.slice(0, 12));
    setPhase("picking");
  };

  const pickCard = (idx: number, e?: React.MouseEvent<HTMLButtonElement>) => {
    if (phase !== "picking" || pickedIdx.includes(idx)) return;
    if (e) burstFromClick(e, "pick");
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
          later(() => {
            setFlippedCount(i + 1);
            burstAtElement(slotRefs.current[i], "reveal");
          }, 260 + i * 550)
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

  const fetchedReadingIdRef = useRef<string>("");

  // Enriquecer con interpretación en vivo del servidor cuando se revela la tirada
  useEffect(() => {
    if (phase !== "done" || drawn.length !== targetCount || !readingId) return;
    if (fetchedReadingIdRef.current === readingId) return;
    fetchedReadingIdRef.current = readingId;

    let settled = false;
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
        if (data?.synthesis && !controller.signal.aborted) {
          setAiReading(data);
        }
      })
      .catch(() => {
        // Mantenemos la síntesis determinista instantánea
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          settled = true;
          setLoadingAiReading(false);
        }
      });

    return () => {
      controller.abort();
      if (!settled) {
        fetchedReadingIdRef.current = "";
        setLoadingAiReading(false);
      }
    };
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

  const [copiedReading, setCopiedReading] = useState(false);

  const handleCopyReading = async () => {
    if (!activeSynthesisResult) return;
    const alchemyLine = elementalAlchemy
      .map(([elem, cnt]) => `${elem}: ${cnt}/${targetCount}`)
      .join(" · ");

    const cardsDetails = drawn
      .map((d, i) => {
        const eso = getCardEsotericProfile(d.card);
        const orientation = d.reversed ? "Invertida" : "Al derecho";
        return `• ${activeSchema.positions[i]}: ${d.card.name} (${orientation}) — ${eso.correspondence}\n  «${d.card.description}»`;
      })
      .join("\n\n");

    const text = [
      `🔮 Lectura de Tarot en Arcana · ${activeSchema.name}`,
      question ? `Pregunta: «${question}»` : null,
      completedReading
        ? `Fecha: ${completedReading.displayDate} · Luna: ${completedReading.moonPhaseName}`
        : null,
      alchemyLine ? `Alquimia elemental: ${alchemyLine}` : null,
      ``,
      `✦ Síntesis del Oráculo:`,
      `${activeSynthesisResult.headline}`,
      `${activeSynthesisResult.synthesis}`,
      ``,
      `✦ Cartas reveladas:`,
      cardsDetails,
      ``,
      `✦ Consejo y acción:`,
      `${activeSynthesisResult.actionAdvice}`,
      `Pregunta espejo: «${activeSynthesisResult.mirrorPrompt}»`,
      ``,
      typeof window !== "undefined" ? window.location.origin : "https://arcana-tarot.app",
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopiedReading(true);
      window.setTimeout(() => setCopiedReading(false), 2400);
    } catch {
      // ignore
    }
  };

  const [isGeneratingStory, setIsGeneratingStory] = useState(false);
  const [storyFeedbackMsg, setStoryFeedbackMsg] = useState("");

  const handleShareWhatsApp = () => {
    if (!activeSynthesisResult) return;
    const url = generateWhatsAppShareUrl({
      spreadName: activeSchema.name,
      question: question.trim() || undefined,
      drawnCards: drawn,
      headline: activeSynthesisResult.headline,
      synthesis: activeSynthesisResult.synthesis,
      actionAdvice: activeSynthesisResult.actionAdvice,
      originUrl: typeof window !== "undefined" ? window.location.origin : undefined,
    });
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleShareOrDownloadStory = async () => {
    if (!activeSynthesisResult || isGeneratingStory) return;
    setIsGeneratingStory(true);
    setStoryFeedbackMsg("");
    try {
      const res = await shareOrDownloadStoryImage({
        spreadName: activeSchema.name,
        question: question.trim() || undefined,
        drawnCards: drawn,
        headline: activeSynthesisResult.headline,
        synthesis: activeSynthesisResult.synthesis,
        actionAdvice: activeSynthesisResult.actionAdvice,
      });
      if (res.downloaded) {
        setStoryFeedbackMsg("✓ Ficha para Stories descargada (1080x1920)");
        window.setTimeout(() => setStoryFeedbackMsg(""), 3500);
      }
    } catch {
      // Ignorar si el usuario canceló
    } finally {
      setIsGeneratingStory(false);
    }
  };

  const handleDownloadReadingTxt = () => {
    if (!activeSynthesisResult) return;
    const content = formatReadingAsTxt({
      spreadName: activeSchema.name,
      question,
      displayDate: completedReading?.displayDate,
      moonPhaseName: completedReading?.moonPhaseName,
      positions: activeSchema.positions,
      drawnCards: drawn,
      headline: activeSynthesisResult.headline,
      synthesis: activeSynthesisResult.synthesis,
      alchemyNote: activeSynthesisResult.alchemyNote,
      actionAdvice: activeSynthesisResult.actionAdvice,
      mirrorPrompt: activeSynthesisResult.mirrorPrompt,
      personalNotes,
    });
    const stamp = new Date().toISOString().slice(0, 10);
    triggerTextFileDownload(`lectura-arcana-${stamp}.txt`, content);
  };

  return (
    <section id="tirada" className="relative scroll-mt-20 py-16 sm:py-24 md:py-28">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(217,179,108,0.08),transparent_55%)]" />
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="max-w-2xl">
            <p className="font-display text-xs font-semibold tracking-[0.2em] text-gold-400">
              02. La Mesa de Consulta
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold text-ivory [text-wrap:balance] sm:text-4xl md:text-5xl">
              Formula tu pregunta y consulta el oráculo
            </h2>
            <p className="mt-2 text-base italic text-parch/90">
              Elige un tema rápido o escribe tu inquietud para iniciar la lectura.
            </p>
          </div>

          {/* Pregunta + Temas rápidos + Ajustes colapsables */}
          <div className="mt-6 rounded-2xl border border-gold-700/35 bg-night-900/65 p-5 sm:p-6">
            <label
              htmlFor="reading-question"
              className="block font-display text-xs font-bold tracking-[0.16em] text-gold-400"
            >
              Tu pregunta o intención concreta
            </label>

            {/* Chips de Preguntas Rápidas en 1 clic */}
            <div className="mt-2.5 mb-3 flex flex-wrap items-center gap-2">
              {CATEGORIZED_QUICK_INTENTIONS.map((item) => {
                const isActive = question === item.prompt;
                return (
                  <button
                    key={item.category}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => {
                      setQuestion(item.prompt);
                      handleSelectSpread(item.spread);
                    }}
                    className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition-colors ${
                      isActive
                        ? "border-gold-400 bg-gold-500/25 text-gold-200 shadow-sm"
                        : "border-gold-700/40 bg-night-950/70 text-plum-300 hover:border-gold-500/70 hover:text-ivory"
                    }`}
                  >
                    <span aria-hidden="true">{item.icon}</span>
                    <span className="font-semibold">{item.category}</span>
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <input
                id="reading-question"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={`Ej. ${activeSchema.sampleQuestion}`}
                className="min-h-[48px] w-full rounded-xl border border-gold-700/50 bg-night-950/90 px-4 py-2.5 text-base text-ivory placeholder:italic placeholder:text-plum-400 focus:border-gold-400 focus:outline-none"
              />
            </div>

            {/* Enlace discreto para desplegar ajustes avanzados sin abrumar */}
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-gold-700/20 pt-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs italic text-plum-300">
                  <span className="font-medium not-italic text-gold-300">{activeSchema.name}</span>
                  <span aria-hidden="true">·</span>
                  <span>{poolMode === "illustrated" ? `${customizedCount} cartas ilustradas` : "78 cartas"}</span>
                  <span aria-hidden="true">·</span>
                  <span>{allowReversed ? "Invertidas: Sí" : "Solo al derecho"}</span>
                </div>
                <p className="mt-1 text-sm italic text-parch/85">
                  {activeSchema.subtitle}
                </p>
              </div>

              <button
                type="button"
                aria-expanded={showAdvancedSettings}
                aria-controls="reading-advanced-settings"
                onClick={() => setShowAdvancedSettings((v) => !v)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-gold-700/40 bg-night-950/60 px-3.5 py-1.5 text-xs font-semibold text-gold-300 transition-colors hover:border-gold-500 hover:text-gold-200"
              >
                <span>Ajustes de tirada</span>
                <span className="text-xs" aria-hidden="true">{showAdvancedSettings ? "▲" : "▼"}</span>
              </button>
            </div>

            {/* Panel plegable de ajustes técnicos */}
            {showAdvancedSettings && (
              <div
                id="reading-advanced-settings"
                className="mt-4 space-y-4 rounded-xl border border-gold-600/30 bg-night-950/80 p-4"
              >
                <div>
                  <p className="mb-2 font-display text-xs font-bold uppercase tracking-[0.16em] text-gold-400">
                    Esquema de tirada:
                  </p>
                  <div
                    className="flex flex-wrap gap-2"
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
                          className={`min-h-[44px] whitespace-nowrap rounded-lg border px-3 py-1.5 font-display text-xs font-semibold tracking-wider transition-colors ${
                            isSelected
                              ? "border-gold-400 bg-gold-500 font-bold text-night-950"
                              : "border-gold-700/45 bg-night-900/75 text-parch hover:border-gold-500/70 hover:text-gold-300"
                          }`}
                        >
                          {schema.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-sm italic text-parch/90">
                    {activeSchema.subtitle} · <span className="text-gold-300">{spreadAccess.statusText}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 border-t border-gold-700/20 pt-3">
                  <div>
                    <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-plum-300">
                      Baraja:
                    </span>
                    <div
                      className="inline-flex rounded-lg border border-gold-700/45 bg-night-900 p-0.5"
                      role="group"
                      aria-label="Selección de baraja"
                    >
                      <button
                        type="button"
                        aria-pressed={poolMode === "illustrated"}
                        onClick={() => setPoolMode("illustrated")}
                        className={`min-h-[40px] rounded-md px-3 py-1 text-xs transition-colors ${
                          poolMode === "illustrated"
                            ? "bg-gold-500 font-semibold text-night-950"
                            : "text-plum-300 hover:text-gold-300"
                        }`}
                      >
                        Ilustradas ({customizedCount})
                      </button>
                      <button
                        type="button"
                        aria-pressed={poolMode === "full"}
                        onClick={() => setPoolMode("full")}
                        className={`min-h-[40px] rounded-md px-3 py-1 text-xs transition-colors ${
                          poolMode === "full"
                            ? "bg-gold-500 font-semibold text-night-950"
                            : "text-plum-300 hover:text-gold-300"
                        }`}
                      >
                        78 cartas
                      </button>
                    </div>
                  </div>

                  <div>
                    <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-plum-300">
                      Orientación:
                    </span>
                    <button
                      type="button"
                      aria-pressed={allowReversed}
                      onClick={() => setAllowReversed((r) => !r)}
                      className={`min-h-[44px] rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        allowReversed
                          ? "border-gold-500/60 bg-night-900 text-gold-300"
                          : "border-gold-700/40 bg-night-900/60 text-plum-300 hover:text-ivory"
                      }`}
                    >
                      {allowReversed ? "Invertidas: Sí" : "Solo al derecho"}
                    </button>
                  </div>
                </div>
              </div>
            )}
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
                  ref={(el) => {
                    slotRefs.current[i] = el;
                  }}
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
                        <button
                          type="button"
                          onClick={(e) => {
                            burstFromClick(e, "soft");
                            document
                              .getElementById(`reading-card-detail-${i}`)
                              ?.scrollIntoView({
                                behavior: "smooth",
                                block: "nearest",
                              });
                          }}
                          aria-label={`Contemplar ${d.card.name} en el desglose de lectura`}
                          className="group block h-full w-full cursor-pointer rounded-xl text-left transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98] sm:rounded-[14px]"
                        >
                          <div
                            className={`h-full w-full ${
                              d.reversed ? "rotate-180" : ""
                            }`}
                          >
                            <CardFace
                              card={d.card}
                              className="arcana-card-shadow h-full w-full rounded-xl transition-shadow duration-200 group-hover:shadow-[0_18px_38px_rgba(217,177,95,0.34)] sm:rounded-[14px]"
                            />
                          </div>
                        </button>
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
                    className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-gold-500 px-6 py-3 text-center font-display text-xs font-bold uppercase leading-snug tracking-[0.16em] text-night-950 transition-colors hover:bg-gold-400 sm:whitespace-nowrap"
                  >
                    Desbloquear 2.ª tirada gratis
                  </button>
                </form>

                {spreadAccess.canSwitchToFreeDailySingle && (
                  <button
                    type="button"
                    onClick={() => handleSelectSpread("consejo")}
                    className="mt-4 min-h-[44px] text-sm italic text-gold-300 underline decoration-gold-600/50 underline-offset-4 hover:text-gold-200"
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
                    : "Has completado tu cortesía profunda de esta lunación"}
                </h3>
                <p className="mt-2.5 text-base italic leading-relaxed text-parch">
                  {spreadAccess.nextResetLabel
                    ? `Tu próxima lectura gratuita se abre en ${spreadAccess.nextResetLabel}. `
                    : ""}
                  Si tu momento vital pide seguir consultando hoy sin límite,
                  activa el Pase Digital de 30 días o encarga una lectura
                  personal grabada por Elena Morales.
                </p>

                <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
                  <button
                    type="button"
                    onClick={() => openCheckout(DIGITAL_PASS_PLAN)}
                    className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-gold-500 px-5 py-3 text-center font-display text-xs font-bold uppercase leading-snug tracking-[0.15em] text-night-950 transition-colors hover:bg-gold-400 sm:whitespace-nowrap"
                  >
                    Pase 30 días ({formatEuroPrice(DIGITAL_PASS_PLAN.price)})
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openCheckout(ASYNC_READING_PLAN, {
                        prefillTopic: question.trim()
                          ? buildElenaCheckoutTopic({ question })
                          : undefined,
                      })
                    }
                    className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-gold-500/60 px-5 py-3 text-center font-display text-xs font-bold uppercase leading-snug tracking-[0.15em] text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950 sm:whitespace-nowrap"
                  >
                    Audio de Elena ({formatEuroPrice(ASYNC_READING_PLAN.price)})
                  </button>
                </div>

                {spreadAccess.canSwitchToFreeDailySingle && (
                  <button
                    type="button"
                    onClick={() => handleSelectSpread("consejo")}
                    className="mt-4 min-h-[44px] text-sm italic text-gold-300 underline decoration-gold-600/50 underline-offset-4 hover:text-gold-200"
                  >
                    Todavía tienes disponible tu Consejo gratuito de 1 carta de hoy →
                  </button>
                )}

                <div className="mt-4 border-t border-gold-700/25 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowPassRecovery((v) => !v)}
                    className="min-h-[40px] text-xs italic text-plum-300 underline decoration-gold-700/40 underline-offset-4 hover:text-gold-300"
                  >
                    ¿Ya activaste tu Pase con tu correo? Recuperar acceso →
                  </button>
                  {showPassRecovery && (
                    <form
                      onSubmit={handleReadingPassRecovery}
                      className="mt-3 flex flex-col gap-2 sm:flex-row"
                      noValidate
                    >
                      <label htmlFor="reading-pass-recover" className="sr-only">
                        Correo de tu Pase Digital
                      </label>
                      <input
                        id="reading-pass-recover"
                        type="email"
                        value={recoveryEmail}
                        onChange={(e) => setRecoveryEmail(e.target.value)}
                        placeholder="tu@correo.com"
                        className="min-h-[44px] flex-1 rounded-xl border border-gold-700/50 bg-night-950/90 px-3.5 py-2 text-sm text-ivory placeholder:italic placeholder:text-plum-400 focus:border-gold-400 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={recoveringPass}
                        className="min-h-[44px] shrink-0 whitespace-nowrap rounded-xl border border-gold-500/60 px-4 py-2 font-display text-xs font-bold tracking-wider text-gold-300 hover:bg-gold-500 hover:text-night-950 disabled:opacity-60"
                      >
                        {recoveringPass ? "Buscando…" : "Recuperar"}
                      </button>
                    </form>
                  )}
                  {recoveryFeedback && (
                    <p className="mt-2 text-xs italic text-gold-200" role="status">
                      {recoveryFeedback}
                    </p>
                  )}
                </div>
              </div>
            )}

          {phase === "shuffling" && (
            <div
              className="flex flex-col items-center gap-4 py-6 text-center"
              role="status"
              aria-live="polite"
            >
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
              <div className="mt-5 grid grid-cols-3 gap-2 sm:gap-6">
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
                    onClick={(e) => handleCutDeck(pileIdx, e)}
                    className="group flex min-h-[44px] flex-col items-center gap-1.5 rounded-xl border border-gold-700/40 bg-night-900/70 p-2 transition-transform duration-200 hover:-translate-y-1.5 hover:border-gold-400 active:scale-95 sm:gap-2 sm:p-3"
                  >
                    <div className="relative aspect-[2/3] w-14 xs:w-16 sm:w-24">
                      <CardBack className="absolute inset-0 translate-x-0.5 translate-y-0.5 rounded-lg opacity-60 sm:translate-x-1 sm:translate-y-1" />
                      <CardBack className="arcana-card-shadow relative h-full w-full rounded-lg" />
                    </div>
                    <span className="text-center font-display text-xs font-semibold leading-tight tracking-wider text-parch group-hover:text-gold-300">
                      {label}
                    </span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleSkipCut}
                className="mt-4 inline-flex min-h-[44px] items-center px-3 text-sm italic text-plum-300 underline decoration-gold-700/50 underline-offset-4 hover:text-gold-300"
              >
                Extender directamente sin cortar
              </button>
            </div>
          )}

          {phase === "picking" && (
            <div>
              <p
                aria-live="polite"
                className="mb-5 text-center font-display text-xs font-semibold tracking-[0.2em] text-gold-300 sm:text-sm tabular-nums"
              >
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
                      onClick={(e) => pickCard(idx, e)}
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
                      <CardBack className="arcana-card-shadow h-full w-full rounded-lg transition-shadow duration-200 group-hover:shadow-[0_16px_30px_rgba(217,177,95,0.34)]" />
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
                    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
                      {/* Acción primaria 1: dialogar sobre esta lectura */}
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
                        className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gold-500 px-4 py-2 font-display text-xs font-bold tracking-wider text-night-950 transition-colors hover:bg-gold-400 sm:w-auto"
                      >
                        <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                        Conversar en voz
                      </button>

                      {/* Utilidades discretas */}
                      <button
                        type="button"
                        onClick={handleDownloadReadingTxt}
                        className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-gold-600/50 bg-night-950/80 px-3.5 py-2 font-display text-xs font-semibold tracking-wider text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950 sm:w-auto"
                        title="Descargar lectura completa en archivo de texto sin iniciar sesión"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        Guardar (.txt)
                      </button>

                      <button
                        type="button"
                        onClick={handleCopyReading}
                        className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-gold-700/45 bg-night-950/75 px-3 py-2 font-display text-xs font-semibold tracking-wider text-parch transition-colors hover:border-gold-400 hover:text-gold-300 sm:w-auto"
                      >
                        {copiedReading ? (
                          <>
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            ¡Copiada!
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            Copiar
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleShareOrDownloadStory}
                        disabled={isGeneratingStory}
                        className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-gold-700/45 bg-night-950/75 px-3 py-2 font-display text-xs font-semibold tracking-wider text-parch transition-colors hover:border-gold-400 hover:text-gold-300 disabled:opacity-60 sm:w-auto"
                        title="Crear ficha visual para Instagram Stories o Estados de WhatsApp"
                      >
                        {isGeneratingStory ? (
                          "Creando…"
                        ) : (
                          <>
                            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Stories
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleShareWhatsApp}
                        className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-500/45 bg-emerald-900/35 px-3 py-2 font-display text-xs font-semibold tracking-wider text-emerald-200 transition-colors hover:bg-emerald-700 hover:text-white sm:w-auto"
                        title="Compartir síntesis y cartas por WhatsApp"
                      >
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        WhatsApp
                      </button>
                    </div>
                  )}
                </div>

                {storyFeedbackMsg && (
                  <p className="mt-2 text-xs italic text-gold-300" role="status">
                    {storyFeedbackMsg}
                  </p>
                )}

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
                          const qLower = question.toLowerCase();
                          const isLoveContext =
                            spreadId === "amor" ||
                            /(amor|pareja|vínculo|vinculo|corazón|corazon|afecto)/.test(qLower);
                          const isWorkContext =
                            /(trabajo|empleo|dinero|proyecto|negocio|carrera|vocación|vocacion)/.test(
                              qLower
                            );
                          const lensLabel = isLoveContext
                            ? "En vínculos"
                            : isWorkContext
                            ? "En tu rumbo material"
                            : "En tu proceso";
                          const lensText = isLoveContext
                            ? eso.loveMeaning
                            : isWorkContext
                            ? eso.workMeaning
                            : eso.soulMeaning;
                          return (
                            <div
                              key={`${d.card.id}-${i}`}
                              id={`reading-card-detail-${i}`}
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
                                <p className="mt-1.5 text-sm leading-relaxed text-ivory/90">
                                  <span className="font-display text-xs font-semibold tracking-wider text-gold-400">
                                    {lensLabel}:{" "}
                                  </span>
                                  {lensText}
                                  {d.reversed
                                    ? ` En posición invertida (${d.card.reversed.join(", ").toLowerCase()}), invita a atender primero el bloqueo interno.`
                                    : ""}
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
                                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 self-start whitespace-nowrap px-1 text-xs font-semibold text-gold-400 underline decoration-gold-700/50 underline-offset-4 hover:text-gold-200"
                              >
                                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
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
                        Guardada automáticamente en Mi Diario Lunar
                      </p>
                      <a
                        href="#diario"
                        className="inline-flex min-h-[44px] items-center text-sm italic text-gold-300 underline decoration-gold-600/50 underline-offset-4 hover:text-gold-200"
                      >
                        Abrir mi diario →
                      </a>
                    </div>

                    <div className="mt-2">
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

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-gold-700/20 pt-3">
                      <button
                        type="button"
                        onClick={() => setShowGoogleSyncOptions((v) => !v)}
                        aria-expanded={showGoogleSyncOptions}
                        className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-plum-300 underline decoration-gold-700/40 underline-offset-4 hover:text-gold-300"
                      >
                        <Cloud className="h-3.5 w-3.5 text-gold-400" aria-hidden="true" />
                        <span>
                          {showGoogleSyncOptions
                            ? "Ocultar respaldo en Google"
                            : "Respaldar en Google (opcional)"}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={openGame}
                        className="inline-flex min-h-[40px] items-center gap-1.5 text-xs italic text-plum-300 hover:text-gold-300"
                      >
                        <Gamepad2 className="h-3.5 w-3.5 text-gold-400" aria-hidden="true" />
                        <span>Explorar mesa en Santuario 3D →</span>
                      </button>
                    </div>

                    {showGoogleSyncOptions && (
                      <div className="mt-3 flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          disabled={isExporting}
                          onClick={() =>
                            requestExportReadingToSheet(completedReading)
                          }
                          className="min-h-[44px] shrink-0 whitespace-nowrap rounded-xl border border-gold-500/55 px-4 py-2 font-display text-xs font-semibold tracking-wider text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950 disabled:opacity-60"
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
                          className="min-h-[44px] shrink-0 whitespace-nowrap rounded-xl border border-gold-700/55 px-4 py-2 font-display text-xs font-semibold tracking-wider text-parch transition-colors hover:border-gold-400 hover:text-gold-300"
                        >
                          Guardar pergamino en Drive
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <button
                      type="button"
                      onClick={startShuffle}
                      className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-gold-500/60 px-6 py-2.5 font-display text-xs font-semibold tracking-[0.16em] text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
                    >
                      ↺ Realizar nueva tirada
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        openCheckout(ASYNC_READING_PLAN, {
                          prefillTopic: buildElenaCheckoutTopic({
                            question,
                            spreadLabel: activeSchema.name,
                            cards: drawn.map((d, idx) => ({
                              position: activeSchema.positions[idx] ?? `Carta ${idx + 1}`,
                              card: d.card,
                              reversed: d.reversed,
                            })),
                            personalNotes,
                          }),
                        })
                      }
                      className="group inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-gold-400/65 bg-gold-500/15 px-5 py-2.5 text-center font-display text-xs font-bold tracking-wider text-gold-200 transition-colors hover:bg-gold-500 hover:text-night-950"
                    >
                      Llevar esta tirada a Elena Morales ({formatEuroPrice(ASYNC_READING_PLAN.price)}) →
                    </button>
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
