import { useEffect, useMemo, useState } from "react";
import type { TarotCardData } from "../data/tarot";
import {
  filterVoiceSessions,
  type VoiceTranscriptCardSnapshot,
  type VoiceTranscriptSession,
} from "../lib/voiceTranscriptHistory";
import CardFace from "./CardFace";

interface VoiceTranscriptHistoryPanelProps {
  sessions: VoiceTranscriptSession[];
  activeSessionId: string;
  resolvedDeck: TarotCardData[];
  isConnected: boolean;
  isLoggingIn: boolean;
  syncingVoiceTranscripts: boolean;
  onResumeSession: (session: VoiceTranscriptSession) => void;
  onSaveToDrive: (session: VoiceTranscriptSession) => void;
  onExportToSheets: (session: VoiceTranscriptSession) => void;
  onDeleteSession: (
    sessionId: string,
    opts?: { alsoTrashInDrive?: boolean }
  ) => void;
  onSyncFromDrive: () => void;
  onConnectWorkspace: () => void;
  onStartNewReading: () => void;
}

function formatSessionDate(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  return new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(ts));
}

function formatTurnTime(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "";
  return new Intl.DateTimeFormat("es-ES", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(ts));
}

function findDeckCard(
  snapshot: VoiceTranscriptCardSnapshot,
  resolvedDeck: TarotCardData[]
): TarotCardData | undefined {
  const byId = resolvedDeck.find((c) => c.id === snapshot.cardId);
  if (byId) return byId;
  const normTarget = snapshot.name.trim().toLowerCase();
  return resolvedDeck.find((c) => c.name.trim().toLowerCase() === normTarget);
}

