import { lazy, Suspense, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Copy,
  Download,
  Lock,
  Mic,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import type { TarotCardData } from "../data/tarot";
import { useWorkspace } from "../context/WorkspaceContext";
import { useCustomDeck } from "../context/CustomDeckContext";
import { useAccess } from "../context/AccessContext";
import {
  ASYNC_READING_PLAN,
  DIGITAL_PASS_PLAN,
  formatEuroPrice,
} from "../lib/accessQuota";
import {
  buildElenaCheckoutTopic,
  composeCycleEvolutionReport,
} from "../lib/cycleEvolution";
import { buildCustomNoteReading } from "../services/readingSheetExportService";
import {
  formatGrimoireAsTxt,
  triggerTextFileDownload,
} from "../lib/bookingCalendar";
import CardFace from "./CardFace";
import MoonPhase, { moonPhase } from "./MoonPhase";
import { getLunarPhaseWithArticle } from "../lib/dailyHorizon";
import Reveal, { GoldRule } from "./Reveal";

const WorkspaceVault = lazy(() => import("./WorkspaceVault"));

const ENTRIES_PER_FOLIO = 3;

type GrimoireId = "tiradas" | "dialogos" | "suenos";

function getLunarWritingPrompt(moonName: string): string {
  const lower = moonName.toLowerCase();
  if (lower.includes("nueva")) {
    return "«¿Qué semilla silenciosa deseas plantar en este ciclo antes de que alguien más la nombre?»";
  }
  if (lower.includes("llena")) {
    return "«¿Qué verdad se ha iluminado por completo en los últimos días y pide ser reconocida?»";
  }
  if (lower.includes("menguante")) {
    return "«¿Qué carga, expectativa o ruido mental estás lista para soltar hoy con serenidad?»";
  }
  return "«¿Qué señal, sueño o palabra repetida merece quedar escrita antes de que termine la noche?»";
}

export default function LunarJournal() {
  const {
    isConnected,
    user,
    sessionReadings,
    voiceTranscripts,
    exportReceipts,
    exportingReadingId,
    upsertSessionReading,
    clearSessionReadings,
    requestExportReadingToSheet,
  } = useWorkspace();

  const { resolvedDeck, resolveCard, openVoiceOracle } = useCustomDeck();
  const { hasActivePass, openCheckout } = useAccess();

  const [openGrimoire, setOpenGrimoire] = useState<GrimoireId | null>(null);
  const [openAnimationSeq, setOpenAnimationSeq] = useState(0);
  const [readingPage, setReadingPage] = useState(1);
  const [voicePage, setVoicePage] = useState(1);
  const [showCloudPanel, setShowCloudPanel] = useState(false);
  const cloudPanelRef = useRef<HTMLDivElement | null>(null);
  const bookStageRef = useRef<HTMLDivElement | null>(null);

  const [entryTitle, setEntryTitle] = useState("");
  const [entryBody, setEntryBody] = useState("");
  const [entryError, setEntryError] = useState("");
  const [entrySavedNotice, setEntrySavedNotice] = useState(false);
  const [copiedGrimoire, setCopiedGrimoire] = useState(false);
  const [copiedCycleReport, setCopiedCycleReport] = useState(false);
  const [confirmClearReadings, setConfirmClearReadings] = useState(false);

  const { name: currentMoon } = moonPhase();
  const todayStamp = useMemo(
    () =>
      new Date().toLocaleDateString("es-ES", {
        day: "numeric",
        month: "long",
      }),
    []
  );

  const notesReadings = useMemo(
    () =>
      sessionReadings.filter(
        (r) =>
          r.spreadLabel.toLowerCase().includes("nota") || r.cards.length === 0
      ),
    [sessionReadings]
  );

  const totalReadingPages = Math.max(
    1,
    Math.ceil(sessionReadings.length / ENTRIES_PER_FOLIO)
  );
  const safeReadingPage = Math.min(readingPage, totalReadingPages);
  const paginatedReadings = useMemo(() => {
    const start = (safeReadingPage - 1) * ENTRIES_PER_FOLIO;
    return sessionReadings.slice(start, start + ENTRIES_PER_FOLIO);
  }, [safeReadingPage, sessionReadings]);

  const totalVoicePages = Math.max(
    1,
    Math.ceil(voiceTranscripts.length / ENTRIES_PER_FOLIO)
  );
  const safeVoicePage = Math.min(voicePage, totalVoicePages);
  const paginatedVoiceSessions = useMemo(() => {
    const start = (safeVoicePage - 1) * ENTRIES_PER_FOLIO;
    return voiceTranscripts.slice(start, start + ENTRIES_PER_FOLIO);
  }, [safeVoicePage, voiceTranscripts]);

  const alchemicalSummary = useMemo(() => {
    if (sessionReadings.length === 0) return null;
    const elementCounts: Record<string, number> = {
      Agua: 0,
      Tierra: 0,
      Aire: 0,
      Fuego: 0,
      Éter: 0,
    };
    const cardAppearances: Record<
      string,
      { count: number; name: string; card: TarotCardData }
    > = {};

    let totalCards = 0;
    for (const r of sessionReadings) {
      for (const entry of r.cards) {
        totalCards++;
        const resolved = resolveCard(entry.card);
        const cardKey = resolved.id;
        if (!cardAppearances[cardKey]) {
          cardAppearances[cardKey] = {
            count: 0,
            name: resolved.name,
            card: resolved,
          };
        }
        cardAppearances[cardKey].count++;

        if (resolved.arcana === "major") {
          elementCounts["Éter"] = (elementCounts["Éter"] || 0) + 1;
        } else {
          const map: Record<string, string> = {
            copas: "Agua",
            oros: "Tierra",
            espadas: "Aire",
            bastos: "Fuego",
          };
          const el = map[resolved.suit] ?? "Éter";
          elementCounts[el] = (elementCounts[el] || 0) + 1;
        }
      }
    }

    const sortedCards = Object.values(cardAppearances).sort(
      (a, b) => b.count - a.count
    );
    const topGuideCard = sortedCards[0] ?? null;

    return {
      totalCards,
      elementCounts,
      topGuideCard,
    };
  }, [sessionReadings, resolveCard]);

  const cycleReport = useMemo(() => {
    let birthDateIso: string | null = null;
    if (typeof window !== "undefined") {
      try {
        birthDateIso = window.localStorage.getItem("arcana_birth_date_v1");
      } catch {
        birthDateIso = null;
      }
    }
    return composeCycleEvolutionReport({
      readings: sessionReadings,
      transcripts: voiceTranscripts,
      moonPhaseName: currentMoon,
      birthDateIso,
      resolveCard,
    });
  }, [currentMoon, resolveCard, sessionReadings, voiceTranscripts]);

  const openGrimoireBook = (
    id: GrimoireId,
    options?: { toggleIfOpen?: boolean }
  ) => {
    if (options?.toggleIfOpen && openGrimoire === id) {
      setOpenGrimoire(null);
      return;
    }
    setOpenGrimoire(id);
    setOpenAnimationSeq((seq) => seq + 1);
    setConfirmClearReadings(false);
    setEntrySavedNotice(false);
    window.requestAnimationFrame(() => {
      bookStageRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    });
  };

  const handleCopyCycleReport = async () => {
    if (!cycleReport) return;
    const text = [
      `🌙 Lectura Evolutiva de Fin de Ciclo (${cycleReport.windowLabel}) · Arcana`,
      cycleReport.headline,
      ``,
      cycleReport.openingTeaser,
      cycleReport.evolutionNarrative,
      ``,
      `⚖ Contrapeso elemental (${cycleReport.scarceElement}): ${cycleReport.counterbalanceAdvice}`,
      `🪞 Pregunta espejo para tu próxima lunación: ${cycleReport.nextLunationMirrorQuestion}`,
      `🕯 Ritual de cierre: ${cycleReport.closingRitual}`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopiedCycleReport(true);
      window.setTimeout(() => setCopiedCycleReport(false), 2200);
    } catch {
      // ignore
    }
  };

  const handleCopyGrimoire = async () => {
    if (!alchemicalSummary || sessionReadings.length === 0) return;
    const elementsText = Object.entries(alchemicalSummary.elementCounts)
      .filter(([, c]) => c > 0)
      .map(([el, c]) => `${el}: ${c}`)
      .join(" · ");

    const lines = [
      `📖 Síntesis de mi Grimorio Lunar · Arcana`,
      `Consultas registradas: ${sessionReadings.length} ${sessionReadings.length === 1 ? "tirada" : "tiradas"} (${alchemicalSummary.totalCards} ${alchemicalSummary.totalCards === 1 ? "carta extraída" : "cartas extraídas"})`,
      alchemicalSummary.topGuideCard
        ? `Arcano Guía del Ciclo: ${alchemicalSummary.topGuideCard.name} (se ha manifestado ${alchemicalSummary.topGuideCard.count} ${alchemicalSummary.topGuideCard.count === 1 ? "vez" : "veces"})`
        : null,
      `Balance Alquímico: ${elementsText}`,
      ``,
      `Últimas tiradas:`,
      ...sessionReadings.slice(0, 5).map(
        (r) =>
          `• [${r.displayDate}] ${r.spreadLabel}: ${r.question} — «${r.synthesis}»`
      ),
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await navigator.clipboard.writeText(lines);
      setCopiedGrimoire(true);
      window.setTimeout(() => setCopiedGrimoire(false), 2200);
    } catch {
      // ignore
    }
  };

  const handleDownloadGrimoireTxt = () => {
    const content = formatGrimoireAsTxt(sessionReadings);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerTextFileDownload(`diario-lunar-arcana-${stamp}.txt`, content);
  };

  const handleAddJournalEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryBody.trim()) {
      setEntryError(
        "Escribe al menos una frase o sueño para guardarlo en tu diario."
      );
      return;
    }
    setEntryError("");
    const custom = buildCustomNoteReading({
      question: entryTitle.trim() || "Apunte íntimo en el Diario Lunar",
      cardsText: "",
      notes: entryBody.trim(),
    });
    upsertSessionReading({
      ...custom,
      spreadLabel: "Nota del Diario Lunar",
    });
    setEntryTitle("");
    setEntryBody("");
    setReadingPage(1);
    setEntrySavedNotice(true);
  };

  const grimoireTomes: Array<{
    id: GrimoireId;
    numeral: string;
    roman: string;
    title: string;
    countLabel: string;
    description: string;
    dynamicHint: string;
    leftFolioTitle: string;
    rightFolioTitle: string;
  }> = [
    {
      id: "tiradas",
      numeral: "I",
      roman: "Grimorio I",
      title: "Tiradas y Alquimia",
      countLabel: `${sessionReadings.length} ${
        sessionReadings.length === 1 ? "registro" : "registros"
      }`,
      description:
        "Cada Carta del Día, tirada en mesa y el balance elemental de tu ciclo.",
      dynamicHint: alchemicalSummary?.topGuideCard
        ? `Guía: ${alchemicalSummary.topGuideCard.name}`
        : "Toca para abrir las páginas",
      leftFolioTitle: "Folio I · Crónica de Lecturas",
      rightFolioTitle: "Folio II · Alquimia y Símbolos",
    },
    {
      id: "dialogos",
      numeral: "II",
      roman: "Grimorio II",
      title: "Diálogos con el Oráculo",
      countLabel: `${voiceTranscripts.length} ${
        voiceTranscripts.length === 1 ? "diálogo" : "diálogos"
      }`,
      description:
        "Transcripciones de tus sesiones por voz o escritas, listas para retomar.",
      dynamicHint: voiceTranscripts[0]
        ? voiceTranscripts[0].title
        : "Cámara de voz y memoria",
      leftFolioTitle: "Folio I · Archivo de Sesiones",
      rightFolioTitle: "Folio II · Cámara del Oráculo",
    },
    {
      id: "suenos",
      numeral: "III",
      roman: "Grimorio III",
      title: "Sueños y Evolución",
      countLabel: `${notesReadings.length} ${
        notesReadings.length === 1 ? "apunte" : "apuntes"
      }`,
      description:
        "Cuaderno íntimo de sueños, pauta lunar y lectura evolutiva de 30 días.",
      dynamicHint: `Hoy: ${currentMoon}`,
      leftFolioTitle: "Folio I · Evolución de 30 Días",
      rightFolioTitle: "Folio II · Manuscrito Personal",
    },
  ];

  const activeMeta =
    grimoireTomes.find((tome) => tome.id === openGrimoire) ?? null;

  const renderGrimoireCrest = (id: GrimoireId, className = "h-5 w-5") => {
    if (id === "tiradas") {
      return <BookOpen className={className} aria-hidden="true" />;
    }
    if (id === "dialogos") {
      return <Mic className={className} aria-hidden="true" />;
    }
    return <Sparkles className={className} aria-hidden="true" />;
  };

  return (
    <section
      id="diario"
      aria-labelledby="lunar-journal-heading"
      className="relative scroll-mt-20 py-16 sm:py-24"
    >
      {/* Ancla compatible con enlaces previos a #bitacora */}
      <span id="bitacora" className="absolute -top-16" aria-hidden="true" />

      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="font-display text-xs font-semibold tracking-[0.2em] text-gold-400">
                04. Mi Diario Lunar
              </p>
              <h2
                id="lunar-journal-heading"
                className="mt-2 font-display text-3xl font-bold text-ivory [text-wrap:balance] sm:text-4xl md:text-5xl"
              >
                Tu grimorio personal de tiradas, sueños y diálogos
              </h2>
              <p className="mt-3 text-lg italic leading-relaxed text-parch">
                Pulsa cualquiera de los tres grimorios encuadernados para abrir
                sus cubiertas y revelar sus páginas junto a la fase lunar de hoy.
                Si lo deseas, puedes respaldar tu archivo en tu cuenta de Google.
              </p>
            </div>

            <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
              {sessionReadings.length > 0 && (
                <button
                  type="button"
                  onClick={handleDownloadGrimoireTxt}
                  className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-gold-600/50 bg-night-900/85 px-4 py-2 text-center font-display text-xs font-semibold tracking-wider text-parch transition-colors hover:border-gold-400 hover:text-gold-300 sm:w-auto sm:whitespace-nowrap"
                >
                  <Download
                    className="h-4 w-4 shrink-0 text-gold-400"
                    aria-hidden="true"
                  />
                  <span>Descargar mi Diario (.txt)</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setShowCloudPanel((prev) => {
                    const next = !prev;
                    if (next) {
                      window.setTimeout(() => {
                        cloudPanelRef.current?.scrollIntoView({
                          behavior: "smooth",
                          block: "start",
                        });
                      }, 80);
                    }
                    return next;
                  });
                }}
                aria-expanded={showCloudPanel}
                className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-gold-500/55 bg-night-900/85 px-4 py-2 text-center font-display text-xs font-semibold tracking-wider text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950 sm:w-auto sm:whitespace-nowrap"
              >
                <Cloud className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {showCloudPanel
                    ? "Ocultar sincronización en la nube"
                    : isConnected
                    ? `Nube conectada (${user?.displayName ?? "Google"})`
                    : "Respaldar en Google (opcional)"}
                </span>
              </button>
            </div>
          </div>
        </Reveal>

        {/* Estante de 3 Iconos de Grimorio Cerrados (clicables con apertura 3D) */}
        <div
          className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3"
          role="group"
          aria-label="Grimorios disponibles en Mi Diario Lunar"
        >
          {grimoireTomes.map((tome) => {
            const isOpen = openGrimoire === tome.id;
            return (
              <button
                key={tome.id}
                id={`grimoire-tome-${tome.id}`}
                type="button"
                onClick={() => openGrimoireBook(tome.id, { toggleIfOpen: true })}
                aria-expanded={isOpen}
                aria-controls="grimoire-open-spread"
                data-open={isOpen ? "true" : "false"}
                className="grimoire-tome group flex w-full text-left focus:outline-none"
              >
                <div className="grimoire-tome-book relative flex w-full overflow-hidden rounded-2xl">
                  {/* Lomo cosido izquierdo del grimorio */}
                  <div
                    aria-hidden="true"
                    className="grimoire-tome-spine flex w-9 shrink-0 flex-col items-center justify-between py-4"
                  >
                    <span className="h-1.5 w-4 rounded-full bg-gold-400/45" />
                    <span className="font-display text-xs font-bold tracking-widest text-gold-300">
                      {tome.numeral}
                    </span>
                    <span className="h-1.5 w-4 rounded-full bg-gold-400/45" />
                  </div>

                  {/* Cubierta frontal grabada en oro */}
                  <div className="relative flex min-w-0 flex-1 flex-col justify-between p-5">
                    {/* Cantoneras derechas */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute right-2.5 top-2.5 h-3.5 w-3.5 rounded-tr border-r border-t border-gold-400/50"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-2.5 right-2.5 h-3.5 w-3.5 rounded-br border-b border-r border-gold-400/50"
                    />

                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-gold-500/45 bg-night-950/60 text-gold-300 transition-colors group-hover:border-gold-400 group-hover:text-gold-200">
                          {renderGrimoireCrest(tome.id, "h-5 w-5")}
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-md border border-gold-600/35 bg-night-950/55 px-2.5 py-1 font-display text-[11px] font-bold tracking-wider text-gold-300 tabular-nums">
                          {tome.id === "suenos" && <MoonPhase size={12} />}
                          {tome.countLabel}
                        </span>
                      </div>

                      <p className="mt-4 font-display text-[11px] font-bold uppercase tracking-[0.2em] text-gold-400">
                        {tome.roman}
                      </p>
                      <h3 className="mt-1 font-display text-xl font-bold text-ivory">
                        {tome.title}
                      </h3>
                      <p className="mt-2 text-sm italic leading-relaxed text-parch">
                        {tome.description}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-2 border-t border-gold-700/25 pt-3">
                      <span className="truncate text-xs italic text-plum-300">
                        {tome.dynamicHint}
                      </span>
                      <span className="shrink-0 font-display text-xs font-bold tracking-wider text-gold-300 transition-colors group-hover:text-gold-200">
                        {isOpen ? "Abierto · Cerrar" : "Abrir →"}
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Escenario 3D del Libro de Grimorio Abierto (se despliega al pulsar un icono) */}
        {openGrimoire && activeMeta && (
          <div
            id="grimoire-open-spread"
            ref={bookStageRef}
            className="grimoire-stage mt-8 scroll-mt-24"
          >
            <div
              key={`${openGrimoire}-${openAnimationSeq}`}
              className="grimoire-cover grimoire-book-unfold"
            >
              {/* Tapa frontal 3D que gira sobre el lomo al abrirse */}
              <div
                aria-hidden="true"
                className="grimoire-opening-flap flex flex-col items-center justify-center gap-3 p-8 text-center"
              >
                <span className="flex h-16 w-16 items-center justify-center rounded-full border border-gold-400/60 bg-night-950/60 text-gold-300">
                  {renderGrimoireCrest(openGrimoire, "h-7 w-7")}
                </span>
                <p className="font-display text-xs font-bold uppercase tracking-[0.24em] text-gold-400">
                  {activeMeta.roman}
                </p>
                <p className="font-display text-2xl font-bold text-ivory sm:text-3xl">
                  {activeMeta.title}
                </p>
              </div>

              {/* Cantoneras doradas ornamentales en las 4 esquinas de la cubierta abierta */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-2 top-2 z-20 h-5 w-5 rounded-tl-md border-l-2 border-t-2 border-gold-400/55"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-2 top-2 z-20 h-5 w-5 rounded-tr-md border-r-2 border-t-2 border-gold-400/55"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-2 left-2 z-20 h-5 w-5 rounded-bl-md border-b-2 border-l-2 border-gold-400/55"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-2 right-2 z-20 h-5 w-5 rounded-br-md border-b-2 border-r-2 border-gold-400/55"
              />

              <div className="grimoire-spread relative">
                {/* Barra superior del libro abierto con botón de cierre */}
                <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 border-b border-gold-700/25 bg-night-950/35 px-5 py-3 sm:px-8">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-gold-600/45 bg-night-950/60 text-gold-300">
                      {renderGrimoireCrest(openGrimoire, "h-4 w-4")}
                    </span>
                    <div>
                      <p className="font-display text-[11px] font-bold uppercase tracking-[0.18em] text-gold-400">
                        {activeMeta.roman}
                      </p>
                      <h3 className="font-display text-base font-bold text-ivory sm:text-lg">
                        {activeMeta.title}
                      </h3>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setOpenGrimoire(null)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-gold-600/45 bg-night-950/55 px-3.5 py-1.5 font-display text-xs font-semibold tracking-wider text-parch transition-colors hover:border-gold-400 hover:text-gold-300"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    Cerrar grimorio
                  </button>
                </div>

                {/* Pliegue central cosido del libro abierto (escritorio) */}
                <div
                  aria-hidden="true"
                  className="grimoire-spine-crease pointer-events-none absolute inset-y-0 left-1/2 z-10 hidden w-9 -translate-x-1/2 lg:block"
                />

                {/* Cinta marcapáginas de seda */}
                <div
                  aria-hidden="true"
                  className="grimoire-ribbon pointer-events-none absolute left-1/2 top-14 z-20 hidden h-12 w-5 -translate-x-1/2 lg:block"
                />

                <div className="grid grid-cols-1 lg:grid-cols-2">
                  {/* ================= FOLIO I · PÁGINA IZQUIERDA ================= */}
                  <div className="grimoire-page-left flex min-w-0 flex-col justify-between px-5 py-6 sm:p-8 lg:pr-11">
                    <div>
                      {/* Encabezado de Folio I */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gold-700/25 pb-3 text-xs italic text-plum-300">
                        <span className="inline-flex items-center gap-1.5 font-display font-bold uppercase not-italic tracking-[0.18em] text-gold-400">
                          {renderGrimoireCrest(openGrimoire, "h-3.5 w-3.5")}
                          {activeMeta.leftFolioTitle}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <MoonPhase size={14} />
                          Hoy bajo {getLunarPhaseWithArticle(currentMoon)}
                        </span>
                      </div>

                      {/* Contenido específico de Folio I según el grimorio abierto */}
                      <div className="mt-5 min-w-0">
                        {openGrimoire === "tiradas" && (
                          <>
                            {sessionReadings.length > 0 && (
                              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-gold-700/20 pb-3 text-sm italic text-plum-300">
                                <span className="tabular-nums">
                                  {sessionReadings.length}{" "}
                                  {sessionReadings.length === 1
                                    ? "lectura archivada"
                                    : "lecturas archivadas"}
                                </span>
                                {confirmClearReadings ? (
                                  <span className="inline-flex flex-wrap items-center gap-2 text-xs not-italic">
                                    <span className="text-rose-400">
                                      ¿Borrar tus {sessionReadings.length} lecturas
                                      locales?
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        clearSessionReadings();
                                        setConfirmClearReadings(false);
                                        setReadingPage(1);
                                      }}
                                      className="min-h-[36px] rounded-md border border-rose-500/60 bg-rose-500/15 px-2.5 py-1 font-display font-bold text-rose-300 hover:bg-rose-500 hover:text-night-950"
                                    >
                                      Sí, vaciar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setConfirmClearReadings(false)
                                      }
                                      className="min-h-[36px] px-2 py-1 text-plum-300 underline underline-offset-4 hover:text-ivory"
                                    >
                                      Cancelar
                                    </button>
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmClearReadings(true)}
                                    className="inline-flex min-h-[40px] items-center text-plum-400 underline decoration-plum-500/40 underline-offset-4 hover:text-rose-400"
                                  >
                                    Vaciar tiradas locales
                                  </button>
                                )}
                              </div>
                            )}

                            {sessionReadings.length === 0 ? (
                              <div className="py-8 text-center sm:py-10">
                                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-gold-600/35 bg-night-950/40">
                                  <MoonPhase size={28} />
                                </div>
                                <h4 className="mt-5 font-display text-2xl font-bold text-ivory">
                                  Tu Grimorio de Tiradas aguarda tu primera
                                  consulta
                                </h4>
                                <p className="mx-auto mt-3 max-w-md text-lg italic leading-relaxed text-parch">
                                  Voltea la Carta del Día o realiza una tirada
                                  arriba: cada lectura quedará escrita en estas
                                  páginas con sus láminas ilustradas.
                                </p>
                                <a
                                  href="#tirada"
                                  className="mt-7 inline-flex min-h-[46px] items-center gap-2 whitespace-nowrap rounded-xl bg-gold-500 px-6 py-2.5 font-display text-xs font-bold tracking-wider text-night-950 transition-colors hover:bg-gold-400"
                                >
                                  <Sparkles
                                    className="h-4 w-4"
                                    aria-hidden="true"
                                  />
                                  Ir a la mesa de tirada
                                </a>
                              </div>
                            ) : (
                              <div className="space-y-6">
                                <div className="divide-y divide-gold-700/25">
                                  {paginatedReadings.map((item) => {
                                    const receipt = exportReceipts[item.id];
                                    const isExporting =
                                      exportingReadingId === item.id;
                                    return (
                                      <article
                                        key={item.id}
                                        className="py-5 first:pt-0 last:pb-0"
                                      >
                                        <div className="flex flex-wrap items-center justify-between gap-2 text-sm italic text-plum-300 tabular-nums">
                                          <div>
                                            <span className="font-display text-xs font-bold not-italic tracking-wider text-gold-400">
                                              {item.spreadLabel}
                                            </span>
                                            <span aria-hidden="true"> · </span>
                                            <span>{item.displayDate}</span>
                                            <span aria-hidden="true"> · </span>
                                            <span>{item.moonPhaseName}</span>
                                          </div>
                                          {receipt && (
                                            <span className="text-xs not-italic text-gold-300">
                                              ✓ Respaldada en la nube
                                            </span>
                                          )}
                                        </div>

                                        <h4 className="mt-1.5 font-display text-xl font-bold text-ivory">
                                          {item.question}
                                        </h4>

                                        {item.cards.length > 0 && (
                                          <div className="mt-3.5 flex flex-wrap gap-2.5">
                                            {item.cards.map((entry, idx) => {
                                              const resolved = resolveCard(
                                                entry.card
                                              );
                                              return (
                                                <div
                                                  key={`${item.id}-${entry.card.id}-${idx}`}
                                                  className="flex items-center gap-2.5 rounded-xl border border-gold-700/30 bg-night-950/50 p-2 pr-3"
                                                >
                                                  <div
                                                    className={`w-10 shrink-0 ${
                                                      entry.reversed
                                                        ? "rotate-180"
                                                        : ""
                                                    }`}
                                                  >
                                                    <CardFace
                                                      card={resolved}
                                                      className="aspect-[2/3] w-full rounded"
                                                    />
                                                  </div>
                                                  <div className="min-w-0">
                                                    <p className="font-display text-xs font-bold text-gold-300">
                                                      {resolved.name}
                                                    </p>
                                                    <p className="text-xs italic text-plum-300">
                                                      {entry.position} ·{" "}
                                                      {entry.reversed
                                                        ? "Invertida"
                                                        : "Al derecho"}
                                                    </p>
                                                  </div>
                                                </div>
                                              );
                                            })}
                                          </div>
                                        )}

                                        <p className="mt-3.5 text-base leading-relaxed text-parch sm:text-lg">
                                          {item.synthesis}
                                        </p>

                                        {item.personalNotes && (
                                          <p className="mt-3 border-t border-gold-700/20 pt-2.5 text-base italic text-gold-200">
                                            Nota personal: «{item.personalNotes}»
                                          </p>
                                        )}

                                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                                          <div className="flex flex-wrap items-center gap-2">
                                            <button
                                              type="button"
                                              onClick={() =>
                                                openVoiceOracle({
                                                  title: `Relectura · ${item.spreadLabel}`,
                                                  question: item.question,
                                                  drawnCards: item.cards.map(
                                                    (c) => ({
                                                      card: resolveCard(c.card),
                                                      reversed: c.reversed,
                                                    })
                                                  ),
                                                  extraNotes: item.synthesis,
                                                })
                                              }
                                              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-gold-500/20 px-3.5 py-1.5 font-display text-xs font-bold tracking-wider text-gold-200 transition-colors hover:bg-gold-500 hover:text-night-950"
                                            >
                                              <Mic
                                                className="h-3.5 w-3.5 text-gold-400"
                                                aria-hidden="true"
                                              />
                                              Retomar por Voz
                                            </button>

                                            <button
                                              type="button"
                                              onClick={() =>
                                                openCheckout(
                                                  ASYNC_READING_PLAN,
                                                  {
                                                    prefillTopic:
                                                      buildElenaCheckoutTopic({
                                                        question: item.question,
                                                        spreadLabel:
                                                          item.spreadLabel,
                                                        cards: item.cards.map(
                                                          (c) => ({
                                                            position:
                                                              c.position,
                                                            card: resolveCard(
                                                              c.card
                                                            ),
                                                            reversed:
                                                              c.reversed,
                                                          })
                                                        ),
                                                        personalNotes:
                                                          item.personalNotes,
                                                      }),
                                                  }
                                                )
                                              }
                                              className="inline-flex min-h-[44px] items-center justify-center whitespace-nowrap rounded-xl border border-gold-600/45 px-3.5 py-1.5 font-display text-xs font-semibold tracking-wider text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
                                            >
                                              Llevar a Elena Morales →
                                            </button>
                                          </div>

                                          <button
                                            type="button"
                                            disabled={isExporting}
                                            onClick={() =>
                                              requestExportReadingToSheet(item)
                                            }
                                            className="inline-flex min-h-[44px] items-center gap-1 px-1 py-1.5 text-xs font-medium text-plum-300 transition-colors hover:text-gold-200 disabled:opacity-60"
                                          >
                                            {isExporting
                                              ? "Respaldando en Sheets…"
                                              : receipt
                                              ? "✓ Respaldada en Sheets"
                                              : "Respaldar en Google Sheets →"}
                                          </button>
                                        </div>
                                      </article>
                                    );
                                  })}
                                </div>

                                {totalReadingPages > 1 && (
                                  <nav
                                    aria-label="Paginación de tiradas del grimorio"
                                    className="flex items-center justify-between gap-2 border-t border-gold-700/25 pt-4"
                                  >
                                    <button
                                      type="button"
                                      disabled={safeReadingPage <= 1}
                                      onClick={() =>
                                        setReadingPage((p) =>
                                          Math.max(1, p - 1)
                                        )
                                      }
                                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-gold-700/40 px-3 py-1.5 font-display text-xs font-semibold tracking-wider text-parch transition-colors hover:border-gold-400 hover:text-gold-300 disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                      <ChevronLeft
                                        className="h-4 w-4"
                                        aria-hidden="true"
                                      />
                                      Folio anterior
                                    </button>
                                    <span className="font-display text-xs font-semibold tracking-wider text-plum-300 tabular-nums">
                                      Folio {safeReadingPage} de{" "}
                                      {totalReadingPages}
                                    </span>
                                    <button
                                      type="button"
                                      disabled={
                                        safeReadingPage >= totalReadingPages
                                      }
                                      onClick={() =>
                                        setReadingPage((p) =>
                                          Math.min(totalReadingPages, p + 1)
                                        )
                                      }
                                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-gold-700/40 px-3 py-1.5 font-display text-xs font-semibold tracking-wider text-parch transition-colors hover:border-gold-400 hover:text-gold-300 disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                      Folio siguiente
                                      <ChevronRight
                                        className="h-4 w-4"
                                        aria-hidden="true"
                                      />
                                    </button>
                                  </nav>
                                )}
                              </div>
                            )}
                          </>
                        )}

                        {openGrimoire === "dialogos" && (
                          <>
                            {voiceTranscripts.length === 0 ? (
                              <div className="py-8 text-center sm:py-10">
                                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-gold-600/35 bg-night-950/40">
                                  <Mic
                                    className="h-6 w-6 text-gold-400"
                                    aria-hidden="true"
                                  />
                                </div>
                                <h4 className="mt-5 font-display text-2xl font-bold text-ivory">
                                  Aún no has guardado conversaciones con el
                                  Oráculo
                                </h4>
                                <p className="mx-auto mt-3 max-w-md text-lg italic leading-relaxed text-parch">
                                  Abre la Cámara de Voz para dialogar a viva voz
                                  o por escrito; todas tus sesiones quedarán
                                  archivadas en este folio automáticamente.
                                </p>
                                <button
                                  type="button"
                                  onClick={() =>
                                    openVoiceOracle({
                                      title: "Nueva consulta con el Oráculo",
                                    })
                                  }
                                  className="mt-7 inline-flex min-h-[46px] items-center gap-2 whitespace-nowrap rounded-xl bg-gold-500 px-6 py-2.5 font-display text-xs font-bold tracking-wider text-night-950 transition-colors hover:bg-gold-400"
                                >
                                  <Mic className="h-4 w-4" aria-hidden="true" />
                                  Abrir Cámara del Oráculo
                                </button>
                              </div>
                            ) : (
                              <div className="space-y-6">
                                <div className="divide-y divide-gold-700/25">
                                  {paginatedVoiceSessions.map((session) => (
                                    <article
                                      key={session.id}
                                      className="py-5 first:pt-0 last:pb-0"
                                    >
                                      <div className="flex flex-wrap items-center justify-between gap-2 text-sm italic text-plum-300 tabular-nums">
                                        <span>
                                          {new Date(
                                            session.updatedAt
                                          ).toLocaleString("es-ES")}{" "}
                                          · {session.moonPhaseName} · Voz{" "}
                                          {session.voice}
                                        </span>
                                        <span>
                                          {session.turns.length}{" "}
                                          {session.turns.length === 1
                                            ? "intervención"
                                            : "intervenciones"}
                                        </span>
                                      </div>
                                      <h4 className="mt-1.5 font-display text-xl font-bold text-ivory">
                                        {session.title}
                                      </h4>
                                      {session.cards.length > 0 && (
                                        <div className="mt-3 flex flex-wrap gap-2">
                                          {session.cards.map((snap, i) => {
                                            const full = resolvedDeck.find(
                                              (c) => c.id === snap.cardId
                                            );
                                            return (
                                              <span
                                                key={`${snap.cardId}-${i}`}
                                                className="inline-flex items-center gap-2 text-sm italic text-gold-300"
                                              >
                                                {full && (
                                                  <span className="inline-block w-7">
                                                    <CardFace
                                                      card={full}
                                                      className="aspect-[2/3] w-full rounded"
                                                    />
                                                  </span>
                                                )}
                                                {snap.name}
                                              </span>
                                            );
                                          })}
                                        </div>
                                      )}
                                      {session.turns[
                                        session.turns.length - 1
                                      ] && (
                                        <p className="mt-3 line-clamp-3 text-base italic leading-relaxed text-parch">
                                          «
                                          {
                                            session.turns[
                                              session.turns.length - 1
                                            ].text
                                          }
                                          »
                                        </p>
                                      )}
                                      <div className="mt-3.5">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            openVoiceOracle({
                                              title: session.title,
                                              question: session.question,
                                              resumeSession: session,
                                            })
                                          }
                                          className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-gold-500/20 px-3.5 py-1.5 font-display text-xs font-bold tracking-wider text-gold-200 transition-colors hover:bg-gold-500 hover:text-night-950"
                                        >
                                          <Mic
                                            className="h-3.5 w-3.5"
                                            aria-hidden="true"
                                          />
                                          Abrir en Cámara del Oráculo
                                        </button>
                                      </div>
                                    </article>
                                  ))}
                                </div>

                                {totalVoicePages > 1 && (
                                  <nav
                                    aria-label="Paginación de diálogos del grimorio"
                                    className="flex items-center justify-between gap-2 border-t border-gold-700/25 pt-4"
                                  >
                                    <button
                                      type="button"
                                      disabled={safeVoicePage <= 1}
                                      onClick={() =>
                                        setVoicePage((p) => Math.max(1, p - 1))
                                      }
                                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-gold-700/40 px-3 py-1.5 font-display text-xs font-semibold tracking-wider text-parch transition-colors hover:border-gold-400 hover:text-gold-300 disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                      <ChevronLeft
                                        className="h-4 w-4"
                                        aria-hidden="true"
                                      />
                                      Folio anterior
                                    </button>
                                    <span className="font-display text-xs font-semibold tracking-wider text-plum-300 tabular-nums">
                                      Folio {safeVoicePage} de {totalVoicePages}
                                    </span>
                                    <button
                                      type="button"
                                      disabled={safeVoicePage >= totalVoicePages}
                                      onClick={() =>
                                        setVoicePage((p) =>
                                          Math.min(totalVoicePages, p + 1)
                                        )
                                      }
                                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-gold-700/40 px-3 py-1.5 font-display text-xs font-semibold tracking-wider text-parch transition-colors hover:border-gold-400 hover:text-gold-300 disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                      Folio siguiente
                                      <ChevronRight
                                        className="h-4 w-4"
                                        aria-hidden="true"
                                      />
                                    </button>
                                  </nav>
                                )}
                              </div>
                            )}
                          </>
                        )}

                        {openGrimoire === "suenos" && (
                          <div className="space-y-6">
                            {cycleReport ? (
                              <div className="border-b border-gold-700/25 pb-5">
                                <div className="flex flex-col gap-3">
                                  <div>
                                    <p className="font-display text-xs font-bold uppercase tracking-[0.18em] text-gold-400">
                                      Lectura Evolutiva (30 días) ·{" "}
                                      {cycleReport.windowLabel}
                                    </p>
                                    <h4 className="mt-1 font-display text-lg font-bold text-ivory">
                                      {cycleReport.headline}
                                    </h4>
                                  </div>
                                  {hasActivePass && (
                                    <div>
                                      <button
                                        type="button"
                                        onClick={handleCopyCycleReport}
                                        className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 rounded-xl border border-gold-600/50 bg-night-950/60 px-3.5 py-2 font-display text-xs font-bold tracking-wider text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950 sm:w-auto sm:whitespace-nowrap"
                                      >
                                        {copiedCycleReport ? (
                                          <>
                                            <Check className="h-3.5 w-3.5" />
                                            ¡Lectura copiada!
                                          </>
                                        ) : (
                                          <>
                                            <Copy className="h-3.5 w-3.5" />
                                            Copiar síntesis de 30 días
                                          </>
                                        )}
                                      </button>
                                    </div>
                                  )}
                                </div>

                                <p className="mt-2 text-base leading-relaxed text-parch">
                                  {cycleReport.openingTeaser}
                                </p>

                                {hasActivePass ? (
                                  <div className="mt-4 space-y-3.5 border-t border-gold-700/20 pt-3.5">
                                    <p className="text-base leading-relaxed text-ivory">
                                      {cycleReport.evolutionNarrative}
                                    </p>

                                    <div className="grid gap-3 sm:grid-cols-2">
                                      <div className="rounded-xl border border-gold-700/30 bg-night-950/45 p-3.5">
                                        <p className="font-display text-xs font-bold uppercase tracking-[0.14em] text-gold-400">
                                          Contrapeso ·{" "}
                                          {cycleReport.scarceElement}
                                        </p>
                                        <p className="mt-1 text-sm leading-relaxed text-parch">
                                          {cycleReport.counterbalanceAdvice}
                                        </p>
                                      </div>

                                      <div className="rounded-xl border border-gold-700/30 bg-night-950/45 p-3.5">
                                        <p className="font-display text-xs font-bold uppercase tracking-[0.14em] text-gold-400">
                                          Pregunta espejo
                                        </p>
                                        <p className="mt-1 text-sm italic leading-relaxed text-ivory">
                                          «
                                          {
                                            cycleReport.nextLunationMirrorQuestion
                                          }
                                          »
                                        </p>
                                      </div>
                                    </div>

                                    <div className="flex flex-col gap-3 rounded-xl border border-gold-600/30 bg-gold-500/5 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                                      <p className="text-sm italic leading-relaxed text-parch">
                                        <strong className="not-italic text-gold-300">
                                          Ritual de cierre:{" "}
                                        </strong>
                                        {cycleReport.closingRitual}
                                      </p>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          openVoiceOracle({
                                            title:
                                              "Lectura Evolutiva · Fin de Ciclo",
                                            question:
                                              cycleReport.nextLunationMirrorQuestion,
                                            extraNotes: `${cycleReport.headline}. ${cycleReport.evolutionNarrative}`,
                                          })
                                        }
                                        className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-gold-500 px-4 py-2 font-display text-xs font-bold tracking-wider text-night-950 transition-colors hover:bg-gold-400"
                                      >
                                        <Mic
                                          className="h-3.5 w-3.5"
                                          aria-hidden="true"
                                        />
                                        Conversar este ciclo
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="mt-3.5 flex flex-col gap-3 rounded-xl border border-gold-600/35 bg-night-950/45 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="flex items-start gap-2.5 text-sm italic text-parch">
                                      <Lock
                                        className="mt-0.5 h-4 w-4 shrink-0 text-gold-400"
                                        aria-hidden="true"
                                      />
                                      <p>
                                        Desbloquea la síntesis completa de tus
                                        30 días, el consejo elemental en{" "}
                                        <strong className="not-italic text-gold-300">
                                          {cycleReport.scarceElement}
                                        </strong>{" "}
                                        y tu pregunta espejo con el Pase
                                        «Círculo Lunar».
                                      </p>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openCheckout(DIGITAL_PASS_PLAN)
                                      }
                                      className="inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-xl bg-gold-500 px-4 py-2 font-display text-xs font-bold uppercase tracking-wider text-night-950 transition-colors hover:bg-gold-400"
                                    >
                                      Activar Pase (
                                      {formatEuroPrice(DIGITAL_PASS_PLAN.price)}
                                      )
                                    </button>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className="border-b border-gold-700/25 pb-5">
                                <p className="font-display text-xs font-bold uppercase tracking-[0.18em] text-gold-400">
                                  Lectura Evolutiva (30 días)
                                </p>
                                <h4 className="mt-1 font-display text-lg font-bold text-ivory">
                                  Tu mapa lunar comienza en tu primer apunte
                                </h4>
                                <p className="mt-2 text-base italic leading-relaxed text-parch">
                                  En cuanto guardes un sueño en el folio derecho
                                  o realices tu primera tirada, este grimorio
                                  calculará tu síntesis evolutiva del ciclo.
                                </p>
                              </div>
                            )}

                            {/* Últimos apuntes íntimos redactados */}
                            {notesReadings.length > 0 ? (
                              <div className="space-y-3">
                                <p className="font-display text-xs font-bold uppercase tracking-[0.16em] text-gold-400">
                                  Apuntes recientes en tu cuaderno
                                </p>
                                <div className="space-y-3">
                                  {notesReadings.slice(0, 3).map((note) => (
                                    <article
                                      key={note.id}
                                      className="rounded-xl border border-gold-700/25 bg-night-950/40 p-3.5"
                                    >
                                      <p className="text-xs italic text-plum-300">
                                        {note.displayDate} · {note.moonPhaseName}
                                      </p>
                                      <h5 className="mt-1 font-display text-base font-bold text-ivory">
                                        {note.question}
                                      </h5>
                                      <p className="mt-1 text-sm leading-relaxed text-parch">
                                        {note.personalNotes || note.synthesis}
                                      </p>
                                    </article>
                                  ))}
                                </div>
                              </div>
                            ) : (
                              <p className="text-sm italic leading-relaxed text-plum-300">
                                Todavía no has escrito sueños o notas íntimas en
                                este ciclo. Usa el formulario del folio derecho
                                para registrar el primero.
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Pie de página Folio I */}
                    <div className="mt-8 flex items-center justify-between border-t border-gold-700/20 pt-3 font-display text-[11px] uppercase tracking-[0.2em] text-plum-400">
                      <span>Arcana · {activeMeta.roman}</span>
                      <span className="tabular-nums">p. I</span>
                    </div>
                  </div>

                  {/* ================= FOLIO II · PÁGINA DERECHA ================= */}
                  <div className="grimoire-page-right flex min-w-0 flex-col justify-between border-t border-gold-700/25 px-5 py-6 sm:p-8 lg:border-t-0 lg:pl-11">
                    <div>
                      {/* Encabezado de Folio II */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gold-700/25 pb-3 text-xs italic text-plum-300">
                        <span className="font-display font-bold uppercase not-italic tracking-[0.18em] text-gold-400">
                          {activeMeta.rightFolioTitle}
                        </span>
                        <span className="capitalize">
                          {todayStamp} · {currentMoon}
                        </span>
                      </div>

                      <div className="mt-5">
                        {openGrimoire === "tiradas" && (
                          <div className="space-y-6">
                            {alchemicalSummary ? (
                              <div>
                                <p className="font-display text-xs font-bold uppercase tracking-[0.18em] text-gold-400">
                                  Alquimia Acumulada del Grimorio
                                </p>
                                <h4 className="mt-1.5 font-display text-xl font-bold text-ivory">
                                  {alchemicalSummary.topGuideCard
                                    ? `Arcano Guía del Ciclo: ${alchemicalSummary.topGuideCard.name}`
                                    : "Patrón Alquímico de tus Consultas"}
                                </h4>
                                <p className="mt-2 text-base italic leading-relaxed text-parch">
                                  {alchemicalSummary.topGuideCard
                                    ? `Esta lámina se ha manifestado ${
                                        alchemicalSummary.topGuideCard.count
                                      } ${
                                        alchemicalSummary.topGuideCard.count ===
                                        1
                                          ? "vez"
                                          : "veces"
                                      } en tus consultas recientes, marcando el pulso de tu sendero.`
                                    : alchemicalSummary.totalCards > 0
                                    ? "Balance elemental de todas las cartas consultadas en este ciclo."
                                    : "A medida que sumes cartas del día o tiradas, aquí verás tu arcano guía y balance elemental."}
                                </p>

                                {alchemicalSummary.totalCards > 0 && (
                                  <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                                    <span className="font-display font-bold uppercase tracking-wider text-plum-300">
                                      Fuerzas elementales:
                                    </span>
                                    {Object.entries(
                                      alchemicalSummary.elementCounts
                                    )
                                      .filter(([, count]) => count > 0)
                                      .map(([elem, count]) => {
                                        const elemStyles: Record<
                                          string,
                                          string
                                        > = {
                                          Fuego:
                                            "border-amber-500/40 bg-amber-500/10 text-amber-300",
                                          Tierra:
                                            "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
                                          Aire: "border-sky-500/40 bg-sky-500/10 text-sky-300",
                                          Agua: "border-blue-500/40 bg-blue-500/10 text-blue-300",
                                          Éter: "border-purple-500/40 bg-purple-500/10 text-purple-300",
                                        };
                                        return (
                                          <span
                                            key={elem}
                                            className={`rounded-md border px-2 py-0.5 font-display font-bold ${
                                              elemStyles[elem] ??
                                              "border-gold-600/40 text-gold-300"
                                            }`}
                                          >
                                            {elem}: {count}{" "}
                                            <span className="font-normal opacity-75">
                                              (
                                              {Math.round(
                                                (count /
                                                  (alchemicalSummary.totalCards ||
                                                    1)) *
                                                  100
                                              )}
                                              %)
                                            </span>
                                          </span>
                                        );
                                      })}
                                  </div>
                                )}

                                <div className="mt-5 flex flex-wrap gap-2.5">
                                  <button
                                    type="button"
                                    onClick={handleCopyGrimoire}
                                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-gold-600/50 bg-night-950/60 px-3.5 py-2 font-display text-xs font-bold tracking-wider text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
                                  >
                                    {copiedGrimoire ? (
                                      <>
                                        <Check className="h-3.5 w-3.5" />
                                        ¡Grimorio copiado!
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="h-3.5 w-3.5" />
                                        Copiar balance de mi Grimorio
                                      </>
                                    )}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={handleDownloadGrimoireTxt}
                                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-gold-700/45 px-3.5 py-2 font-display text-xs font-semibold tracking-wider text-parch transition-colors hover:border-gold-400 hover:text-gold-300"
                                  >
                                    <Download
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                    Exportar .txt
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div>
                                <p className="font-display text-xs font-bold uppercase tracking-[0.18em] text-gold-400">
                                  Alquimia del Grimorio
                                </p>
                                <h4 className="mt-1.5 font-display text-xl font-bold text-ivory">
                                  Proporción elemental de tu baraja
                                </h4>
                                <p className="mt-2 text-base italic leading-relaxed text-parch">
                                  Cuando extraigas cartas en la Carta del Día o
                                  en la mesa de tirada, este folio revelará qué
                                  palo —Agua, Fuego, Tierra o Viento— domina tu
                                  momento presente y cuál es tu Arcano Guía.
                                </p>
                              </div>
                            )}

                            <div className="border-t border-gold-700/25 pt-5">
                              <p className="font-display text-xs font-bold uppercase tracking-[0.16em] text-gold-400">
                                Pauta lunar complementaria
                              </p>
                              <p className="mt-1.5 text-base italic leading-relaxed text-parch">
                                {getLunarWritingPrompt(currentMoon)}
                              </p>
                              <button
                                type="button"
                                onClick={() => openGrimoireBook("suenos")}
                                className="mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-gold-600/45 bg-night-950/50 px-4 py-2 font-display text-xs font-bold tracking-wider text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
                              >
                                <Sparkles
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                Abrir Grimorio de Sueños →
                              </button>
                            </div>
                          </div>
                        )}

                        {openGrimoire === "dialogos" && (
                          <div className="space-y-6">
                            <div>
                              <p className="font-display text-xs font-bold uppercase tracking-[0.18em] text-gold-400">
                                Memoria Viva del Oráculo
                              </p>
                              <h4 className="mt-1.5 font-display text-xl font-bold text-ivory">
                                Continuidad simbólica de tus consultas
                              </h4>
                              <p className="mt-2 text-base italic leading-relaxed text-parch">
                                Cada conversación por voz o escrita recuerda las
                                cartas que extrajiste recientemente y la fase
                                lunar actual ({getLunarPhaseWithArticle(currentMoon)}
                                ).
                              </p>
                            </div>

                            {alchemicalSummary?.topGuideCard && (
                              <div className="flex items-center gap-3.5 rounded-xl border border-gold-700/35 bg-night-950/50 p-3.5">
                                <div className="w-12 shrink-0">
                                  <CardFace
                                    card={alchemicalSummary.topGuideCard.card}
                                    className="aspect-[2/3] w-full rounded"
                                  />
                                </div>
                                <div>
                                  <p className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-gold-400">
                                    Contexto activo del Oráculo
                                  </p>
                                  <p className="mt-0.5 font-display text-base font-bold text-ivory">
                                    {alchemicalSummary.topGuideCard.name}
                                  </p>
                                  <p className="text-xs italic text-plum-300">
                                    Arcano guía en {sessionReadings.length}{" "}
                                    {sessionReadings.length === 1
                                      ? "consulta"
                                      : "consultas"}
                                  </p>
                                </div>
                              </div>
                            )}

                            <div className="flex flex-col gap-3 border-t border-gold-700/25 pt-5">
                              <button
                                type="button"
                                onClick={() =>
                                  openVoiceOracle({
                                    title: "Nueva consulta con el Oráculo",
                                  })
                                }
                                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-gold-500 px-5 py-2.5 font-display text-xs font-bold tracking-wider text-night-950 transition-colors hover:bg-gold-400"
                              >
                                <Mic className="h-4 w-4" aria-hidden="true" />
                                Iniciar nueva consulta con el Oráculo
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setShowCloudPanel(true);
                                  window.setTimeout(() => {
                                    cloudPanelRef.current?.scrollIntoView({
                                      behavior: "smooth",
                                      block: "start",
                                    });
                                  }, 80);
                                }}
                                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-gold-600/45 bg-night-950/55 px-4 py-2 font-display text-xs font-semibold tracking-wider text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
                              >
                                <Cloud className="h-4 w-4" aria-hidden="true" />
                                Respaldar diálogos en Google Drive
                              </button>
                            </div>
                          </div>
                        )}

                        {openGrimoire === "suenos" && (
                          <aside>
                            <h4 className="font-display text-xl font-bold text-ivory">
                              Añadir apunte o sueño
                            </h4>
                            <p className="mt-1.5 text-base italic leading-relaxed text-plum-300">
                              Anota una sincronicidad, un sueño o una sensación
                              que quieras conservar junto a la luna de hoy.
                            </p>

                            <form
                              onSubmit={handleAddJournalEntry}
                              className="mt-5 space-y-4"
                              noValidate
                            >
                              <div>
                                <label
                                  htmlFor="journal-entry-title"
                                  className="block text-sm italic text-plum-300"
                                >
                                  Título o motivo (opcional)
                                </label>
                                <input
                                  id="journal-entry-title"
                                  value={entryTitle}
                                  onChange={(e) => {
                                    setEntryTitle(e.target.value);
                                    if (entrySavedNotice) {
                                      setEntrySavedNotice(false);
                                    }
                                  }}
                                  placeholder="Ej. Sueño con agua clara / Intuición"
                                  className="mt-1 min-h-[44px] w-full rounded-xl border border-gold-700/45 bg-night-950/75 px-3.5 py-2 text-base text-ivory placeholder:italic placeholder:text-plum-400 focus:border-gold-400 focus:outline-none"
                                />
                              </div>

                              <div>
                                <label
                                  htmlFor="journal-entry-body"
                                  className="block text-sm italic text-plum-300"
                                >
                                  Tu reflexión *
                                </label>
                                <textarea
                                  id="journal-entry-body"
                                  rows={5}
                                  value={entryBody}
                                  onChange={(e) => {
                                    setEntryBody(e.target.value);
                                    if (entryError) setEntryError("");
                                    if (entrySavedNotice) {
                                      setEntrySavedNotice(false);
                                    }
                                  }}
                                  placeholder="Escribe libremente lo que quieras guardar en tu Diario Lunar…"
                                  className="mt-1 w-full rounded-xl border border-gold-700/45 bg-night-950/75 px-3.5 py-2.5 text-base leading-relaxed text-ivory placeholder:italic placeholder:text-plum-400 focus:border-gold-400 focus:outline-none"
                                />
                              </div>

                              {entryError && (
                                <p
                                  className="text-sm italic text-rose-400"
                                  role="alert"
                                >
                                  {entryError}
                                </p>
                              )}

                              {entrySavedNotice && (
                                <div
                                  role="status"
                                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gold-500/45 bg-gold-500/10 px-3.5 py-2.5 text-xs text-gold-200"
                                >
                                  <span>
                                    ✓ Apunte guardado en tu Grimorio Lunar.
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => openGrimoireBook("tiradas")}
                                    className="font-display font-bold underline underline-offset-4 hover:text-ivory"
                                  >
                                    Ver en Grimorio de Tiradas →
                                  </button>
                                </div>
                              )}

                              <button
                                type="submit"
                                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gold-500 px-4 py-2.5 text-center font-display text-xs font-bold leading-snug tracking-wider text-night-950 transition-colors hover:bg-gold-400 sm:whitespace-nowrap"
                              >
                                <Plus className="h-4 w-4" aria-hidden="true" />
                                Guardar en Mi Diario
                              </button>
                            </form>

                            <div className="mt-7 border-t border-gold-700/25 pt-5">
                              <p className="font-display text-xs font-bold uppercase tracking-[0.16em] text-gold-400">
                                Pauta lunar de escritura
                              </p>
                              <p className="mt-1.5 text-base italic leading-relaxed text-parch">
                                {getLunarWritingPrompt(currentMoon)}
                              </p>
                            </div>
                          </aside>
                        )}
                      </div>
                    </div>

                    {/* Pie de página Folio II */}
                    <div className="mt-8 flex items-center justify-between border-t border-gold-700/20 pt-3 font-display text-[11px] uppercase tracking-[0.2em] text-plum-400">
                      <span>Tinta y memoria lunar</span>
                      <span className="tabular-nums">p. II</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Panel opcional desplegable de Google Drive y Google Sheets */}
        {showCloudPanel && (
          <div
            ref={cloudPanelRef}
            className="mt-10 scroll-mt-24 border-t border-gold-700/30 pt-6"
          >
            <Suspense
              fallback={
                <p className="py-8 text-center text-base italic text-plum-300">
                  Abriendo panel de sincronización en la nube…
                </p>
              }
            >
              <WorkspaceVault />
            </Suspense>
          </div>
        )}

        <Reveal className="mt-14">
          <GoldRule />
        </Reveal>
      </div>
    </section>
  );
}
