import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useWorkspace } from "../context/WorkspaceContext";
import {
  readDriveFileText,
  type DriveFileItem,
} from "../lib/workspaceApi";
import {
  buildCustomNoteReading,
  TAROT_SHEET_HEADERS,
} from "../services/readingSheetExportService";
import { acquireScrollLock } from "../lib/scrollLock";
import GoogleSignInButton from "./GoogleSignInButton";

function describeMimeType(mime: string): string {
  if (mime === "application/vnd.google-apps.spreadsheet") return "Google Sheets";
  if (mime === "application/vnd.google-apps.document") return "Google Docs";
  if (mime === "application/vnd.google-apps.folder") return "Carpeta";
  if (mime.includes("markdown") || mime.includes("text/")) return "Pergamino de texto";
  if (mime.startsWith("image/")) return "Lámina / Imagen";
  if (mime.includes("pdf")) return "PDF";
  return "Archivo de Drive";
}

function canPreviewAsText(file: DriveFileItem): boolean {
  return (
    file.mimeType === "application/vnd.google-apps.document" ||
    file.mimeType.startsWith("text/") ||
    file.name.endsWith(".md") ||
    file.name.endsWith(".txt")
  );
}

export default function WorkspaceVault() {
  const {
    user,
    isConnected,
    isLoggingIn,
    loadingWorkspace,
    loadingSheetRows,
    loadingDriveFiles,
    exportingReadingId,
    spreadsheets,
    selectedSpreadsheet,
    selectedSheetTab,
    sheetRows,
    driveFiles,
    driveFilter,
    driveSearch,
    arcanaFolder,
    sessionReadings,
    exportReceipts,
    handleLogin,
    handleLogout,
    refreshDriveFiles,
    refreshSpreadsheets,
    selectSpreadsheetById,
    selectSheetTab,
    reloadCurrentSheetRows,
    ensureFolderInDrive,
    createNewJournalInSheets,
    requestExportReadingToSheet,
    requestExportBatchToSheet,
    requestSaveManuscriptToDrive,
    requestDeleteSheetRow,
    requestRenameDriveFile,
    requestTrashDriveFile,
    setDriveFilter,
    setDriveSearch,
  } = useWorkspace();

  const [activeTab, setActiveTab] = useState<"sheets" | "drive">("sheets");

  // Formulario rápido de nueva hoja / nota para Sheets
  const [newSheetTitle, setNewSheetTitle] = useState("");
  const [creatingSheet, setCreatingSheet] = useState(false);
  const [manualQuestion, setManualQuestion] = useState("");
  const [manualCards, setManualCards] = useState("");
  const [manualNotes, setManualNotes] = useState("");

  // Formulario rápido de nuevo pergamino en Drive
  const [docTitle, setDocTitle] = useState("");
  const [docBody, setDocBody] = useState("");
  const [asGoogleDoc, setAsGoogleDoc] = useState(true);

  // Vista previa y renombrado en Drive
  const [previewFile, setPreviewFile] = useState<{
    file: DriveFileItem;
    content: string;
  } | null>(null);
  const [previewLoadingId, setPreviewLoadingId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");

  useEffect(() => {
    if (!previewFile) return;
    const releaseScroll = acquireScrollLock();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewFile(null);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      releaseScroll();
    };
  }, [previewFile]);

  const handleCreateSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingSheet(true);
    try {
      await createNewJournalInSheets(newSheetTitle);
      setNewSheetTitle("");
    } finally {
      setCreatingSheet(false);
    }
  };

  const handleAddManualRow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualQuestion.trim() && !manualCards.trim() && !manualNotes.trim()) return;
    const customEntry = buildCustomNoteReading({
      question: manualQuestion,
      cardsText: manualCards,
      notes: manualNotes.trim() || manualQuestion.trim() || "Registro manual desde Arcana",
    });
    await requestExportReadingToSheet(customEntry);
    setManualQuestion("");
    setManualCards("");
    setManualNotes("");
  };

  const handleCreateDriveManuscript = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docBody.trim()) return;
    const stamp = new Date().toISOString().slice(0, 10);
    const title = docTitle.trim() || `Pergamino Arcana · ${stamp}`;
    await requestSaveManuscriptToDrive({
      name: asGoogleDoc ? title : `${title}.md`,
      content: `# ${title}\nFecha: ${new Date().toLocaleString("es-ES")}\n\n${docBody.trim()}\n`,
      asGoogleDoc,
    });
    setDocTitle("");
    setDocBody("");
  };

  const handleOpenPreview = async (file: DriveFileItem) => {
    setPreviewLoadingId(file.id);
    try {
      const content = await readDriveFileText(file);
      setPreviewFile({ file, content });
    } catch {
      setPreviewFile({
        file,
        content: "No se pudo previsualizar el contenido de texto de este archivo.",
      });
    } finally {
      setPreviewLoadingId(null);
    }
  };

  const handleFilterChange = async (
    nextFilter: "all" | "folder" | "spreadsheets" | "documents" | "images"
  ) => {
    setDriveFilter(nextFilter);
    await refreshDriveFiles({ filter: nextFilter, search: driveSearch });
  };

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await refreshDriveFiles({ filter: driveFilter, search: driveSearch });
  };

  const pendingReadings = sessionReadings.filter((r) => !exportReceipts[r.id]);

  const headers = sheetRows[0] ?? [...TAROT_SHEET_HEADERS];
  const dataRows = sheetRows.length > 1 ? sheetRows.slice(1) : [];

  return (
    <div className="modal-in relative pt-2">
      <div className="relative">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="font-display text-xs font-semibold tracking-wider text-gold-400">
              Archivo en la nube · Google Workspace
            </p>
            <h3 className="mt-2 font-display text-2xl font-bold text-ivory sm:text-3xl">
              Bitácora en Sheets y Bóveda en Drive
            </h3>
            <p className="mt-3 max-w-2xl text-lg italic leading-relaxed text-parch">
              Exporta tus tiradas completadas y el augurio diario a una hoja conectada de{" "}
              <strong className="not-italic text-gold-300">Google Sheets</strong> o conserva
              pergaminos completos en tu{" "}
              <strong className="not-italic text-gold-300">Google Drive</strong>.
            </p>
          </div>

          {isConnected && user && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-gold-700/40 bg-night-800/80 px-4 py-2.5">
              {user.photoURL && (
                <img
                  src={user.photoURL}
                  alt=""
                  className="h-8 w-8 rounded-full border border-gold-500/60"
                  referrerPolicy="no-referrer"
                />
              )}
              <div className="text-left">
                <p className="font-display text-xs font-bold tracking-wider text-gold-300">
                  {user.displayName || "Cuenta conectada"}
                </p>
                <p className="text-sm italic text-plum-300">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="ml-2 min-h-[44px] rounded-lg border border-gold-600/40 px-3.5 py-2 font-display text-xs font-semibold tracking-wider text-plum-300 transition-colors hover:border-rose-400/60 hover:text-rose-400"
              >
                Desconectar
              </button>
            </div>
          )}
        </div>

        {!isConnected ? (
          <div className="mt-8">
            <div className="rounded-xl border border-gold-600/45 bg-gradient-to-b from-night-800/90 to-night-900/90 p-7 text-center shadow-[0_24px_60px_rgba(0,0,0,0.45)] md:p-10">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-gold-500/50 bg-gold-500/10 text-gold-300">
                <svg
                  viewBox="0 0 24 24"
                  className="h-7 w-7"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  aria-hidden="true"
                >
                  <path
                    d="M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <h3 className="mt-5 font-display text-2xl font-bold text-ivory md:text-3xl">
                Conecta tu diario personal en la nube
              </h3>
              <p className="mx-auto mt-3 max-w-xl text-lg italic leading-relaxed text-parch">
                Inicia sesión con Google para vincular una hoja de cálculo de Google Sheets,
                exportar tus lecturas completadas{sessionReadings.length > 0 ? ` (${sessionReadings.length} lista${sessionReadings.length === 1 ? "" : "s"} en esta sesión)` : ""} y organizar tus pergaminos en Google Drive.
              </p>

              <div className="mt-7 flex justify-center">
                <GoogleSignInButton
                  onClick={handleLogin}
                  disabled={isLoggingIn}
                  label={isLoggingIn ? "Conectando con Google…" : "Sign in with Google"}
                />
              </div>

              <div className="mx-auto mt-8 grid max-w-2xl gap-4 border-t border-gold-700/30 pt-6 text-left sm:grid-cols-2">
                <div className="rounded-lg border border-gold-700/30 bg-night-950/50 p-4">
                  <p className="font-display text-[11px] font-bold uppercase tracking-[0.25em] text-gold-400">
                    Exportación a Google Sheets
                  </p>
                  <p className="mt-1 text-base italic text-plum-300">
                    Registra fecha, fase lunar, pregunta, cartas (Pasado, Presente, Futuro),
                    orientaciones, elementos y síntesis en tu hoja conectada.
                  </p>
                </div>
                <div className="rounded-lg border border-gold-700/30 bg-night-950/50 p-4">
                  <p className="font-display text-[11px] font-bold uppercase tracking-[0.25em] text-gold-400">
                    Bóveda en Google Drive
                  </p>
                  <p className="mt-1 text-base italic text-plum-300">
                    Organiza hojas y pergaminos en una carpeta dedicada de Arcana, previsualiza
                    documentos y gestiona tus archivos.
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-10 space-y-8">
            {/* Conmutador entre Google Sheets y Google Drive */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="grid w-full grid-cols-2 rounded-xl border border-gold-700/50 bg-night-800/80 p-1 sm:inline-flex sm:w-auto" role="group" aria-label="Secciones de Google Workspace">
                <button
                  type="button"
                  onClick={() => setActiveTab("sheets")}
                  aria-pressed={activeTab === "sheets"}
                  className={`min-h-[44px] rounded-lg px-3 py-2 font-display text-[11px] font-semibold uppercase tracking-[0.15em] transition-all sm:px-5 sm:text-[12px] ${
                    activeTab === "sheets"
                      ? "bg-gold-500 text-night-950 shadow-[0_0_20px_rgba(217,179,108,0.3)]"
                      : "text-plum-300 hover:text-gold-300"
                  }`}
                >
                  Bitácora Sheets ({spreadsheets.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("drive")}
                  aria-pressed={activeTab === "drive"}
                  className={`min-h-[44px] rounded-lg px-3 py-2 font-display text-[11px] font-semibold uppercase tracking-[0.15em] transition-all sm:px-5 sm:text-[12px] ${
                    activeTab === "drive"
                      ? "bg-gold-500 text-night-950 shadow-[0_0_20px_rgba(217,179,108,0.3)]"
                      : "text-plum-300 hover:text-gold-300"
                  }`}
                >
                  Bóveda Drive ({driveFiles.length})
                </button>
              </div>

              {loadingWorkspace && (
                <p className="font-display text-[11px] uppercase tracking-[0.25em] text-gold-300">
                  Sincronizando con Google Workspace…
                </p>
              )}
            </div>

            {activeTab === "sheets" && (
              <div className="space-y-6">
                {/* Cola de lecturas completadas en esta sesión listas para exportar */}
                {sessionReadings.length > 0 && (
                  <div className="rounded-xl border border-gold-500/45 bg-night-800/85 p-5 md:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-display text-[11px] font-bold uppercase tracking-[0.28em] text-gold-400">
                          Lecturas completadas en esta sesión ({sessionReadings.length})
                        </p>
                        <p className="mt-1 text-sm italic text-plum-300">
                          Expórtalas individualmente o en bloque a la hoja y pestaña conectadas abajo.
                        </p>
                      </div>
                      {pendingReadings.length > 0 && (
                        <button
                          type="button"
                          onClick={() => requestExportBatchToSheet(pendingReadings)}
                          className="min-h-[44px] rounded-full bg-gold-500 px-5 py-2 font-display text-[11px] font-bold uppercase tracking-[0.18em] text-night-950 transition-all hover:brightness-110"
                        >
                          Exportar pendientes ({pendingReadings.length})
                        </button>
                      )}
                    </div>

                    <div className="mt-4 space-y-2.5">
                      {sessionReadings.map((reading) => {
                        const receipt = exportReceipts[reading.id];
                        const isBusy = exportingReadingId === reading.id;
                        return (
                          <div
                            key={reading.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gold-700/35 bg-night-900/65 px-4 py-3"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-display text-sm font-semibold text-ivory">
                                {reading.spreadLabel} ·{" "}
                                <span className="text-gold-300">
                                  {reading.cards.map((c) => c.card.name).join(" · ") || reading.question}
                                </span>
                              </p>
                              <p className="truncate text-sm italic text-plum-300">
                                {reading.displayDate} · {reading.moonPhaseName} · «{reading.question}»
                              </p>
                            </div>
                            <div className="flex items-center gap-3">
                              {receipt ? (
                                <span className="text-xs italic text-sage-400">
                                  ✓ {receipt.updatedRange}
                                </span>
                              ) : (
                                <span className="text-xs italic text-plum-400">Pendiente</span>
                              )}
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => requestExportReadingToSheet(reading)}
                                className="min-h-[44px] rounded-full border border-gold-500/60 px-4 py-1.5 font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950 disabled:opacity-50"
                              >
                                {isBusy ? "Exportando…" : receipt ? "Reexportar" : "Exportar"}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Selector / creador de Hoja de Google Sheets */}
                <div className="grid gap-6 rounded-xl border border-gold-700/40 bg-night-800/75 p-6 lg:grid-cols-[1.2fr_1fr]">
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <label
                        htmlFor="arcana-sheet-select"
                        className="font-display text-[11px] font-bold uppercase tracking-[0.28em] text-gold-400"
                      >
                        Hoja de cálculo conectada
                      </label>
                      <button
                        type="button"
                        onClick={refreshSpreadsheets}
                        className="inline-flex min-h-[44px] items-center px-2 font-display text-[11px] uppercase tracking-[0.2em] text-plum-300 hover:text-gold-300"
                      >
                        ↻ Actualizar lista
                      </button>
                    </div>

                    {spreadsheets.length > 0 ? (
                      <select
                        id="arcana-sheet-select"
                        value={selectedSpreadsheet?.spreadsheetId ?? ""}
                        onChange={(e) => {
                          if (e.target.value) selectSpreadsheetById(e.target.value);
                        }}
                        className="mt-2 min-h-[44px] w-full rounded-lg border border-gold-700/50 bg-night-900/90 px-4 py-2.5 text-ivory focus:border-gold-400 focus:outline-none"
                      >
                        <option value="" disabled>
                          Selecciona una hoja de Google Sheets…
                        </option>
                        {spreadsheets.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <p className="mt-2 text-base italic text-plum-300">
                        No se encontraron hojas de cálculo recientes. Crea tu primera bitácora a la
                        derecha.
                      </p>
                    )}

                    {/* Selector dinámico de pestañas reales del documento */}
                    {selectedSpreadsheet && selectedSpreadsheet.sheets.length > 0 && (
                      <div className="mt-4">
                        <span className="font-display text-[11px] font-bold uppercase tracking-[0.22em] text-plum-300">
                          Pestañas de «{selectedSpreadsheet.title}»
                        </span>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          {selectedSpreadsheet.sheets.map((tab) => {
                            const active = selectedSheetTab?.sheetId === tab.sheetId;
                            return (
                              <button
                                key={tab.sheetId}
                                type="button"
                                aria-pressed={active}
                                onClick={() => selectSheetTab(tab)}
                                className={`min-h-[44px] rounded-full border px-4 py-2 font-display text-[11px] uppercase tracking-[0.16em] transition-colors ${
                                  active
                                    ? "border-gold-400 bg-gold-500/20 text-gold-200"
                                    : "border-gold-700/40 text-plum-300 hover:border-gold-500/60 hover:text-gold-300"
                                }`}
                              >
                                {tab.title}
                              </button>
                            );
                          })}
                          {selectedSpreadsheet.spreadsheetUrl && (
                            <a
                              href={selectedSpreadsheet.spreadsheetUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ml-auto inline-flex min-h-[44px] items-center px-2 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-300 hover:text-gold-200"
                            >
                              Abrir en Google Sheets ↗
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Crear nueva hoja */}
                  <form
                    onSubmit={handleCreateSheet}
                    className="rounded-lg border border-gold-700/35 bg-night-900/60 p-4"
                  >
                    <p className="font-display text-[11px] font-bold uppercase tracking-[0.25em] text-gold-400">
                      Nueva Bitácora en Google Sheets
                    </p>
                    <p className="mt-1 text-sm italic text-plum-300">
                      Crea una hoja formateada en tu carpeta de Arcana con las 12 columnas del
                      oráculo.
                    </p>
                    <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
                      <input
                        value={newSheetTitle}
                        onChange={(e) => setNewSheetTitle(e.target.value)}
                        placeholder="Bitácora de Tarot · Arcana"
                        className="min-h-[44px] flex-1 rounded-lg border border-gold-700/50 bg-night-950/80 px-3.5 py-2 text-base text-ivory placeholder:italic placeholder:text-plum-400 focus:border-gold-400 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={creatingSheet}
                        className="min-h-[44px] rounded-full bg-gold-500 px-5 py-2 font-display text-[11px] font-bold uppercase tracking-[0.18em] text-night-950 transition-all hover:brightness-110 disabled:opacity-60"
                      >
                        {creatingSheet ? "Creando…" : "+ Crear hoja"}
                      </button>
                    </div>
                  </form>
                </div>

                {/* Tabla de lecturas registradas */}
                {selectedSpreadsheet && selectedSheetTab && (
                  <div className="rounded-xl border border-gold-700/40 bg-night-800/75 p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="font-display text-xl font-bold text-ivory">
                          {selectedSpreadsheet.title}{" "}
                          <span className="text-sm font-normal text-gold-400">
                            · {selectedSheetTab.title}
                          </span>
                        </h3>
                        <p className="text-sm italic text-plum-300">
                          {dataRows.length === 0
                            ? "Aún no hay lecturas exportadas en esta pestaña."
                            : `${dataRows.length} lectura${dataRows.length === 1 ? "" : "s"} registrada${dataRows.length === 1 ? "" : "s"} en esta pestaña`}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={reloadCurrentSheetRows}
                        disabled={loadingSheetRows}
                        className="min-h-[44px] rounded-full border border-gold-600/50 px-4 py-2 font-display text-[11px] uppercase tracking-[0.18em] text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950 disabled:opacity-50"
                      >
                        {loadingSheetRows ? "Cargando…" : "↻ Recargar filas"}
                      </button>
                    </div>

                    {dataRows.length > 0 && (
                      <>
                        {/* Vista móvil en tarjetas ergonómicas sin scroll horizontal forzado */}
                        <div className="mt-5 space-y-3 md:hidden">
                          {dataRows.map((row, rIdx) => {
                            const actualZeroBasedIndex = rIdx + 1;
                            const summary = `${row[1] ?? row[0] ?? ""} · ${
                              row[4] ?? row[3] ?? "Lectura"
                            }`;
                            return (
                              <div
                                key={rIdx}
                                className="rounded-xl border border-gold-700/35 bg-night-900/60 p-4"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <p className="font-display text-xs font-bold uppercase tracking-[0.18em] text-gold-300">
                                      {row[3] || "Lectura"} · {row[1] || row[0] || "—"}
                                    </p>
                                    {row[2] && (
                                      <p className="text-xs italic text-plum-300">
                                        {row[2]}
                                      </p>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      requestDeleteSheetRow(actualZeroBasedIndex, summary)
                                    }
                                    className="min-h-[44px] rounded-lg border border-rose-400/35 px-3 py-2 font-display text-[11px] uppercase tracking-[0.15em] text-rose-400"
                                  >
                                    Eliminar
                                  </button>
                                </div>
                                {row[4] && (
                                  <p className="mt-2 text-base italic text-ivory">
                                    «{row[4]}»
                                  </p>
                                )}
                                <p className="mt-2 text-sm text-parch">
                                  {[row[5], row[6], row[7]].filter(Boolean).join(" · ") || "—"}
                                </p>
                                {row[10] && (
                                  <p className="mt-1.5 line-clamp-3 text-sm italic text-plum-300">
                                    {row[10]}
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {/* Tabla completa en escritorio */}
                        <div className="mt-5 hidden overflow-x-auto rounded-lg border border-gold-700/35 md:block">
                          <table className="w-full min-w-[920px] border-collapse text-left text-[15px]">
                            <thead className="border-b border-gold-700/40 bg-night-900/90 font-display text-[11px] uppercase tracking-[0.18em] text-gold-400">
                              <tr>
                                {headers.map((h, idx) => (
                                  <th key={idx} className="whitespace-nowrap px-3.5 py-3">
                                    {h || `Col ${idx + 1}`}
                                  </th>
                                ))}
                                <th className="px-3.5 py-3 text-right">Acción</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gold-700/20 bg-night-900/40">
                              {dataRows.map((row, rIdx) => {
                                const actualZeroBasedIndex = rIdx + 1;
                                const summary = `${row[1] ?? row[0] ?? ""} · ${
                                  row[4] ?? row[3] ?? "Lectura"
                                }`;
                                return (
                                  <tr
                                    key={rIdx}
                                    className="transition-colors hover:bg-night-800/80"
                                  >
                                    {Array.from({ length: headers.length }).map((_, cIdx) => (
                                      <td
                                        key={cIdx}
                                        className="max-w-[240px] truncate px-3.5 py-3 text-parch"
                                        title={row[cIdx] ?? ""}
                                      >
                                        {row[cIdx] || "—"}
                                      </td>
                                    ))}
                                    <td className="px-3.5 py-2 text-right">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          requestDeleteSheetRow(actualZeroBasedIndex, summary)
                                        }
                                        className="inline-flex min-h-[44px] items-center px-2 font-display text-[11px] uppercase tracking-[0.16em] text-rose-400/85 hover:text-rose-400"
                                      >
                                        Eliminar
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}

                    {/* Añadir apunte manual a la hoja activa */}
                    <form
                      onSubmit={handleAddManualRow}
                      className="mt-6 border-t border-gold-700/30 pt-5"
                    >
                      <p className="font-display text-[11px] font-bold uppercase tracking-[0.25em] text-gold-400">
                        Exportar apunte libre a esta pestaña
                      </p>
                      <div className="mt-3 grid gap-3 md:grid-cols-3">
                        <input
                          value={manualQuestion}
                          onChange={(e) => setManualQuestion(e.target.value)}
                          placeholder="Pregunta o intención…"
                          className="min-h-[44px] rounded-lg border border-gold-700/50 bg-night-900/80 px-3.5 py-2 text-base text-ivory placeholder:italic placeholder:text-plum-400 focus:border-gold-400 focus:outline-none"
                        />
                        <input
                          value={manualCards}
                          onChange={(e) => setManualCards(e.target.value)}
                          placeholder="Cartas (ej. La Estrella, El Mago)…"
                          className="min-h-[44px] rounded-lg border border-gold-700/50 bg-night-900/80 px-3.5 py-2 text-base text-ivory placeholder:italic placeholder:text-plum-400 focus:border-gold-400 focus:outline-none"
                        />
                        <div className="flex gap-2">
                          <input
                            value={manualNotes}
                            onChange={(e) => setManualNotes(e.target.value)}
                            placeholder="Reflexión o sincronicidad…"
                            className="min-h-[44px] flex-1 rounded-lg border border-gold-700/50 bg-night-900/80 px-3.5 py-2 text-base text-ivory placeholder:italic placeholder:text-plum-400 focus:border-gold-400 focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="min-h-[44px] shrink-0 rounded-full border border-gold-500/70 px-4 py-2 font-display text-[11px] font-bold uppercase tracking-[0.18em] text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
                          >
                            Exportar
                          </button>
                        </div>
                      </div>
                    </form>
                  </div>
                )}
              </div>
            )}

            {activeTab === "drive" && (
              <div className="space-y-6">
                <div className="grid gap-6 rounded-xl border border-gold-700/40 bg-night-800/75 p-6 lg:grid-cols-[1.25fr_1fr]">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="font-display text-[11px] font-bold uppercase tracking-[0.28em] text-gold-400">
                        Explorador de Google Drive
                      </p>
                      {arcanaFolder ? (
                        <a
                          href={arcanaFolder.webViewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] items-center px-2 font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-300 hover:text-gold-200"
                        >
                          Carpeta «{arcanaFolder.name}» ↗
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={ensureFolderInDrive}
                          className="min-h-[44px] rounded-full border border-gold-500/60 px-4 py-2 font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-300 hover:bg-gold-500 hover:text-night-950"
                        >
                          + Crear carpeta Arcana en Drive
                        </button>
                      )}
                    </div>

                    <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1 sm:flex-wrap" role="group" aria-label="Filtrar archivos de Drive">
                      {(
                        [
                          ["all", "Recientes"],
                          ["folder", "Carpeta Arcana"],
                          ["spreadsheets", "Hojas Sheets"],
                          ["documents", "Pergaminos"],
                          ["images", "Cartas e Imágenes"],
                        ] as const
                      ).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={driveFilter === key}
                          disabled={key === "folder" && !arcanaFolder}
                          onClick={() => handleFilterChange(key)}
                          className={`min-h-[44px] shrink-0 rounded-lg border px-3.5 py-2 font-display text-[11px] uppercase tracking-[0.15em] transition-colors disabled:opacity-40 ${
                            driveFilter === key
                              ? "border-gold-400 bg-gold-500 text-night-950"
                              : "border-gold-700/45 text-plum-300 hover:border-gold-500/60 hover:text-gold-300"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <form onSubmit={handleSearchSubmit} className="mt-4 flex gap-2">
                      <input
                        value={driveSearch}
                        onChange={(e) => setDriveSearch(e.target.value)}
                        placeholder="Buscar por nombre en Google Drive…"
                        className="min-h-[44px] flex-1 rounded-lg border border-gold-700/50 bg-night-900/90 px-4 py-2 text-base text-ivory placeholder:italic placeholder:text-plum-400 focus:border-gold-400 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={loadingDriveFiles}
                        className="min-h-[44px] rounded-full border border-gold-500/60 px-5 py-2 font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
                      >
                        {loadingDriveFiles ? "Buscando…" : "Buscar"}
                      </button>
                    </form>

                    <div className="mt-5 max-h-[380px] space-y-2.5 overflow-y-auto pr-1">
                      {driveFiles.length === 0 ? (
                        <p className="py-6 text-center text-base italic text-plum-300">
                          No hay archivos que coincidan con este filtro.
                        </p>
                      ) : (
                        driveFiles.map((file) => {
                          const isRenaming = renamingId === file.id;
                          return (
                            <div
                              key={file.id}
                              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gold-700/35 bg-night-900/65 px-4 py-3"
                            >
                              <div className="min-w-0 flex-1">
                                {isRenaming ? (
                                  <div className="flex flex-wrap items-center gap-2">
                                    <input
                                      value={renameDraft}
                                      onChange={(e) => setRenameDraft(e.target.value)}
                                      className="min-h-[44px] flex-1 rounded border border-gold-500 bg-night-950 px-3 py-1.5 text-sm text-ivory focus:outline-none"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        requestRenameDriveFile(file, renameDraft);
                                        setRenamingId(null);
                                      }}
                                      className="inline-flex min-h-[44px] items-center px-2.5 font-display text-[11px] font-bold uppercase tracking-[0.15em] text-gold-300"
                                    >
                                      Guardar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setRenamingId(null)}
                                      className="inline-flex min-h-[44px] items-center px-2.5 font-display text-[11px] uppercase tracking-[0.15em] text-plum-300"
                                    >
                                      Cancelar
                                    </button>
                                  </div>
                                ) : (
                                  <>
                                    <p className="truncate font-display text-sm font-semibold text-ivory">
                                      {file.name}
                                    </p>
                                    <p className="text-xs italic text-plum-300">
                                      {describeMimeType(file.mimeType)}
                                      {file.modifiedTime
                                        ? ` · ${new Date(file.modifiedTime).toLocaleDateString("es-ES")}`
                                        : ""}
                                    </p>
                                  </>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5">
                                {file.mimeType === "application/vnd.google-apps.spreadsheet" && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      selectSpreadsheetById(file.id);
                                      setActiveTab("sheets");
                                    }}
                                    className="inline-flex min-h-[44px] items-center px-2 font-display text-[11px] font-semibold uppercase tracking-[0.14em] text-gold-300 hover:text-gold-200"
                                  >
                                    Conectar para exportar
                                  </button>
                                )}
                                {canPreviewAsText(file) && (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenPreview(file)}
                                    disabled={previewLoadingId === file.id}
                                    className="inline-flex min-h-[44px] items-center px-2 font-display text-[11px] font-semibold uppercase tracking-[0.14em] text-gold-300 hover:text-gold-200"
                                  >
                                    {previewLoadingId === file.id ? "Abriendo…" : "Leer"}
                                  </button>
                                )}
                                {file.webViewLink && (
                                  <a
                                    href={file.webViewLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex min-h-[44px] items-center px-2 font-display text-[11px] font-semibold uppercase tracking-[0.14em] text-plum-300 hover:text-gold-300"
                                  >
                                    Drive ↗
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRenamingId(file.id);
                                    setRenameDraft(file.name);
                                  }}
                                  className="inline-flex min-h-[44px] items-center px-2 font-display text-[11px] uppercase tracking-[0.14em] text-plum-300 hover:text-ivory"
                                >
                                  Renombrar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => requestTrashDriveFile(file)}
                                  className="inline-flex min-h-[44px] items-center px-2 font-display text-[11px] uppercase tracking-[0.14em] text-rose-400/85 hover:text-rose-400"
                                >
                                  Papelera
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  <form
                    onSubmit={handleCreateDriveManuscript}
                    className="flex flex-col rounded-lg border border-gold-700/35 bg-night-900/60 p-5"
                  >
                    <p className="font-display text-[11px] font-bold uppercase tracking-[0.25em] text-gold-400">
                      Nuevo Pergamino en Google Drive
                    </p>
                    <p className="mt-1 text-sm italic text-plum-300">
                      Escribe una interpretación, sueño o lectura y guárdala en tu carpeta de Arcana.
                    </p>
                    <input
                      value={docTitle}
                      onChange={(e) => setDocTitle(e.target.value)}
                      placeholder="Título del pergamino…"
                      className="mt-4 rounded-lg border border-gold-700/50 bg-night-950/80 px-3.5 py-2 text-base text-ivory placeholder:italic placeholder:text-plum-400 focus:border-gold-400 focus:outline-none"
                    />
                    <textarea
                      rows={5}
                      value={docBody}
                      onChange={(e) => setDocBody(e.target.value)}
                      placeholder="Escribe aquí los símbolos, mensajes o intuiciones de tu sesión…"
                      className="mt-3 flex-1 rounded-lg border border-gold-700/50 bg-night-950/80 px-3.5 py-2.5 text-base text-ivory placeholder:italic placeholder:text-plum-400 focus:border-gold-400 focus:outline-none"
                    />
                    <label className="mt-3 flex items-center gap-2 text-sm italic text-parch">
                      <input
                        type="checkbox"
                        checked={asGoogleDoc}
                        onChange={(e) => setAsGoogleDoc(e.target.checked)}
                        className="accent-gold-500"
                      />
                      Guardar como documento editable de Google Docs
                    </label>
                    <button
                      type="submit"
                      disabled={!docBody.trim()}
                      className="mt-4 min-h-[44px] rounded-full bg-gold-500 py-2.5 font-display text-[11px] font-bold uppercase tracking-[0.2em] text-night-950 transition-all hover:brightness-110 disabled:opacity-50"
                    >
                      Guardar pergamino en Drive
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {previewFile &&
        createPortal(
          <div
            className="fixed inset-0 z-[95] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={previewFile.file.name}
          >
            <button
              type="button"
              className="backdrop-in absolute inset-0 bg-night-950/88 backdrop-blur-sm"
              onClick={() => setPreviewFile(null)}
              aria-label="Cerrar vista previa"
            />
            <div className="modal-in relative max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-gold-600/50 bg-night-800 p-6 shadow-[0_40px_90px_rgba(0,0,0,0.75)] md:p-8">
              <div className="flex items-start justify-between gap-4 border-b border-gold-700/35 pb-4">
                <div>
                  <p className="font-display text-xs font-semibold tracking-wider text-gold-400">
                    Vista previa · Google Drive
                  </p>
                  <h3 className="mt-1 font-display text-2xl font-bold text-ivory">
                    {previewFile.file.name}
                  </h3>
                </div>
                <button
                  type="button"
                  autoFocus
                  onClick={() => setPreviewFile(null)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-gold-600/50 text-gold-300 hover:bg-gold-500 hover:text-night-950"
                  aria-label="Cerrar"
                >
                  ✕
                </button>
              </div>
              <pre className="mt-5 whitespace-pre-wrap font-body text-lg leading-relaxed text-parch">
                {previewFile.content}
              </pre>
              {previewFile.file.webViewLink && (
                <div className="mt-6 border-t border-gold-700/30 pt-4 text-right">
                  <a
                    href={previewFile.file.webViewLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center font-display text-xs font-bold tracking-wider text-gold-300 hover:text-gold-200"
                  >
                    Abrir documento completo en Google Drive ↗
                  </a>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