export default function VoiceTranscriptHistoryPanel({
  sessions,
  activeSessionId,
  resolvedDeck,
  isConnected,
  isLoggingIn,
  syncingVoiceTranscripts,
  onResumeSession,
  onSaveToDrive,
  onExportToSheets,
  onDeleteSession,
  onSyncFromDrive,
  onConnectWorkspace,
  onStartNewReading,
}: VoiceTranscriptHistoryPanelProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(
    sessions[0]?.id ?? null
  );
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const filteredSessions = useMemo(
    () => filterVoiceSessions(sessions, searchQuery),
    [sessions, searchQuery]
  );

  useEffect(() => {
    if (filteredSessions.length === 0) {
      setSelectedId(null);
      return;
    }
    const stillVisible = filteredSessions.some((s) => s.id === selectedId);
    if (!stillVisible) {
      setSelectedId(filteredSessions[0].id);
    }
  }, [filteredSessions, selectedId]);

  const selectedSession = useMemo(
    () => filteredSessions.find((s) => s.id === selectedId) ?? null,
    [filteredSessions, selectedId]
  );

  return (
    <div className="space-y-5">
      {/* Barra de espacio de trabajo y filtro */}
      <div className="space-y-3 border-b border-gold-700/25 pb-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h4 className="font-display text-base font-semibold text-ivory">
              Archivo de lecturas guiadas
            </h4>
            <p className="text-sm text-plum-300">
              Tus diálogos se guardan en tu espacio local y pueden respaldarse en Google Drive.
            </p>
          </div>

          {isConnected ? (
            <button
              type="button"
              onClick={onSyncFromDrive}
              disabled={syncingVoiceTranscripts}
              className="min-h-[44px] shrink-0 whitespace-nowrap rounded-xl border border-gold-500/55 px-4 py-2 font-display text-xs font-semibold tracking-wider text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950 disabled:opacity-50"
            >
              {syncingVoiceTranscripts
                ? "Sincronizando…"
                : "Sincronizar con Drive"}
            </button>
          ) : (
            <button
              type="button"
              onClick={onConnectWorkspace}
              disabled={isLoggingIn}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2.5 whitespace-nowrap rounded-xl border border-gold-500/50 bg-night-950 px-4 py-2 text-sm font-medium text-ivory transition-colors hover:border-gold-400 disabled:opacity-50"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 48 48"
                className="h-4 w-4 shrink-0"
                aria-hidden="true"
              >
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              <span>{isLoggingIn ? "Conectando…" : "Conectar Google Drive"}</span>
            </button>
          )}
        </div>

        {sessions.length > 0 && (
          <div className="flex items-center gap-2">
            <label htmlFor="voice-history-search" className="sr-only">
              Buscar en transcripciones guardadas
            </label>
            <input
              id="voice-history-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por pregunta, carta, voz o palabras del diálogo…"
              className="min-h-[44px] w-full rounded-xl border border-gold-700/45 bg-night-950/90 px-4 py-2 text-base text-ivory placeholder:italic placeholder:text-plum-400 focus:border-gold-400 focus:outline-none"
            />
            {searchQuery.trim() !== "" && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="min-h-[44px] shrink-0 whitespace-nowrap rounded-xl border border-gold-700/45 px-3.5 py-2 text-sm text-plum-300 transition-colors hover:border-gold-400 hover:text-gold-300"
              >
                Limpiar
              </button>
            )}
          </div>
        )}
      </div>

      {/* Estados vacíos */}
      {sessions.length === 0 ? (
        <div className="rounded-2xl border border-gold-700/30 bg-night-950/60 px-5 py-8 text-center">
          <p className="font-display text-lg font-semibold text-ivory">
            Aún no hay lecturas registradas en tu historial
          </p>
          <p className="mx-auto mt-2 max-w-md text-base leading-relaxed text-plum-300">
            Inicia una conversación hablada o escrita con el Oráculo. Cada intercambio se guardará automáticamente aquí para que puedas retomarlo cuando quieras.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onStartNewReading}
              className="min-h-[44px] whitespace-nowrap rounded-xl bg-gold-500 px-5 py-2.5 font-display text-xs font-bold tracking-wider text-night-950 transition-colors hover:bg-gold-400"
            >
              Iniciar una consulta
            </button>
            {isConnected && (
              <button
                type="button"
                onClick={onSyncFromDrive}
                disabled={syncingVoiceTranscripts}
                className="min-h-[44px] whitespace-nowrap rounded-xl border border-gold-600/50 px-4 py-2.5 font-display text-xs font-semibold tracking-wider text-gold-300 hover:border-gold-400"
              >
                Importar desde Drive
              </button>
            )}
          </div>
        </div>
      ) : filteredSessions.length === 0 ? (
        <div className="rounded-2xl border border-gold-700/30 bg-night-950/60 px-5 py-7 text-center">
          <p className="text-base text-ivory">
            Ninguna transcripción coincide con «{searchQuery.trim()}».
          </p>
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="mt-3 min-h-[44px] whitespace-nowrap rounded-xl border border-gold-600/50 px-4 py-2 font-display text-xs font-semibold tracking-wider text-gold-300 hover:bg-gold-500 hover:text-night-950"
          >
            Limpiar búsqueda
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Lista de sesiones guardadas */}
          <div
            className="divide-y divide-gold-700/20 rounded-2xl border border-gold-700/35 bg-night-950/55"
            role="list"
            aria-label="Sesiones de voz guardadas"
          >
            {filteredSessions.map((session) => {
              const isSelected = selectedSession?.id === session.id;
              const isCurrentActive = session.id === activeSessionId;
              const turnLabel =
                session.turns.length === 1
                  ? "1 intervención"
                  : `${session.turns.length} intervenciones`;

              return (
                <div key={session.id} role="listitem">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(session.id);
                      setPendingDeleteId(null);
                    }}
                    aria-expanded={isSelected}
                    className={`flex w-full flex-col gap-1 px-4 py-3.5 text-left transition-colors sm:px-5 ${
                      isSelected
                        ? "bg-night-800/85"
                        : "hover:bg-night-900/70"
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="truncate font-display text-base font-semibold text-ivory">
                        {session.title}
                      </span>
                      <span className="shrink-0 text-xs text-gold-300 tabular-nums">
                        {isCurrentActive ? "Sesión actual · " : ""}
                        {formatSessionDate(session.updatedAt)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-plum-300 tabular-nums">
                      <span>Voz {session.voice}</span>
                      <span aria-hidden="true">·</span>
                      <span>{turnLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {session.driveFileId
                          ? "Respaldado en Drive"
                          : "Guardado en tu espacio"}
                      </span>
                      {session.exportedToSheets && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Exportado a Sheets</span>
                        </>
                      )}
                    </div>
                  </button>

                  {/* Detalle expandido de la sesión seleccionada */}
                  {isSelected && (
                    <div className="space-y-4 border-t border-gold-700/25 bg-night-900/75 px-4 py-4 sm:px-5">
                      {/* Contexto y cartas de la sesión */}
                      <div className="space-y-3">
                        <div className="text-sm text-parch">
                          <span className="font-display text-xs font-semibold tracking-wider text-gold-400">
                            Intención:{" "}
                          </span>
                          <span>{session.question}</span>
                          <span className="mx-2 text-plum-400" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-plum-300">
                            {session.moonPhaseName}
                          </span>
                        </div>

                        {session.cards.length > 0 && (
                          <div className="flex flex-wrap items-center gap-3 pt-1">
                            {session.cards.map((cardSnap, idx) => {
                              const fullCard = findDeckCard(
                                cardSnap,
                                resolvedDeck
                              );
                              return (
                                <div
                                  key={`${cardSnap.cardId}-${idx}`}
                                  className="flex items-center gap-2.5"
                                >
                                  {fullCard && (
                                    <div
                                      className={`w-10 shrink-0 ${
                                        cardSnap.reversed ? "rotate-180" : ""
                                      }`}
                                    >
                                      <CardFace
                                        card={fullCard}
                                        className="w-full rounded"
                                      />
                                    </div>
                                  )}
                                  <div className="min-w-0 text-xs">
                                    <p className="font-display font-semibold text-gold-300">
                                      {cardSnap.position
                                        ? `${cardSnap.position}: `
                                        : ""}
                                      {cardSnap.name}
                                    </p>
                                    <p className="text-plum-300">
                                      {cardSnap.reversed
                                        ? "Invertida"
                                        : "Al derecho"}
                                    </p>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Registro íntegro de la conversación */}
                      <div
                        className="max-h-60 divide-y divide-gold-700/20 overflow-y-auto border-y border-gold-700/25 py-1"
                        aria-label={`Registro de conversación: ${session.title}`}
                      >
                        {session.turns.map((turn) => {
                          const timeLabel = formatTurnTime(turn.timestamp);
                          return (
                            <div
                              key={turn.id}
                              className={`py-3 text-base leading-relaxed ${
                                turn.role === "oracle"
                                  ? "italic text-gold-200"
                                  : "text-ivory"
                              }`}
                            >
                              <div className="mb-1 flex items-baseline justify-between gap-2 not-italic">
                                <span className="font-display text-[11px] font-bold tracking-wider text-gold-400">
                                  {turn.role === "oracle" ? "Oráculo" : "Tú"}
                                </span>
                                {timeLabel && (
                                  <span className="text-[11px] text-plum-300 tabular-nums">
                                    {timeLabel}
                                  </span>
                                )}
                              </div>
                              <p>{turn.text}</p>
                            </div>
                          );
                        })}
                      </div>

                      {/* Acciones de revisita, respaldo y borrado */}
                      {pendingDeleteId === session.id ? (
                        <div
                          className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-rose-400/40 bg-night-950/90 px-3.5 py-3"
                          role="alert"
                        >
                          <p className="text-sm text-ivory">
                            ¿Eliminar esta transcripción de tu historial?
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteSession(session.id);
                                setPendingDeleteId(null);
                              }}
                              className="min-h-[44px] whitespace-nowrap rounded-xl bg-rose-500/90 px-3.5 py-2 font-display text-xs font-bold tracking-wider text-ivory hover:bg-rose-500"
                            >
                              Confirmar borrado
                            </button>
                            {session.driveFileId && isConnected && (
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteSession(session.id, {
                                    alsoTrashInDrive: true,
                                  });
                                  setPendingDeleteId(null);
                                }}
                                className="min-h-[44px] whitespace-nowrap rounded-xl border border-rose-400/60 px-3.5 py-2 font-display text-xs font-semibold tracking-wider text-rose-300 hover:bg-rose-500/20"
                              >
                                Borrar también en Drive
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setPendingDeleteId(null)}
                              className="min-h-[44px] whitespace-nowrap rounded-xl border border-gold-700/50 px-3.5 py-2 text-xs text-plum-300 hover:text-ivory"
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2.5 pt-1">
                          <button
                            type="button"
                            onClick={() => onResumeSession(session)}
                            className="min-h-[44px] shrink-0 whitespace-nowrap rounded-xl bg-gold-500 px-4 py-2 font-display text-xs font-bold tracking-wider text-night-950 transition-colors hover:bg-gold-400"
                          >
                            Retomar lectura
                          </button>

                          <button
                            type="button"
                            onClick={() => onSaveToDrive(session)}
                            className="min-h-[44px] shrink-0 whitespace-nowrap rounded-xl border border-gold-600/50 px-3.5 py-2 font-display text-xs font-semibold tracking-wider text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
                          >
                            {session.driveFileId
                              ? "Actualizar en Drive"
                              : "Guardar en Drive"}
                          </button>

                          {session.driveWebViewLink && (
                            <a
                              href={session.driveWebViewLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-xl border border-gold-700/50 px-3.5 py-2 font-display text-xs font-semibold tracking-wider text-parch transition-colors hover:border-gold-400 hover:text-gold-300"
                            >
                              Abrir en Drive ↗
                            </a>
                          )}

                          <button
                            type="button"
                            onClick={() => onExportToSheets(session)}
                            className="min-h-[44px] shrink-0 whitespace-nowrap rounded-xl border border-gold-700/50 px-3.5 py-2 font-display text-xs font-semibold tracking-wider text-parch transition-colors hover:border-gold-400 hover:text-gold-300"
                          >
                            Exportar a Sheets
                          </button>

                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(session.id)}
                            aria-label={`Eliminar transcripción ${session.title}`}
                            className="min-h-[44px] shrink-0 whitespace-nowrap rounded-xl border border-gold-700/40 px-3.5 py-2 font-display text-xs font-semibold tracking-wider text-plum-300 transition-colors hover:border-rose-400/70 hover:text-rose-300"
                          >
                            Eliminar
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
