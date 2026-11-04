import { lazy, Suspense, useMemo, useRef, useState } from "react";
import { Check, Cloud, Copy, Mic, Plus, Sparkles } from "lucide-react";
import type { TarotCardData } from "../data/tarot";
import { useWorkspace } from "../context/WorkspaceContext";
import { useCustomDeck } from "../context/CustomDeckContext";
import { buildCustomNoteReading } from "../services/readingSheetExportService";
import CardFace from "./CardFace";
import MoonPhase, { moonPhase } from "./MoonPhase";
import Reveal, { GoldRule } from "./Reveal";

const WorkspaceVault = lazy(() => import("./WorkspaceVault"));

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

  const [activeTab, setActiveTab] = useState<"readings" | "voice">("readings");
  const [showCloudPanel, setShowCloudPanel] = useState(false);
  const cloudPanelRef = useRef<HTMLDivElement | null>(null);

  const [entryTitle, setEntryTitle] = useState("");
  const [entryBody, setEntryBody] = useState("");
  const [entryError, setEntryError] = useState("");
  const [copiedGrimoire, setCopiedGrimoire] = useState(false);

  const { name: currentMoon } = moonPhase();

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

  const handleCopyGrimoire = async () => {
    if (!alchemicalSummary || sessionReadings.length === 0) return;
    const elementsText = Object.entries(alchemicalSummary.elementCounts)
      .filter(([, c]) => c > 0)
      .map(([el, c]) => `${el}: ${c}`)
      .join(" · ");

    const lines = [
      `📖 Síntesis de mi Grimorio Lunar · Arcana`,
      `Consultas registradas: ${sessionReadings.length} tiradas (${alchemicalSummary.totalCards} cartas extraídas)`,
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

  const handleAddJournalEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryBody.trim()) {
      setEntryError("Escribe al menos una frase o sueño para guardarlo en tu diario.");
      return;
    }
    setEntryError("");
    const custom = buildCustomNoteReading({
      question: entryTitle.trim() || "Apunte íntimo en el Diario Lunar",
      cardsText: "Reflexión personal",
      notes: entryBody.trim(),
    });
    upsertSessionReading({
      ...custom,
      spreadLabel: "Nota del Diario Lunar",
    });
    setEntryTitle("");
    setEntryBody("");
  };

  return (
    <section
      id="diario"
      aria-labelledby="lunar-journal-heading"
      className="relative py-16 sm:py-24"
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
                Cada carta del día, tirada en mesa o conversación con el Oráculo
                queda guardada aquí junto a la fase lunar en que consultaste. Si
                lo deseas, puedes respaldar tu diario en tu cuenta personal de
                Google.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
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
                className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-gold-500/55 bg-night-900/85 px-4 py-2 font-display text-xs font-semibold tracking-wider text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
              >
                <Cloud className="h-4 w-4" />
                {showCloudPanel
                  ? "Ocultar sincronización en la nube"
                  : isConnected
                  ? `Nube conectada (${user?.displayName ?? "Google"})`
                  : "Sincronizar con Google Drive / Sheets"}
              </button>
            </div>
          </div>
        </Reveal>

        {/* Pestañas limpias entre Tiradas guardadas y Conversaciones de Voz */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-b border-gold-700/25 pb-4">
          <div
            className="inline-flex rounded-xl border border-gold-700/45 bg-night-900/85 p-1"
            role="tablist"
            aria-label="Secciones de Mi Diario Lunar"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "readings"}
              onClick={() => setActiveTab("readings")}
              className={`min-h-[40px] whitespace-nowrap rounded-lg px-4 py-1.5 font-display text-xs font-semibold tracking-wider tabular-nums transition-colors ${
                activeTab === "readings"
                  ? "bg-gold-500 text-night-950"
                  : "text-plum-300 hover:text-gold-300"
              }`}
            >
              Tiradas y apuntes ({sessionReadings.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "voice"}
              onClick={() => setActiveTab("voice")}
              className={`min-h-[40px] whitespace-nowrap rounded-lg px-4 py-1.5 font-display text-xs font-semibold tracking-wider tabular-nums transition-colors ${
                activeTab === "voice"
                  ? "bg-gold-500 text-night-950"
                  : "text-plum-300 hover:text-gold-300"
              }`}
            >
              Diálogos de voz ({voiceTranscripts.length})
            </button>
          </div>

          <div className="flex items-center gap-3 text-sm italic text-plum-300">
            <span className="inline-flex items-center gap-1.5">
              <MoonPhase size={15} />
              Hoy bajo {currentMoon.toLowerCase()}
            </span>
            {activeTab === "readings" && sessionReadings.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={clearSessionReadings}
                  className="text-plum-400 underline decoration-plum-500/40 underline-offset-4 hover:text-rose-400"
                >
                  Vaciar tiradas locales
                </button>
              </>
            )}
          </div>
        </div>

        {/* Contenido principal del Diario Lunar */}
        <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-[1.35fr_0.65fr]">
          <div className="min-w-0">
            {activeTab === "readings" ? (
              sessionReadings.length === 0 ? (
                <div className="rounded-2xl border border-gold-700/35 bg-night-900/65 p-7 text-center sm:p-10">
                  <p className="font-display text-xl font-bold text-ivory">
                    Tu Diario Lunar aguarda tu primera consulta
                  </p>
                  <p className="mx-auto mt-2 max-w-md text-lg italic leading-relaxed text-parch">
                    Voltea la Carta del Día o realiza una tirada arriba: cada
                    lectura aparecerá aquí con sus cartas ilustradas y la fase
                    lunar del momento.
                  </p>
                  <a
                    href="#tirada"
                    className="mt-6 inline-flex min-h-[46px] items-center gap-2 whitespace-nowrap rounded-xl bg-gold-500 px-6 py-2.5 font-display text-xs font-bold tracking-wider text-night-950 transition-colors hover:bg-gold-400"
                  >
                    <Sparkles className="h-4 w-4" />
                    Ir a la mesa de tirada
                  </a>
                </div>
              ) : (
                <div className="space-y-4">
                  {alchemicalSummary && (
                    <div className="rounded-2xl border border-gold-600/40 bg-night-950/80 p-5 shadow-xl sm:p-6">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-gold-400">
                            Alquimia Acumulada de tu Grimorio
                          </p>
                          <h4 className="mt-1 font-display text-lg font-bold text-ivory">
                            {alchemicalSummary.topGuideCard
                              ? `Arcano Guía del Ciclo: ${alchemicalSummary.topGuideCard.name}`
                              : "Patrón Alquímico de tus Consultas"}
                          </h4>
                          <p className="mt-1 text-sm italic text-parch">
                            {alchemicalSummary.topGuideCard
                              ? `Esta lámina se ha manifestado ${alchemicalSummary.topGuideCard.count} ${alchemicalSummary.topGuideCard.count === 1 ? "vez" : "veces"} en tus consultas recientes, marcando el pulso de tu sendero.`
                              : "Balance elemental de todas las cartas consultadas en este ciclo."}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={handleCopyGrimoire}
                          className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-gold-600/50 bg-night-900 px-3.5 py-1.5 font-display text-xs font-bold tracking-wider text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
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
                      </div>

                      {/* Elementos acumulados */}
                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-gold-700/25 pt-3.5">
                        <span className="font-display text-[10px] font-bold uppercase tracking-wider text-plum-300">
                          Fuerzas elementales:
                        </span>
                        {Object.entries(alchemicalSummary.elementCounts)
                          .filter(([, count]) => count > 0)
                          .map(([elem, count]) => {
                            const badgeStyles: Record<string, string> = {
                              Fuego:
                                "border-amber-500/40 bg-amber-500/10 text-amber-300",
                              Tierra:
                                "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
                              Aire:
                                "border-sky-500/40 bg-sky-500/10 text-sky-300",
                              Agua:
                                "border-blue-500/40 bg-blue-500/10 text-blue-300",
                              Éter:
                                "border-purple-500/40 bg-purple-500/10 text-purple-300",
                            };
                            return (
                              <span
                                key={elem}
                                className={`rounded-lg border px-2.5 py-1 font-display text-xs font-bold ${
                                  badgeStyles[elem] ??
                                  "border-gold-600/40 text-gold-300"
                                }`}
                              >
                                {elem}: {count}{" "}
                                <span className="font-normal opacity-70">
                                  (
                                  {Math.round(
                                    (count /
                                      (alchemicalSummary.totalCards || 1)) *
                                      100
                                  )}
                                  %)
                                </span>
                              </span>
                            );
                          })}
                      </div>
                    </div>
                  )}

                  {sessionReadings.map((item) => {
                    const receipt = exportReceipts[item.id];
                    const isExporting = exportingReadingId === item.id;
                    return (
                      <article
                        key={item.id}
                        className="rounded-2xl border border-gold-700/35 bg-night-900/75 p-5 sm:p-6"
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

                        <h3 className="mt-2 font-display text-xl font-bold text-ivory">
                          {item.question}
                        </h3>

                        {item.cards.length > 0 && (
                          <div className="mt-4 flex flex-wrap gap-3">
                            {item.cards.map((entry, idx) => {
                              const resolved = resolveCard(entry.card);
                              return (
                                <div
                                  key={`${item.id}-${entry.card.id}-${idx}`}
                                  className="flex items-center gap-2.5 rounded-xl border border-gold-700/25 bg-night-950/70 p-2 pr-3"
                                >
                                  <div
                                    className={`w-10 shrink-0 ${
                                      entry.reversed ? "rotate-180" : ""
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

                        <p className="mt-4 text-base leading-relaxed text-parch sm:text-lg">
                          {item.synthesis}
                        </p>

                        {item.personalNotes && (
                          <p className="mt-3 border-t border-gold-700/20 pt-3 text-base italic text-gold-200">
                            Nota personal: «{item.personalNotes}»
                          </p>
                        )}

                        <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-gold-700/25 pt-4">
                          <button
                            type="button"
                            onClick={() =>
                              openVoiceOracle({
                                title: `Relectura · ${item.spreadLabel}`,
                                question: item.question,
                                drawnCards: item.cards.map((c) => ({
                                  card: resolveCard(c.card),
                                  reversed: c.reversed,
                                })),
                                extraNotes: item.synthesis,
                              })
                            }
                            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-gold-500/20 px-3.5 py-1.5 font-display text-xs font-bold tracking-wider text-gold-200 transition-colors hover:bg-gold-500 hover:text-night-950"
                          >
                            <Mic className="h-3.5 w-3.5" />
                            Retomar por Voz
                          </button>

                          <button
                            type="button"
                            disabled={isExporting}
                            onClick={() => requestExportReadingToSheet(item)}
                            className="inline-flex min-h-[40px] shrink-0 items-center whitespace-nowrap rounded-lg border border-gold-700/50 px-3.5 py-1.5 font-display text-xs font-semibold tracking-wider text-plum-300 transition-colors hover:border-gold-400 hover:text-gold-300 disabled:opacity-60"
                          >
                            {isExporting
                              ? "Respaldando…"
                              : receipt
                              ? "Actualizar respaldo"
                              : "Respaldar en Sheets"}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )
            ) : voiceTranscripts.length === 0 ? (
              <div className="rounded-2xl border border-gold-700/35 bg-night-900/65 p-7 text-center sm:p-10">
                <p className="font-display text-xl font-bold text-ivory">
                  Aún no has guardado conversaciones con el Oráculo
                </p>
                <p className="mx-auto mt-2 max-w-md text-lg italic leading-relaxed text-parch">
                  Abre la Cámara de Voz para dialogar a viva voz o por escrito;
                  todas tus sesiones quedarán archivadas aquí automáticamente.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    openVoiceOracle({ title: "Nueva consulta con el Oráculo" })
                  }
                  className="mt-6 inline-flex min-h-[46px] items-center gap-2 whitespace-nowrap rounded-xl bg-gold-500 px-6 py-2.5 font-display text-xs font-bold tracking-wider text-night-950 transition-colors hover:bg-gold-400"
                >
                  <Mic className="h-4 w-4" />
                  Abrir Cámara del Oráculo
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {voiceTranscripts.map((session) => (
                  <article
                    key={session.id}
                    className="rounded-2xl border border-gold-700/35 bg-night-900/75 p-5 sm:p-6"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm italic text-plum-300 tabular-nums">
                      <span>
                        {new Date(session.updatedAt).toLocaleString("es-ES")} ·{" "}
                        {session.moonPhaseName} · Voz {session.voice}
                      </span>
                      <span>{session.turns.length} intervenciones</span>
                    </div>
                    <h3 className="mt-1.5 font-display text-xl font-bold text-ivory">
                      {session.title}
                    </h3>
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
                    {session.turns[session.turns.length - 1] && (
                      <p className="mt-3 line-clamp-3 text-base italic leading-relaxed text-parch">
                        «{session.turns[session.turns.length - 1].text}»
                      </p>
                    )}
                    <div className="mt-4 border-t border-gold-700/25 pt-3">
                      <button
                        type="button"
                        onClick={() =>
                          openVoiceOracle({
                            title: session.title,
                            question: session.question,
                          })
                        }
                        className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-gold-500/20 px-3.5 py-1.5 font-display text-xs font-bold tracking-wider text-gold-200 transition-colors hover:bg-gold-500 hover:text-night-950"
                      >
                        <Mic className="h-3.5 w-3.5" />
                        Abrir en Cámara del Oráculo
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

          {/* Columna lateral: Escribir apunte íntimo o sueño en el Diario */}
          <aside className="rounded-2xl border border-gold-700/35 bg-night-900/65 p-5 sm:p-6">
            <h3 className="font-display text-lg font-bold text-ivory">
              Añadir apunte o sueño
            </h3>
            <p className="mt-1.5 text-base italic leading-relaxed text-plum-300">
              Anota una sincronicidad, un sueño o una sensación que quieras
              recordar junto a la luna de hoy.
            </p>

            <form onSubmit={handleAddJournalEntry} className="mt-4 space-y-3" noValidate>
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
                  onChange={(e) => setEntryTitle(e.target.value)}
                  placeholder="Ej. Sueño con agua clara / Intuición"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-gold-700/45 bg-night-950/90 px-3.5 py-2 text-base text-ivory placeholder:italic placeholder:text-plum-400 focus:border-gold-400 focus:outline-none"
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
                  rows={4}
                  value={entryBody}
                  onChange={(e) => {
                    setEntryBody(e.target.value);
                    if (entryError) setEntryError("");
                  }}
                  placeholder="Escribe libremente lo que quieras guardar en tu Diario Lunar…"
                  className="mt-1 w-full rounded-xl border border-gold-700/45 bg-night-950/90 px-3.5 py-2.5 text-base text-ivory placeholder:italic placeholder:text-plum-400 focus:border-gold-400 focus:outline-none"
                />
              </div>

              {entryError && (
                <p className="text-sm italic text-rose-400" role="alert">
                  {entryError}
                </p>
              )}

              <button
                type="submit"
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gold-500 px-4 py-2.5 font-display text-xs font-bold tracking-wider text-night-950 transition-colors hover:bg-gold-400"
              >
                <Plus className="h-4 w-4" />
                Guardar en Mi Diario
              </button>
            </form>
          </aside>
        </div>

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
