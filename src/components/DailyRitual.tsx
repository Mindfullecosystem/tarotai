import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Compass, Mic, RefreshCw, Share2, Sparkles } from "lucide-react";
import { cardOfTheDay, shuffle } from "../data/tarot";
import { AUTHOR_CARD_IDS } from "../data/customCards";
import { useWorkspace } from "../context/WorkspaceContext";
import { useCustomDeck } from "../context/CustomDeckContext";
import { useStardust } from "../context/StardustContext";
import { getCardEsotericProfile } from "../lib/spreadReading";
import {
  buildCompletedDailyCardReading,
  buildCustomNoteReading,
} from "../services/readingSheetExportService";
import {
  buildHorizonCacheKey,
  composeDeterministicDailyHorizon,
  extractPulledCardsHistory,
  formatLocalDateIso,
  ZODIAC_SIGNS,
  type DailyHorizonReading,
  type ZodiacSignId,
} from "../lib/dailyHorizon";
import CardBack from "./CardBack";
import CardFace from "./CardFace";
import MoonPhase from "./MoonPhase";
import Reveal, { GoldRule } from "./Reveal";
import BirthCardModal from "./BirthCardModal";

const SIGN_STORAGE_KEY = "arcana_horizon_sign_v1";
const CACHE_STORAGE_PREFIX = "arcana_horizon_cache_v1:";
const DAILY_FLIP_STORAGE_PREFIX = "arcana_daily_flipped_v1:";

export default function DailyRitual() {
  const todayIso = useMemo(() => formatLocalDateIso(new Date()), []);
  const [flipped, setFlipped] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem(DAILY_FLIP_STORAGE_PREFIX + todayIso) === "1";
    } catch {
      return false;
    }
  });
  const [savedNotice, setSavedNotice] = useState(false);
  const [isBirthModalOpen, setIsBirthModalOpen] = useState(false);
  const [confirmClearTrail, setConfirmClearTrail] = useState(false);
  const dailyCardBtnRef = useRef<HTMLButtonElement | null>(null);
  const { burstFromClick, burstAtElement } = useStardust();

  const toggleFlipped = (next?: boolean) => {
    setFlipped((prev) => {
      const value = typeof next === "boolean" ? next : !prev;
      try {
        window.localStorage.setItem(
          DAILY_FLIP_STORAGE_PREFIX + todayIso,
          value ? "1" : "0"
        );
      } catch {
        // ignore
      }
      return value;
    });
  };

  const { resolveCard, resolvedDeck, deckMode, openVoiceOracle, focusCardInCodex } =
    useCustomDeck();

  const {
    sessionReadings,
    clearedRevision,
    sheetRows,
    upsertSessionReading,
    clearSessionReadings,
  } = useWorkspace();

  useEffect(() => {
    if (clearedRevision > 0) {
      setFlipped(false);
    }
  }, [clearedRevision]);

  const baseCard = useMemo(() => cardOfTheDay(), []);
  const dailyCard = useMemo(
    () => resolveCard(baseCard),
    [baseCard, resolveCard]
  );

  const dailyReadingRecord = useMemo(
    () => buildCompletedDailyCardReading({ card: dailyCard }),
    [dailyCard]
  );

  useEffect(() => {
    if (flipped) {
      upsertSessionReading(dailyReadingRecord);
    }
  }, [flipped, dailyReadingRecord, upsertSessionReading]);

  const dailyEsoteric = useMemo(
    () => getCardEsotericProfile(dailyCard),
    [dailyCard]
  );
  const [copiedAugury, setCopiedAugury] = useState(false);

  const handleCopyAugury = async () => {
    const text = [
      `✦ Augurio del Día · Arcana (${activeReading.formattedDate})`,
      `Carta del Día: ${dailyCard.name} (${dailyEsoteric.correspondence})`,
      `Clima: Sol en ${activeReading.solarSign.name} · ${activeReading.moonPhaseName} · Elemento ${activeReading.dominantElement}`,
      `Horizonte: ${activeReading.headline}`,
      `Consejo: ${activeReading.horoscope}`,
      `Gesto: ${activeReading.ritualAction}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedAugury(true);
      window.setTimeout(() => setCopiedAugury(false), 2400);
    } catch {
      // ignore clipboard error
    }
  };

  const [selectedSign, setSelectedSign] = useState<ZodiacSignId | "auto">(() => {
    if (typeof window === "undefined") return "auto";
    try {
      const saved = window.localStorage.getItem(SIGN_STORAGE_KEY);
      if (saved && ZODIAC_SIGNS.some((z) => z.id === saved)) {
        return saved as ZodiacSignId;
      }
    } catch {
      // ignore
    }
    return "auto";
  });

  const handleSignChange = (next: ZodiacSignId | "auto") => {
    setSelectedSign(next);
    try {
      window.localStorage.setItem(SIGN_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  // todayIso initialized at top of component for daily persistence

  const pulledCards = useMemo(
    () =>
      extractPulledCardsHistory({
        sessionReadings,
        sheetRows,
        deck: resolvedDeck,
        maxCards: 4,
        preferDeckNames: true,
      }),
    [resolvedDeck, sessionReadings, sheetRows]
  );

  const requestPayload = useMemo(
    () => ({
      dateIso: todayIso,
      zodiacSignId: selectedSign,
      pulledCards,
    }),
    [pulledCards, selectedSign, todayIso]
  );

  const cacheKey = useMemo(
    () => buildHorizonCacheKey(requestPayload, deckMode),
    [deckMode, requestPayload]
  );

  const fallbackReading = useMemo(
    () => composeDeterministicDailyHorizon(requestPayload),
    [requestPayload]
  );

  const [reading, setReading] = useState<DailyHorizonReading | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const latestPayloadRef = useRef(requestPayload);
  latestPayloadRef.current = requestPayload;
  const lastFetchedCacheKeyRef = useRef<string | null>(null);

  const fetchHorizon = useCallback(
    async (opts?: { bypassCache?: boolean }) => {
      const activeKey = cacheKey;
      const activePayload = latestPayloadRef.current;

      if (!opts?.bypassCache && typeof window !== "undefined") {
        try {
          const cached = window.sessionStorage.getItem(
            CACHE_STORAGE_PREFIX + activeKey
          );
          if (cached) {
            const parsed = JSON.parse(cached) as DailyHorizonReading;
            lastFetchedCacheKeyRef.current = activeKey;
            setReading(parsed);
            setErrorMsg(null);
            setLoading(false);
            return;
          }
        } catch {
          // ignore
        }
      }

      if (!opts?.bypassCache && lastFetchedCacheKeyRef.current === activeKey) {
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      lastFetchedCacheKeyRef.current = activeKey;

      setLoading(true);
      setErrorMsg(null);

      try {
        const res = await fetch("/api/daily-horizon", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(activePayload),
          signal: controller.signal,
        });

        const data = (await res.json()) as DailyHorizonReading & {
          error?: string;
        };

        if (!res.ok) {
          throw new Error(
            data.error ||
              "No fue posible sincronizar el Horizonte Diario con el servidor."
          );
        }

        setReading(data);
        try {
          window.sessionStorage.setItem(
            CACHE_STORAGE_PREFIX + activeKey,
            JSON.stringify(data)
          );
        } catch {
          // ignore
        }
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") {
          lastFetchedCacheKeyRef.current = null;
          return;
        }
        const message =
          err instanceof Error
            ? err.message
            : "Error al consultar el Horizonte Diario.";
        setErrorMsg(message);
        setReading(composeDeterministicDailyHorizon(activePayload));
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    },
    [cacheKey]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchHorizon();
    }, 120);
    return () => {
      window.clearTimeout(timer);
    };
  }, [fetchHorizon]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const handleDrawSeedCard = () => {
    const illustratedSet = new Set(AUTHOR_CARD_IDS);
    const existingIds = new Set(pulledCards.map((c) => c.cardId));
    const preferredPool = resolvedDeck.filter(
      (c) => illustratedSet.has(c.id) && !existingIds.has(c.id)
    );
    const fallbackPool = resolvedDeck.filter((c) => !existingIds.has(c.id));
    const chosen = shuffle(
      preferredPool.length > 0
        ? preferredPool
        : fallbackPool.length > 0
        ? fallbackPool
        : resolvedDeck
    )[0];
    if (!chosen) return;
    const seedEntry = buildCompletedDailyCardReading({
      card: chosen,
      personalNotes: "Carta guía extraída en el Ritual del Día",
    });
    upsertSessionReading({
      ...seedEntry,
      id: `HOR-${Date.now().toString(36).toUpperCase()}-${chosen.id.toUpperCase()}`,
      spreadLabel: "Carta guía · Ritual del Día",
    });
  };

  const activeReading = reading ?? fallbackReading;

  const handleSaveHorizonToJournal = () => {
    const base = buildCustomNoteReading({
      question: `Ritual del Día · ${activeReading.activeSign.name} (${activeReading.formattedDate})`,
      cardsText:
        activeReading.referencedCards.join(", ") || dailyCard.name,
      notes: `${activeReading.headline} — ${activeReading.horoscope} Eco del mazo: ${activeReading.cardEcho} Gesto: ${activeReading.ritualAction}`,
    });
    upsertSessionReading({
      ...base,
      id: `HORIZONTE-${activeReading.dateIso}-${activeReading.activeSign.id.toUpperCase()}`,
      spreadLabel: "Horizonte Diario",
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2600);
  };

  return (
    <section
      id="ritual"
      aria-labelledby="daily-ritual-heading"
      className="relative scroll-mt-20 border-y border-gold-700/20 bg-night-900/55 py-16 sm:py-24"
    >
      {/* Anclas de compatibilidad para enlaces directos */}
      <span id="dia" className="absolute -top-16" aria-hidden="true" />
      <span id="horizonte" className="absolute -top-16" aria-hidden="true" />

      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_75%_50%_at_50%_0%,rgba(217,179,108,0.08),transparent_65%)]" />

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="font-display text-xs font-semibold tracking-[0.2em] text-gold-400">
                01. El Ritual de Hoy
              </p>
              <h2
                id="daily-ritual-heading"
                className="mt-2 font-display text-3xl font-bold text-ivory [text-wrap:balance] sm:text-4xl"
              >
                Tu carta del amanecer y el pulso astral del día
              </h2>
              <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-base italic text-plum-300 tabular-nums">
                <span className="capitalize text-parch">
                  {activeReading.formattedDate}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Sol en {activeReading.solarSign.name}{" "}
                  {activeReading.solarSign.symbol}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <MoonPhase size={15} dateIso={todayIso} />
                  {activeReading.moonPhaseName} (
                  {activeReading.moonIlluminationPct}%)
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-gold-300">
                  Elemento {activeReading.dominantElement}
                </span>
              </div>
            </div>

            <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
              <div className="flex w-full items-center gap-2 sm:w-auto">
                <div className="w-full sm:min-w-[230px]">
                  <select
                    id="horizon-zodiac-select"
                    value={selectedSign}
                    onChange={(e) =>
                      handleSignChange(e.target.value as ZodiacSignId | "auto")
                    }
                    className="min-h-[44px] w-full rounded-xl border border-gold-700/50 bg-night-950/90 px-3.5 py-2 text-base text-ivory focus:border-gold-400 focus:outline-none"
                    aria-label="Sintonizar con tu signo zodiacal"
                  >
                    <option value="auto">
                      Tránsito colectivo ({activeReading.solarSign.name})
                    </option>
                    {ZODIAC_SIGNS.map((sign) => (
                      <option key={sign.id} value={sign.id}>
                        {sign.symbol} {sign.name} ({sign.dateRangeLabel})
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => void fetchHorizon({ bypassCache: true })}
                  disabled={loading}
                  title="Actualizar tránsito astral"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-gold-700/50 bg-night-950/80 text-gold-300 transition-colors hover:border-gold-400 hover:text-ivory disabled:opacity-50"
                  aria-label="Actualizar horizonte astral"
                >
                  <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin text-gold-400" : ""}`} aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsBirthModalOpen(true)}
                className="inline-flex min-h-[44px] items-center self-start text-sm italic text-gold-400 underline decoration-gold-600/40 underline-offset-4 transition-colors hover:text-gold-200 sm:self-end"
              >
                ✦ Descubre tu Arcano Natal personal
              </button>
            </div>
          </div>
        </Reveal>

        {errorMsg && (
          <div
            role="alert"
            className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-400/40 bg-night-950/90 px-4 py-3 text-base text-rose-400"
          >
            <span>
              Canal astral ocupado: mostrando síntesis local de respaldo.
            </span>
            <button
              type="button"
              onClick={() => void fetchHorizon({ bypassCache: true })}
              className="min-h-[44px] shrink-0 whitespace-nowrap rounded-lg border border-rose-400/50 px-3.5 py-2 font-display text-xs font-semibold text-ivory hover:bg-rose-400/20"
            >
              Reintentar
            </button>
          </div>
        )}

        {/* Diseño asimétrico equilibrado en 2 columnas: Carta del Día + Horizonte Diario */}
        <div className="mt-10 grid grid-cols-1 items-stretch gap-8 lg:grid-cols-[0.88fr_1.12fr]">
          {/* Columna izquierda: La Carta del Día interactiva */}
          <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-gold-700/40 bg-night-950/75 p-6 sm:p-8">
            <div className="flex flex-col items-center text-center">
              <p className="font-display text-xs font-semibold tracking-[0.2em] text-gold-400">
                La Carta del Día
              </p>

              <div className="relative mt-5 flex items-center justify-center">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute h-56 w-44 rounded-full bg-gold-500/15 blur-2xl"
                />
                <button
                  ref={dailyCardBtnRef}
                  type="button"
                  onClick={(e) => {
                    burstFromClick(e, "reveal");
                    toggleFlipped();
                  }}
                  aria-pressed={flipped}
                  className={`card3d relative aspect-[2/3] w-44 cursor-pointer sm:w-52 ${
                    flipped ? "flipped" : ""
                  }`}
                  aria-label={
                    flipped
                      ? `Carta del día: ${dailyCard.name}. Pulsa para voltear`
                      : "Revelar la carta del día"
                  }
                >
                  <div className="card3d-inner">
                    <div className="card3d-face floaty">
                      <CardBack className="arcana-card-shadow h-full w-full rounded-[14px]" />
                    </div>
                    <div className="card3d-face card3d-front">
                      <CardFace
                        card={dailyCard}
                        className="pulse-glow h-full w-full rounded-[14px]"
                      />
                    </div>
                  </div>
                </button>
              </div>

              {!flipped ? (
                <div className="mt-6 max-w-sm">
                  <p className="text-lg italic leading-relaxed text-parch">
                    Cada mañana un arcano custodia el umbral del día. Tócalo
                    para voltearlo e integrarlo automáticamente en tu lectura
                    astral.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      burstAtElement(dailyCardBtnRef.current, "reveal");
                      toggleFlipped(true);
                    }}
                    className="mt-5 inline-flex min-h-[46px] shrink-0 items-center justify-center whitespace-nowrap rounded-xl bg-gold-500 px-5 py-2.5 font-display text-xs font-bold tracking-wider text-night-950 transition-colors hover:bg-gold-400"
                  >
                    Revelar la carta de hoy
                  </button>
                </div>
              ) : (
                <div className="deal-in mt-5 w-full text-left">
                  <div className="border-t border-gold-700/30 pt-4 text-center">
                    <p className="text-xs italic text-gold-400">
                      <span>{dailyEsoteric.correspondence}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{dailyEsoteric.elementLabel}</span>
                    </p>
                    <h3 className="mt-1 font-display text-2xl font-bold text-gold-300">
                      {dailyCard.name}
                    </h3>
                    <p className="mt-1 text-sm italic text-gold-400">
                      {dailyCard.upright.join(" · ")}
                    </p>
                  </div>
                  <p className="mt-3 text-base italic leading-relaxed text-parch sm:text-lg">
                    {dailyCard.description}
                  </p>
                  <p className="mt-2.5 rounded-xl border border-gold-700/30 bg-night-900/65 px-3.5 py-2.5 text-sm italic leading-relaxed text-gold-200">
                    <strong className="not-italic text-gold-400">
                      Clave del día:{" "}
                    </strong>
                    {dailyEsoteric.soulMeaning}
                  </p>

                  <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        openVoiceOracle({
                          title: `Augurio del día · ${dailyCard.name}`,
                          singleCard: dailyCard,
                        })
                      }
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-gold-500 px-5 py-2 font-display text-xs font-bold tracking-wider text-night-950 shadow-md shadow-gold-500/15 transition-all hover:bg-gold-400 active:scale-[0.98]"
                    >
                      <Mic className="h-3.5 w-3.5" />
                      Escuchar consejo
                    </button>

                    <div className="flex flex-wrap items-center justify-center gap-3 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          focusCardInCodex(dailyCard.id);
                          document
                            .getElementById("mazo")
                            ?.scrollIntoView({ behavior: "smooth" });
                        }}
                        className="inline-flex min-h-[44px] items-center gap-1.5 px-2 py-1.5 text-gold-400 transition-colors hover:text-gold-200"
                      >
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Ficha en Códice</span>
                      </button>

                      <span className="text-gold-700/60" aria-hidden="true">·</span>

                      <button
                        type="button"
                        onClick={handleCopyAugury}
                        className="inline-flex min-h-[44px] items-center gap-1.5 px-2 py-1.5 text-parch transition-colors hover:text-gold-200"
                        title="Copiar texto del augurio diario para compartir o meditar"
                      >
                        <Share2 className="h-3.5 w-3.5 text-gold-400" aria-hidden="true" />
                        <span>{copiedAugury ? "¡Copiado!" : "Compartir augurio"}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div
              aria-live="polite"
              className="mt-6 border-t border-gold-700/25 pt-4 text-center text-sm italic text-plum-300"
            >
              {flipped
                ? "Guardada automáticamente en tu Diario Lunar de hoy."
                : "Al revelarla, su energía afinará tu Horizonte Diario."}
            </div>
          </div>

          {/* Columna derecha: Horizonte Diario + Estela compacta */}
          <div
            aria-busy={loading}
            className="flex min-w-0 flex-col justify-between rounded-2xl border border-gold-700/40 bg-night-950/55 p-6 sm:p-8"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm italic text-plum-300">
                <span>
                  {activeReading.isPersonalSign
                    ? `Horizonte para ${activeReading.activeSign.symbol} ${activeReading.activeSign.name} · Regente ${activeReading.activeSign.rulingBody}`
                    : `Clima astral colectivo · ${activeReading.solarSign.symbol} ${activeReading.solarSign.name}`}
                </span>
                <span className="tabular-nums text-gold-400">
                  {loading
                    ? "Sintonizando…"
                    : pulledCards.length === 0
                    ? "En espera de tu primera carta"
                    : `${pulledCards.length} carta${
                        pulledCards.length === 1 ? "" : "s"
                      } en tu estela`}
                </span>
              </div>

              <h3 className="mt-3 font-display text-2xl font-bold leading-snug text-ivory [text-wrap:balance] sm:text-3xl">
                {activeReading.headline}
              </h3>

              <p className="mt-4 text-lg leading-relaxed text-parch sm:text-xl">
                {activeReading.horoscope}
              </p>

              <div className="mt-6 space-y-5 border-t border-gold-700/25 pt-5">
                <div>
                  <h4 className="font-display text-xs font-bold tracking-[0.16em] text-gold-400">
                    Cómo dialogan tus cartas hoy
                  </h4>
                  <p className="mt-1.5 text-base italic leading-relaxed text-ivory sm:text-lg">
                    {activeReading.cardEcho}
                  </p>
                </div>

                <div className="grid gap-5 border-t border-gold-700/20 pt-5 sm:grid-cols-2">
                  <div>
                    <h4 className="font-display text-xs font-bold tracking-[0.16em] text-gold-400">
                      Terreno propicio
                    </h4>
                    <p className="mt-1.5 text-base leading-relaxed text-parch">
                      {activeReading.favorableFocus}
                    </p>
                  </div>
                  <div>
                    <h4 className="font-display text-xs font-bold tracking-[0.16em] text-gold-400">
                      Gesto sencillo para hoy
                    </h4>
                    <p className="mt-1.5 text-base italic leading-relaxed text-parch">
                      {activeReading.ritualAction}
                    </p>
                  </div>
                </div>
              </div>

              {/* Estela compacta horizontal de cartas extraídas */}
              <div className="mt-6 border-t border-gold-700/25 pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display text-xs font-bold tracking-[0.16em] text-plum-300">
                    Tu estela reciente
                  </span>
                  <div className="flex flex-wrap items-center gap-3 text-sm italic">
                    <button
                      type="button"
                      onClick={handleDrawSeedCard}
                      className="inline-flex min-h-[44px] items-center gap-1.5 text-gold-300 underline decoration-gold-600/50 underline-offset-4 hover:text-gold-200"
                    >
                      <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                      Sacar carta guía extra
                    </button>
                    {sessionReadings.length > 0 && (
                      confirmClearTrail ? (
                        <span className="inline-flex items-center gap-2 text-xs not-italic">
                          <span className="text-rose-400">¿Limpiar historial?</span>
                          <button
                            type="button"
                            onClick={() => {
                              clearSessionReadings();
                              setConfirmClearTrail(false);
                            }}
                            className="min-h-[36px] rounded-md border border-rose-500/60 bg-rose-500/15 px-2.5 py-1 font-display font-bold text-rose-300 hover:bg-rose-500 hover:text-night-950"
                          >
                            Sí, borrar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmClearTrail(false)}
                            className="min-h-[36px] px-2 py-1 text-plum-300 underline underline-offset-4 hover:text-ivory"
                          >
                            No
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmClearTrail(true)}
                          className="min-h-[44px] text-plum-400 underline decoration-plum-500/40 underline-offset-4 hover:text-rose-400"
                        >
                          Limpiar estela
                        </button>
                      )
                    )}
                  </div>
                </div>

                {pulledCards.length === 0 ? (
                  <p className="mt-2 text-sm italic text-plum-300">
                    Voltea la Carta del Día a tu izquierda o realiza una tirada
                    debajo para tejer aquí tu estela personal.
                  </p>
                ) : (
                  <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {pulledCards.map((item) => {
                      const fullCard =
                        resolvedDeck.find((c) => c.id === item.cardId) ??
                        resolvedDeck[0];
                      return (
                        <div
                          key={item.cardId}
                          className="flex items-center gap-3 rounded-xl border border-gold-700/25 bg-night-900/60 p-2.5"
                        >
                          <div
                            className={`w-9 shrink-0 ${
                              item.reversed ? "rotate-180" : ""
                            }`}
                          >
                            <CardFace
                              card={fullCard}
                              className="aspect-[2/3] w-full rounded"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-display text-xs font-bold text-ivory">
                              {item.name}
                            </p>
                            <p className="truncate text-xs italic text-plum-300">
                              {item.position} ·{" "}
                              {item.reversed ? "Invertida" : "Al derecho"}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Acciones limpias del ritual: 1 CTA principal y acción secundaria discreta */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-gold-700/25 pt-5">
              <button
                type="button"
                onClick={() =>
                  openVoiceOracle({
                    title: `Ritual del Día · ${activeReading.activeSign.name}`,
                    question: `¿Cómo integrar mi Horizonte Diario de hoy (${activeReading.headline})?`,
                    singleCard: flipped ? dailyCard : undefined,
                    extraNotes: `Horóscopo (${activeReading.formattedDate}): ${activeReading.horoscope}\nEco de cartas: ${activeReading.cardEcho}`,
                  })
                }
                className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-gold-500 px-5 py-2 font-display text-xs font-bold tracking-wider text-night-950 shadow-md shadow-gold-500/15 transition-all hover:bg-gold-400 active:scale-[0.98]"
              >
                <Mic className="h-4 w-4" aria-hidden="true" />
                Profundizar por Voz
              </button>

              <button
                type="button"
                onClick={handleSaveHorizonToJournal}
                className="inline-flex min-h-[44px] items-center gap-1.5 px-2 py-2 text-xs font-medium text-gold-400/90 transition-colors hover:text-gold-200"
              >
                {savedNotice
                  ? "✓ Guardado en Mi Diario"
                  : "Guardar en Mi Diario Lunar →"}
              </button>
            </div>
          </div>
        </div>

        <Reveal className="mt-14">
          <GoldRule />
        </Reveal>
      </div>

      <BirthCardModal
        isOpen={isBirthModalOpen}
        onClose={() => setIsBirthModalOpen(false)}
      />
    </section>
  );
}
