import {
  createContext,
  lazy,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { User } from "firebase/auth";
import {
  createArcanaFolder,
  createDriveReadingDocument,
  DEFAULT_JOURNAL_TITLE,
  deleteSheetRowByIndex,
  findArcanaFolder,
  getSpreadsheetDetails,
  listDriveFiles,
  listUserSpreadsheets,
  readDriveFileText,
  readSheetRows,
  renameDriveFile,
  trashDriveFile,
  uploadCardImageToDrive,
  WorkspaceAuthError,
  type DriveFileItem,
  type SheetTabInfo,
  type SpreadsheetDetails,
} from "../lib/workspaceApi";
import {
  createConnectedReadingSpreadsheet,
  exportReadingsBatchToSheet,
  exportReadingToSheet,
  type CompletedTarotReading,
  type SheetExportResult,
} from "../services/readingSheetExportService";
import {
  formatVoiceSessionMarkdown,
  parseVoiceSessionMarkdown,
  removeVoiceSessionById,
  upsertVoiceSessionList,
  VOICE_TRANSCRIPT_DRIVE_PREFIX,
  VOICE_TRANSCRIPTS_STORAGE_KEY,
  type VoiceTranscriptSession,
} from "../lib/voiceTranscriptHistory";
import type { ConfirmWorkspaceAction } from "../components/ConfirmWorkspaceModal";

const ConfirmWorkspaceModal = lazy(
  () => import("../components/ConfirmWorkspaceModal")
);

export interface WorkspaceNotice {
  tone: "gold" | "rose";
  message: string;
  linkUrl?: string;
  linkLabel?: string;
}

interface WorkspaceContextValue {
  user: User | null;
  accessToken: string | null;
  needsAuth: boolean;
  isConnected: boolean;
  isLoggingIn: boolean;
  loadingWorkspace: boolean;
  loadingSheetRows: boolean;
  loadingDriveFiles: boolean;
  exportingReadingId: string | null;
  notice: WorkspaceNotice | null;
  dismissNotice: () => void;
  spreadsheets: DriveFileItem[];
  selectedSpreadsheet: SpreadsheetDetails | null;
  selectedSheetTab: SheetTabInfo | null;
  sheetRows: string[][];
  driveFiles: DriveFileItem[];
  driveFilter: "all" | "folder" | "spreadsheets" | "documents" | "images";
  driveSearch: string;
  arcanaFolder: DriveFileItem | null;
  sessionReadings: CompletedTarotReading[];
  clearedRevision: number;
  exportReceipts: Record<string, SheetExportResult>;
  upsertSessionReading: (reading: CompletedTarotReading) => void;
  deleteSessionReading: (readingId: string) => void;
  clearSessionReadings: () => void;
  voiceTranscripts: VoiceTranscriptSession[];
  syncingVoiceTranscripts: boolean;
  upsertVoiceTranscript: (session: VoiceTranscriptSession) => void;
  deleteVoiceTranscript: (
    sessionId: string,
    opts?: { alsoTrashInDrive?: boolean }
  ) => void;
  requestSaveVoiceTranscriptToDrive: (
    session: VoiceTranscriptSession
  ) => Promise<void>;
  syncVoiceTranscriptsFromDrive: () => Promise<number>;
  handleLogin: () => Promise<boolean>;
  handleLogout: () => Promise<void>;
  refreshDriveFiles: (opts?: {
    filter?: "all" | "folder" | "spreadsheets" | "documents" | "images";
    search?: string;
  }) => Promise<void>;
  refreshSpreadsheets: () => Promise<void>;
  selectSpreadsheetById: (spreadsheetId: string) => Promise<void>;
  selectSheetTab: (tab: SheetTabInfo) => Promise<void>;
  reloadCurrentSheetRows: () => Promise<void>;
  ensureFolderInDrive: () => Promise<DriveFileItem | null>;
  createNewJournalInSheets: (customTitle?: string) => Promise<SpreadsheetDetails | null>;
  requestExportReadingToSheet: (reading: CompletedTarotReading) => Promise<void>;
  requestExportBatchToSheet: (readings: CompletedTarotReading[]) => Promise<void>;
  requestSaveManuscriptToDrive: (params: {
    name: string;
    content: string;
    asGoogleDoc?: boolean;
  }) => Promise<void>;
  requestUploadCardImageToDrive: (params: {
    name: string;
    dataUrl: string;
  }) => Promise<void>;
  requestDeleteSheetRow: (zeroBasedRowIndex: number, previewLabel: string) => void;
  requestRenameDriveFile: (file: DriveFileItem, newName: string) => void;
  requestTrashDriveFile: (file: DriveFileItem) => void;
  setDriveFilter: (f: "all" | "folder" | "spreadsheets" | "documents" | "images") => void;
  setDriveSearch: (q: string) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [loadingSheetRows, setLoadingSheetRows] = useState(false);
  const [loadingDriveFiles, setLoadingDriveFiles] = useState(false);
  const [exportingReadingId, setExportingReadingId] = useState<string | null>(null);

  const [spreadsheets, setSpreadsheets] = useState<DriveFileItem[]>([]);
  const [selectedSpreadsheet, setSelectedSpreadsheet] =
    useState<SpreadsheetDetails | null>(null);
  const [selectedSheetTab, setSelectedSheetTab] = useState<SheetTabInfo | null>(
    null
  );
  const [sheetRows, setSheetRows] = useState<string[][]>([]);

  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [driveFilter, setDriveFilter] = useState<
    "all" | "folder" | "spreadsheets" | "documents" | "images"
  >("all");
  const [driveSearch, setDriveSearch] = useState("");
  const [arcanaFolder, setArcanaFolder] = useState<DriveFileItem | null>(null);

  const [sessionReadings, setSessionReadings] = useState<CompletedTarotReading[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem("arcana_session_readings_v1");
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as CompletedTarotReading[]).slice(0, 25) : [];
    } catch {
      return [];
    }
  });
  const [exportReceipts, setExportReceipts] = useState<
    Record<string, SheetExportResult>
  >({});

  const [voiceTranscripts, setVoiceTranscripts] = useState<
    VoiceTranscriptSession[]
  >(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem(VOICE_TRANSCRIPTS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? (parsed as VoiceTranscriptSession[]).slice(0, 40)
        : [];
    } catch {
      return [];
    }
  });
  const [syncingVoiceTranscripts, setSyncingVoiceTranscripts] = useState(false);

  const [clearedRevision, setClearedRevision] = useState(0);
  const [notice, setNotice] = useState<WorkspaceNotice | null>(null);
  const [confirmAction, setConfirmAction] =
    useState<ConfirmWorkspaceAction | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const hydratedSnapshotRef = useRef<{
    spreadsheet: SpreadsheetDetails | null;
    tab: SheetTabInfo | null;
    folder: DriveFileItem | null;
  }>({ spreadsheet: null, tab: null, folder: null });

  const isConnected = Boolean(user && accessToken && !needsAuth);

  const showNotice = useCallback((next: WorkspaceNotice) => {
    setNotice(next);
  }, []);

  const dismissNotice = useCallback(() => setNotice(null), []);

  const persistVoiceTranscripts = useCallback(
    (next: VoiceTranscriptSession[]) => {
      try {
        window.localStorage.setItem(
          VOICE_TRANSCRIPTS_STORAGE_KEY,
          JSON.stringify(next)
        );
      } catch {
        // Ignorar límites de almacenamiento local
      }
    },
    []
  );

  const upsertVoiceTranscript = useCallback(
    (session: VoiceTranscriptSession) => {
      setVoiceTranscripts((prev) => {
        const next = upsertVoiceSessionList(prev, session, 40);
        persistVoiceTranscripts(next);
        return next;
      });
    },
    [persistVoiceTranscripts]
  );

  const upsertSessionReading = useCallback((reading: CompletedTarotReading) => {
    setSessionReadings((prev) => {
      const idx = prev.findIndex((r) => r.id === reading.id);
      const next =
        idx === -1
          ? [reading, ...prev].slice(0, 25)
          : prev.map((item, i) => (i === idx ? reading : item));
      try {
        window.localStorage.setItem("arcana_session_readings_v1", JSON.stringify(next));
      } catch {
        // Ignorar límites de cuota de almacenamiento local
      }
      return next;
    });
  }, []);

  const deleteSessionReading = useCallback((readingId: string) => {
    setSessionReadings((prev) => {
      const next = prev.filter((item) => item.id !== readingId);
      try {
        if (next.length === 0) {
          window.localStorage.removeItem("arcana_session_readings_v1");
        } else {
          window.localStorage.setItem("arcana_session_readings_v1", JSON.stringify(next));
        }
      } catch {
        // Ignorar errores de almacenamiento local
      }
      return next;
    });
  }, []);

  const clearSessionReadings = useCallback(() => {
    setSessionReadings([]);
    setClearedRevision((n) => n + 1);
    try {
      window.localStorage.removeItem("arcana_session_readings_v1");
      const flipKeys: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (key && key.startsWith("arcana_daily_flipped_v1:")) {
          flipKeys.push(key);
        }
      }
      for (const k of flipKeys) {
        window.localStorage.removeItem(k);
      }
    } catch {
      // Ignorar errores de almacenamiento local
    }
  }, []);

  const handleApiError = useCallback(
    (err: unknown, fallbackMsg: string) => {
      if (err instanceof WorkspaceAuthError) {
        setAccessToken(null);
        setNeedsAuth(true);
        showNotice({
          tone: "rose",
          message: "Tu sesión con Google expiró. Vuelve a conectar Google para continuar.",
        });
        return;
      }
      const msg = err instanceof Error ? err.message : fallbackMsg;
      showNotice({ tone: "rose", message: msg || fallbackMsg });
    },
    [showNotice]
  );

  useEffect(() => {
    let cancelled = false;
    let unsub: (() => void) | null = null;

    const bootAuth = () => {
      import("../lib/workspaceAuth")
        .then(({ initAuth }) => {
          if (cancelled) return;
          unsub = initAuth(
            (u, token) => {
              if (cancelled) return;
              setUser(u);
              setAccessToken(token);
              setNeedsAuth(false);
            },
            (u) => {
              if (cancelled) return;
              setUser(u ?? null);
              setAccessToken(null);
              setNeedsAuth(true);
            }
          );
        })
        .catch(() => {
          // Si el entorno no puede inicializar Auth en segundo plano, permanece en modo invitado
        });
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const idleId = win.requestIdleCallback
      ? win.requestIdleCallback(bootAuth, { timeout: 1200 })
      : null;
    const timerId =
      idleId === null ? window.setTimeout(bootAuth, 160) : null;

    return () => {
      cancelled = true;
      if (idleId !== null && win.cancelIdleCallback) {
        win.cancelIdleCallback(idleId);
      }
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
      if (unsub) {
        unsub();
      }
    };
  }, []);

  const loadRowsFor = useCallback(
    async (spreadsheetId: string, tabTitle: string) => {
      setLoadingSheetRows(true);
      try {
        const rows = await readSheetRows(spreadsheetId, tabTitle);
        setSheetRows(rows);
      } catch (err) {
        handleApiError(err, "No se pudieron leer las filas de Google Sheets.");
      } finally {
        setLoadingSheetRows(false);
      }
    },
    [handleApiError]
  );

  const selectSpreadsheetById = useCallback(
    async (spreadsheetId: string) => {
      setLoadingSheetRows(true);
      try {
        const details = await getSpreadsheetDetails(spreadsheetId);
        setSelectedSpreadsheet(details);
        const firstTab = details.sheets[0] ?? null;
        setSelectedSheetTab(firstTab);
        if (firstTab) {
          const rows = await readSheetRows(details.spreadsheetId, firstTab.title);
          setSheetRows(rows);
        } else {
          setSheetRows([]);
        }
      } catch (err) {
        handleApiError(err, "No se pudo abrir la hoja de cálculo seleccionada.");
      } finally {
        setLoadingSheetRows(false);
      }
    },
    [handleApiError]
  );

  const selectSheetTab = useCallback(
    async (tab: SheetTabInfo) => {
      setSelectedSheetTab(tab);
      if (selectedSpreadsheet) {
        await loadRowsFor(selectedSpreadsheet.spreadsheetId, tab.title);
      }
    },
    [loadRowsFor, selectedSpreadsheet]
  );

  const reloadCurrentSheetRows = useCallback(async () => {
    if (selectedSpreadsheet && selectedSheetTab) {
      await loadRowsFor(selectedSpreadsheet.spreadsheetId, selectedSheetTab.title);
    }
  }, [loadRowsFor, selectedSheetTab, selectedSpreadsheet]);

  const refreshDriveFiles = useCallback(
    async (opts?: {
      filter?: "all" | "folder" | "spreadsheets" | "documents" | "images";
      search?: string;
      folderIdOverride?: string | null;
    }) => {
      setLoadingDriveFiles(true);
      try {
        const activeFilter = opts?.filter ?? driveFilter;
        const activeSearch = opts?.search ?? driveSearch;
        const files = await listDriveFiles({
          filter: activeFilter,
          search: activeSearch,
          folderId: opts?.folderIdOverride ?? arcanaFolder?.id ?? null,
        });
        setDriveFiles(files);
      } catch (err) {
        handleApiError(err, "No se pudieron listar tus archivos de Google Drive.");
      } finally {
        setLoadingDriveFiles(false);
      }
    },
    [arcanaFolder?.id, driveFilter, driveSearch, handleApiError]
  );

  const refreshSpreadsheets = useCallback(async () => {
    try {
      const sheetsList = await listUserSpreadsheets();
      setSpreadsheets(sheetsList);
    } catch (err) {
      handleApiError(err, "No se pudieron cargar tus hojas de Google Sheets.");
    }
  }, [handleApiError]);

  const hydrateWorkspace = useCallback(async (): Promise<{
    spreadsheet: SpreadsheetDetails | null;
    tab: SheetTabInfo | null;
  }> => {
    setLoadingWorkspace(true);
    try {
      const [sheetsList, folder, files] = await Promise.all([
        listUserSpreadsheets(),
        findArcanaFolder(),
        listDriveFiles({ filter: "all" }),
      ]);
      setSpreadsheets(sheetsList);
      setArcanaFolder(folder);
      setDriveFiles(files);

      const preferred =
        sheetsList.find((s) => s.name === DEFAULT_JOURNAL_TITLE) ??
        sheetsList[0] ??
        null;
      if (preferred) {
        const details = await getSpreadsheetDetails(preferred.id);
        const firstTab = details.sheets[0] ?? null;
        setSelectedSpreadsheet(details);
        setSelectedSheetTab(firstTab);
        if (firstTab) {
          const rows = await readSheetRows(details.spreadsheetId, firstTab.title);
          setSheetRows(rows);
        }
        hydratedSnapshotRef.current = {
          spreadsheet: details,
          tab: firstTab,
          folder,
        };
        return { spreadsheet: details, tab: firstTab };
      }
      hydratedSnapshotRef.current = {
        spreadsheet: null,
        tab: null,
        folder,
      };
      return { spreadsheet: null, tab: null };
    } catch (err) {
      handleApiError(err, "No se pudo sincronizar con Google Workspace.");
      hydratedSnapshotRef.current = {
        spreadsheet: null,
        tab: null,
        folder: null,
      };
      return { spreadsheet: null, tab: null };
    } finally {
      setLoadingWorkspace(false);
    }
  }, [handleApiError]);

  const handleLogin = useCallback(async (): Promise<boolean> => {
    setIsLoggingIn(true);
    try {
      const { googleSignIn } = await import("../lib/workspaceAuth");
      const result = await googleSignIn();
      setUser(result.user);
      setAccessToken(result.accessToken);
      setNeedsAuth(false);
      await hydrateWorkspace();
      showNotice({
        tone: "gold",
        message: "Conectado con Google Drive y Google Sheets.",
      });
      return true;
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code !== "auth/popup-closed-by-user") {
        handleApiError(err, "No se pudo completar el inicio de sesión con Google.");
      }
      return false;
    } finally {
      setIsLoggingIn(false);
    }
  }, [handleApiError, hydrateWorkspace, showNotice]);

  const handleLogout = useCallback(async () => {
    const { logout: firebaseLogout } = await import("../lib/workspaceAuth");
    await firebaseLogout();
    setUser(null);
    setAccessToken(null);
    setNeedsAuth(true);
    setSpreadsheets([]);
    setSelectedSpreadsheet(null);
    setSelectedSheetTab(null);
    setSheetRows([]);
    setDriveFiles([]);
    setArcanaFolder(null);
    showNotice({
      tone: "gold",
      message: "Sesión de Google cerrada.",
    });
  }, [showNotice]);

  const ensureFolderInDrive = useCallback(async (): Promise<DriveFileItem | null> => {
    try {
      const folder = await createArcanaFolder();
      setArcanaFolder(folder);
      await refreshDriveFiles({ folderIdOverride: folder.id });
      showNotice({
        tone: "gold",
        message: `Carpeta «${folder.name}» lista en Google Drive.`,
        linkUrl: folder.webViewLink,
        linkLabel: "Abrir carpeta ↗",
      });
      return folder;
    } catch (err) {
      handleApiError(err, "No se pudo preparar la carpeta en Google Drive.");
      return null;
    }
  }, [handleApiError, refreshDriveFiles, showNotice]);

  const createNewJournalInSheets = useCallback(
    async (customTitle?: string): Promise<SpreadsheetDetails | null> => {
      try {
        const title = customTitle?.trim() || DEFAULT_JOURNAL_TITLE;
        const created = await createConnectedReadingSpreadsheet(title, true);
        setSelectedSpreadsheet(created);
        const firstTab = created.sheets[0] ?? null;
        setSelectedSheetTab(firstTab);
        if (firstTab) {
          const rows = await readSheetRows(created.spreadsheetId, firstTab.title);
          setSheetRows(rows);
        }
        const folder = await findArcanaFolder();
        if (folder) setArcanaFolder(folder);
        await Promise.all([refreshSpreadsheets(), refreshDriveFiles()]);
        showNotice({
          tone: "gold",
          message: `Bitácora «${created.title}» creada en Google Sheets.`,
          linkUrl: created.spreadsheetUrl,
          linkLabel: "Abrir en Sheets ↗",
        });
        return created;
      } catch (err) {
        handleApiError(err, "No se pudo crear la bitácora en Google Sheets.");
        return null;
      }
    },
    [handleApiError, refreshDriveFiles, refreshSpreadsheets, showNotice]
  );

  const runConfirmed = useCallback(async (fn: () => Promise<void>) => {
    setConfirmBusy(true);
    try {
      await fn();
      setConfirmAction(null);
    } finally {
      setConfirmBusy(false);
    }
  }, []);

  /**
   * Exporta una lectura completada a la hoja conectada de Google Sheets (con confirmación explícita).
   */
  const requestExportReadingToSheet = useCallback(
    async (reading: CompletedTarotReading) => {
      upsertSessionReading(reading);

      let targetSpreadsheet = selectedSpreadsheet;
      let targetTab = selectedSheetTab;

      if (!isConnected) {
        setIsLoggingIn(true);
        try {
          const { googleSignIn } = await import("../lib/workspaceAuth");
          const result = await googleSignIn();
          setUser(result.user);
          setAccessToken(result.accessToken);
          setNeedsAuth(false);
          const hydrated = await hydrateWorkspace();
          targetSpreadsheet = hydrated.spreadsheet;
          targetTab = hydrated.tab;
        } catch (err) {
          const code = (err as { code?: string })?.code;
          if (code !== "auth/popup-closed-by-user") {
            handleApiError(err, "No se pudo iniciar sesión con Google.");
          }
          return;
        } finally {
          setIsLoggingIn(false);
        }
      }

      const cardsPreview =
        reading.cards.length > 0
          ? reading.cards
              .map(
                (c) =>
                  `${c.position}: ${c.card.name}${c.reversed ? " (Invertida)" : ""}`
              )
              .join(" · ")
          : reading.synthesis.slice(0, 80);

      const destinationLine =
        targetSpreadsheet && targetTab
          ? `Hoja conectada: ${targetSpreadsheet.title} → ${targetTab.title}`
          : `Destino: «${DEFAULT_JOURNAL_TITLE}» (se localizará o creará automáticamente en tu Google Drive)`;

      setConfirmAction({
        title: "Exportar lectura a Google Sheets",
        description: targetSpreadsheet
          ? `¿Confirmas añadir esta lectura completada a tu hoja «${targetSpreadsheet.title}»?`
          : `¿Confirmas exportar esta lectura creando o conectando «${DEFAULT_JOURNAL_TITLE}» en Google Sheets?`,
        details: [
          destinationLine,
          `Tipo: ${reading.spreadLabel} · ${reading.moonPhaseName}`,
          `Pregunta: ${reading.question}`,
          `Cartas: ${cardsPreview}`,
        ],
        confirmLabel: "Exportar a Google Sheets",
        onConfirm: () =>
          runConfirmed(async () => {
            setExportingReadingId(reading.id);
            try {
              const exportResult = await exportReadingToSheet(reading, {
                spreadsheetId: targetSpreadsheet?.spreadsheetId,
                sheetTab: targetTab,
                organizeInArcanaDriveFolder: true,
              });

              setSelectedSpreadsheet(exportResult.spreadsheet);
              setSelectedSheetTab(exportResult.sheetTab);
              setExportReceipts((prev) => ({
                ...prev,
                [reading.id]: exportResult,
              }));

              const rows = await readSheetRows(
                exportResult.spreadsheet.spreadsheetId,
                exportResult.sheetTab.title
              );
              setSheetRows(rows);

              if (exportResult.createdNewSpreadsheet) {
                const folder = await findArcanaFolder();
                if (folder) setArcanaFolder(folder);
                await Promise.all([refreshSpreadsheets(), refreshDriveFiles()]);
              }

              showNotice({
                tone: "gold",
                message: `Lectura exportada a «${exportResult.spreadsheet.title}» (${exportResult.updatedRange}).`,
                linkUrl: exportResult.spreadsheet.spreadsheetUrl,
                linkLabel: "Ver en Google Sheets ↗",
              });
            } catch (err) {
              handleApiError(err, "No se pudo exportar la lectura a Google Sheets.");
            } finally {
              setExportingReadingId(null);
            }
          }),
      });
    },
    [
      handleApiError,
      hydrateWorkspace,
      isConnected,
      refreshDriveFiles,
      refreshSpreadsheets,
      runConfirmed,
      selectedSheetTab,
      selectedSpreadsheet,
      showNotice,
      upsertSessionReading,
    ]
  );

  /**
   * Exporta en bloque múltiples lecturas completadas en la sesión a la hoja conectada.
   */
  const requestExportBatchToSheet = useCallback(
    async (readings: CompletedTarotReading[]) => {
      if (readings.length === 0) return;

      let targetSpreadsheet = selectedSpreadsheet;
      let targetTab = selectedSheetTab;

      if (!isConnected) {
        const ok = await handleLogin();
        if (!ok) return;
        targetSpreadsheet = hydratedSnapshotRef.current.spreadsheet;
        targetTab = hydratedSnapshotRef.current.tab;
      }

      const destinationLine =
        targetSpreadsheet && targetTab
          ? `Hoja conectada: ${targetSpreadsheet.title} → ${targetTab.title}`
          : `Destino: «${DEFAULT_JOURNAL_TITLE}» (en tu Google Drive)`;

      setConfirmAction({
        title: `Exportar ${readings.length} lectura${readings.length === 1 ? "" : "s"} a Google Sheets`,
        description:
          "¿Confirmas añadir todas las lecturas seleccionadas al final de tu hoja de cálculo conectada?",
        details: [
          destinationLine,
          ...readings
            .slice(0, 4)
            .map((r) => `${r.spreadLabel} · ${r.question} (${r.displayDate})`),
          ...(readings.length > 4
            ? [`…y ${readings.length - 4} lectura(s) adicional(es)`]
            : []),
        ],
        confirmLabel: `Exportar (${readings.length})`,
        onConfirm: () =>
          runConfirmed(async () => {
            try {
              const exportResult = await exportReadingsBatchToSheet(readings, {
                spreadsheetId: targetSpreadsheet?.spreadsheetId,
                sheetTab: targetTab,
                organizeInArcanaDriveFolder: true,
              });

              setSelectedSpreadsheet(exportResult.spreadsheet);
              setSelectedSheetTab(exportResult.sheetTab);
              setExportReceipts((prev) => {
                const next = { ...prev };
                for (const r of readings) {
                  next[r.id] = exportResult;
                }
                return next;
              });

              const rows = await readSheetRows(
                exportResult.spreadsheet.spreadsheetId,
                exportResult.sheetTab.title
              );
              setSheetRows(rows);

              if (exportResult.createdNewSpreadsheet) {
                const folder = await findArcanaFolder();
                if (folder) setArcanaFolder(folder);
                await Promise.all([refreshSpreadsheets(), refreshDriveFiles()]);
              }

              showNotice({
                tone: "gold",
                message: `${exportResult.updatedRows} lectura(s) exportada(s) a «${exportResult.spreadsheet.title}».`,
                linkUrl: exportResult.spreadsheet.spreadsheetUrl,
                linkLabel: "Abrir en Google Sheets ↗",
              });
            } catch (err) {
              handleApiError(
                err,
                "No se pudieron exportar las lecturas en bloque a Google Sheets."
              );
            }
          }),
      });
    },
    [
      handleApiError,
      handleLogin,
      isConnected,
      refreshDriveFiles,
      refreshSpreadsheets,
      runConfirmed,
      selectedSheetTab,
      selectedSpreadsheet,
      showNotice,
    ]
  );

  const requestSaveManuscriptToDrive = useCallback(
    async (params: { name: string; content: string; asGoogleDoc?: boolean }) => {
      let targetFolder = arcanaFolder;
      if (!isConnected) {
        const ok = await handleLogin();
        if (!ok) return;
        targetFolder = hydratedSnapshotRef.current.folder;
      }

      const destinationLabel = targetFolder
        ? `Carpeta «${targetFolder.name}»`
        : "Carpeta «Arcana · Oráculo de Tarot» (se creará si no existe)";

      setConfirmAction({
        title: "Guardar pergamino en Google Drive",
        description:
          "¿Confirmas guardar este documento de lectura en tu unidad de Google Drive?",
        details: [
          `Archivo: ${params.name}`,
          `Formato: ${params.asGoogleDoc ? "Documento de Google Docs" : "Pergamino Markdown (.md)"}`,
          `Destino: ${destinationLabel}`,
        ],
        confirmLabel: "Guardar en Drive",
        onConfirm: () =>
          runConfirmed(async () => {
            try {
              const folder = targetFolder ?? (await createArcanaFolder());
              setArcanaFolder(folder);
              const created = await createDriveReadingDocument({
                name: params.name,
                content: params.content,
                folderId: folder.id,
                asGoogleDoc: params.asGoogleDoc ?? true,
              });
              await refreshDriveFiles({ folderIdOverride: folder.id });
              showNotice({
                tone: "gold",
                message: `«${created.name}» guardado en Google Drive.`,
                linkUrl: created.webViewLink,
                linkLabel: "Abrir en Drive ↗",
              });
            } catch (err) {
              handleApiError(err, "No se pudo guardar el archivo en Google Drive.");
            }
          }),
      });
    },
    [
      arcanaFolder,
      handleApiError,
      handleLogin,
      isConnected,
      refreshDriveFiles,
      runConfirmed,
      showNotice,
    ]
  );

  const requestUploadCardImageToDrive = useCallback(
    async (params: { name: string; dataUrl: string }) => {
      let targetFolder = arcanaFolder;
      if (!isConnected) {
        const ok = await handleLogin();
        if (!ok) return;
        targetFolder = hydratedSnapshotRef.current.folder;
      }

      const destinationLabel = targetFolder
        ? `Carpeta «${targetFolder.name}»`
        : "Carpeta «Arcana · Oráculo de Tarot» (se creará si no existe)";

      setConfirmAction({
        title: "Guardar carta personalizada en Google Drive",
        description:
          "¿Confirmas subir esta ilustración de carta de tarot a tu bóveda en Google Drive?",
        details: [
          `Lámina: ${params.name}`,
          `Formato: Imagen PNG de alta resolución`,
          `Destino: ${destinationLabel}`,
        ],
        confirmLabel: "Subir a Google Drive",
        onConfirm: () =>
          runConfirmed(async () => {
            try {
              const folder = targetFolder ?? (await createArcanaFolder());
              setArcanaFolder(folder);
              const created = await uploadCardImageToDrive({
                name: params.name,
                dataUrl: params.dataUrl,
                folderId: folder.id,
              });
              await refreshDriveFiles({ folderIdOverride: folder.id });
              showNotice({
                tone: "gold",
                message: `Carta «${created.name}» respaldada en Google Drive.`,
                linkUrl: created.webViewLink,
                linkLabel: "Ver en Drive ↗",
              });
            } catch (err) {
              handleApiError(err, "No se pudo subir la carta a Google Drive.");
            }
          }),
      });
    },
    [
      arcanaFolder,
      handleApiError,
      handleLogin,
      isConnected,
      refreshDriveFiles,
      runConfirmed,
      showNotice,
    ]
  );

  const requestDeleteSheetRow = useCallback(
    (zeroBasedRowIndex: number, previewLabel: string) => {
      if (!selectedSpreadsheet || !selectedSheetTab) return;
      const targetSheet = selectedSpreadsheet;
      const targetTab = selectedSheetTab;

      setConfirmAction({
        title: "Eliminar fila de Google Sheets",
        description: `¿Seguro que quieres eliminar permanentemente la fila #${
          zeroBasedRowIndex + 1
        } de «${targetSheet.title}»?`,
        details: [`Pestaña: ${targetTab.title}`, `Entrada: ${previewLabel}`],
        confirmLabel: "Eliminar fila",
        destructive: true,
        onConfirm: () =>
          runConfirmed(async () => {
            try {
              await deleteSheetRowByIndex(
                targetSheet.spreadsheetId,
                targetTab.sheetId,
                zeroBasedRowIndex
              );
              await loadRowsFor(targetSheet.spreadsheetId, targetTab.title);
              showNotice({
                tone: "gold",
                message: "Fila eliminada de Google Sheets.",
              });
            } catch (err) {
              handleApiError(err, "No se pudo eliminar la fila.");
            }
          }),
      });
    },
    [
      handleApiError,
      loadRowsFor,
      runConfirmed,
      selectedSheetTab,
      selectedSpreadsheet,
      showNotice,
    ]
  );

  const requestRenameDriveFile = useCallback(
    (file: DriveFileItem, newName: string) => {
      const trimmed = newName.trim();
      if (!trimmed || trimmed === file.name) return;

      setConfirmAction({
        title: "Renombrar archivo en Google Drive",
        description: "¿Confirmas cambiar el nombre de este archivo en tu Google Drive?",
        details: [`Actual: ${file.name}`, `Nuevo nombre: ${trimmed}`],
        confirmLabel: "Renombrar",
        onConfirm: () =>
          runConfirmed(async () => {
            try {
              await renameDriveFile(file.id, trimmed);
              await Promise.all([refreshDriveFiles(), refreshSpreadsheets()]);
              showNotice({
                tone: "gold",
                message: `Archivo renombrado a «${trimmed}».`,
              });
            } catch (err) {
              handleApiError(err, "No se pudo renombrar el archivo en Google Drive.");
            }
          }),
      });
    },
    [handleApiError, refreshDriveFiles, refreshSpreadsheets, runConfirmed, showNotice]
  );

  const requestTrashDriveFile = useCallback(
    (file: DriveFileItem) => {
      setConfirmAction({
        title: "Mover archivo a la papelera de Drive",
        description: `¿Seguro que deseas enviar «${file.name}» a la papelera de tu Google Drive?`,
        details: [`Archivo afectado: ${file.name}`],
        confirmLabel: "Mover a la papelera",
        destructive: true,
        onConfirm: () =>
          runConfirmed(async () => {
            try {
              await trashDriveFile(file.id);
              if (selectedSpreadsheet?.spreadsheetId === file.id) {
                setSelectedSpreadsheet(null);
                setSelectedSheetTab(null);
                setSheetRows([]);
              }
              await Promise.all([refreshDriveFiles(), refreshSpreadsheets()]);
              showNotice({
                tone: "gold",
                message: `«${file.name}» se movió a la papelera de Google Drive.`,
              });
            } catch (err) {
              handleApiError(err, "No se pudo mover el archivo a la papelera.");
            }
          }),
      });
    },
    [
      handleApiError,
      refreshDriveFiles,
      refreshSpreadsheets,
      runConfirmed,
      selectedSpreadsheet?.spreadsheetId,
      showNotice,
    ]
  );

  const requestSaveVoiceTranscriptToDrive = useCallback(
    async (session: VoiceTranscriptSession) => {
      if (!isConnected) {
        const ok = await handleLogin();
        if (!ok) return;
      }

      const docName = `${VOICE_TRANSCRIPT_DRIVE_PREFIX}${session.title} (${session.updatedAt.slice(
        0,
        10
      )})`;
      const destinationLabel = arcanaFolder
        ? `Carpeta «${arcanaFolder.name}»`
        : "Carpeta «Arcana · Oráculo de Tarot» (se creará si no existe)";

      setConfirmAction({
        title: "Guardar transcripción en Google Drive",
        description:
          "¿Confirmas respaldar el registro completo de esta lectura guiada por voz en tu unidad de Google Drive?",
        details: [
          `Documento: ${docName}`,
          `Intervenciones: ${session.turns.length} turnos (${session.voice})`,
          `Destino: ${destinationLabel}`,
        ],
        confirmLabel: "Guardar en Drive",
        onConfirm: () =>
          runConfirmed(async () => {
            try {
              const folder = arcanaFolder ?? (await createArcanaFolder());
              setArcanaFolder(folder);
              const created = await createDriveReadingDocument({
                name: docName,
                content: formatVoiceSessionMarkdown(session),
                folderId: folder.id,
                asGoogleDoc: true,
              });
              upsertVoiceTranscript({
                ...session,
                driveFileId: created.id,
                driveWebViewLink: created.webViewLink,
              });
              await refreshDriveFiles({ folderIdOverride: folder.id });
              showNotice({
                tone: "gold",
                message: `Transcripción «${session.title}» respaldada en Google Drive.`,
                linkUrl: created.webViewLink,
                linkLabel: "Abrir en Drive ↗",
              });
            } catch (err) {
              handleApiError(
                err,
                "No se pudo guardar la transcripción en Google Drive."
              );
            }
          }),
      });
    },
    [
      arcanaFolder,
      handleApiError,
      handleLogin,
      isConnected,
      refreshDriveFiles,
      runConfirmed,
      showNotice,
      upsertVoiceTranscript,
    ]
  );

  const syncVoiceTranscriptsFromDrive = useCallback(async (): Promise<number> => {
    if (!isConnected) {
      const ok = await handleLogin();
      if (!ok) return 0;
    }

    setSyncingVoiceTranscripts(true);
    try {
      const [docsByPrefix, legacyDocs] = await Promise.all([
        listDriveFiles({
          filter: "documents",
          search: "Transcripción Oráculo",
          pageSize: 20,
        }),
        listDriveFiles({
          filter: "documents",
          search: "Voz del Oráculo",
          pageSize: 15,
        }),
      ]);

      const uniqueDocs = new Map<string, DriveFileItem>();
      for (const f of [...docsByPrefix, ...legacyDocs]) {
        uniqueDocs.set(f.id, f);
      }

      let importedCount = 0;
      const parsedSessions: VoiceTranscriptSession[] = [];

      for (const docFile of uniqueDocs.values()) {
        try {
          const text = await readDriveFileText(docFile);
          const parsed = parseVoiceSessionMarkdown(text, {
            driveFileId: docFile.id,
            fileName: docFile.name,
            modifiedTime: docFile.modifiedTime,
            webViewLink: docFile.webViewLink,
          });
          if (parsed) {
            parsedSessions.push(parsed);
            importedCount += 1;
          }
        } catch {
          // Ignorar archivos individuales que no puedan leerse como texto
        }
      }

      if (parsedSessions.length > 0) {
        setVoiceTranscripts((prev) => {
          let next = prev;
          for (const item of parsedSessions) {
            next = upsertVoiceSessionList(next, item, 40);
          }
          persistVoiceTranscripts(next);
          return next;
        });
      }

      showNotice({
        tone: "gold",
        message:
          importedCount > 0
            ? `Sincronizadas ${importedCount} transcripción(es) desde tu Google Drive.`
            : "No se encontraron nuevas transcripciones de voz en Google Drive.",
      });
      return importedCount;
    } catch (err) {
      handleApiError(
        err,
        "No se pudieron sincronizar las transcripciones desde Google Drive."
      );
      return 0;
    } finally {
      setSyncingVoiceTranscripts(false);
    }
  }, [handleApiError, handleLogin, isConnected, persistVoiceTranscripts, showNotice]);

  const deleteVoiceTranscript = useCallback(
    (sessionId: string, opts?: { alsoTrashInDrive?: boolean }) => {
      const target = voiceTranscripts.find((s) => s.id === sessionId);
      if (!target) return;

      if (opts?.alsoTrashInDrive && target.driveFileId && isConnected) {
        const driveId = target.driveFileId;
        setConfirmAction({
          title: "Eliminar transcripción y copia en Drive",
          description: `¿Confirmas eliminar «${target.title}» de tu historial y mover su copia en Google Drive a la papelera?`,
          details: [
            `Lectura: ${target.title}`,
            `Intervenciones: ${target.turns.length} turnos`,
          ],
          confirmLabel: "Eliminar y enviar a papelera",
          destructive: true,
          onConfirm: () =>
            runConfirmed(async () => {
              try {
                await trashDriveFile(driveId);
                setVoiceTranscripts((prev) => {
                  const next = removeVoiceSessionById(prev, sessionId);
                  persistVoiceTranscripts(next);
                  return next;
                });
                await refreshDriveFiles();
                showNotice({
                  tone: "gold",
                  message: `«${target.title}» eliminada del historial y enviada a la papelera de Drive.`,
                });
              } catch (err) {
                handleApiError(
                  err,
                  "No se pudo mover la copia de Google Drive a la papelera."
                );
              }
            }),
        });
        return;
      }

      setVoiceTranscripts((prev) => {
        const next = removeVoiceSessionById(prev, sessionId);
        persistVoiceTranscripts(next);
        return next;
      });
    },
    [
      handleApiError,
      isConnected,
      persistVoiceTranscripts,
      refreshDriveFiles,
      runConfirmed,
      showNotice,
      voiceTranscripts,
    ]
  );

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      user,
      accessToken,
      needsAuth,
      isConnected,
      isLoggingIn,
      loadingWorkspace,
      loadingSheetRows,
      loadingDriveFiles,
      exportingReadingId,
      notice,
      dismissNotice,
      spreadsheets,
      selectedSpreadsheet,
      selectedSheetTab,
      sheetRows,
      driveFiles,
      driveFilter,
      driveSearch,
      arcanaFolder,
      sessionReadings,
      clearedRevision,
      exportReceipts,
      upsertSessionReading,
      deleteSessionReading,
      clearSessionReadings,
      voiceTranscripts,
      syncingVoiceTranscripts,
      upsertVoiceTranscript,
      deleteVoiceTranscript,
      requestSaveVoiceTranscriptToDrive,
      syncVoiceTranscriptsFromDrive,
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
      requestUploadCardImageToDrive,
      requestDeleteSheetRow,
      requestRenameDriveFile,
      requestTrashDriveFile,
      setDriveFilter,
      setDriveSearch,
    }),
    [
      user,
      accessToken,
      needsAuth,
      isConnected,
      isLoggingIn,
      loadingWorkspace,
      loadingSheetRows,
      loadingDriveFiles,
      exportingReadingId,
      notice,
      dismissNotice,
      spreadsheets,
      selectedSpreadsheet,
      selectedSheetTab,
      sheetRows,
      driveFiles,
      driveFilter,
      driveSearch,
      arcanaFolder,
      sessionReadings,
      clearedRevision,
      exportReceipts,
      upsertSessionReading,
      deleteSessionReading,
      clearSessionReadings,
      voiceTranscripts,
      syncingVoiceTranscripts,
      upsertVoiceTranscript,
      deleteVoiceTranscript,
      requestSaveVoiceTranscriptToDrive,
      syncVoiceTranscriptsFromDrive,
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
      requestUploadCardImageToDrive,
      requestDeleteSheetRow,
      requestRenameDriveFile,
      requestTrashDriveFile,
    ]
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}

      {notice && (
        <div
          role="status"
          className="fixed bottom-20 left-4 right-4 z-[105] rounded-xl border border-gold-500/60 bg-night-800/95 px-4 py-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.75)] backdrop-blur-md sm:left-auto sm:right-5 sm:max-w-md md:bottom-5"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p
                className={`text-base italic ${
                  notice.tone === "rose" ? "text-rose-400" : "text-ivory"
                }`}
              >
                {notice.message}
              </p>
              {notice.linkUrl && (
                <a
                  href={notice.linkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-block font-display text-[11px] font-bold uppercase tracking-[0.2em] text-gold-300 hover:text-gold-200"
                >
                  {notice.linkLabel ?? "Abrir en Google ↗"}
                </a>
              )}
            </div>
            <button
              type="button"
              onClick={dismissNotice}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-plum-300 transition-colors hover:bg-night-900/60 hover:text-gold-300"
              aria-label="Cerrar notificación"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {confirmAction && (
        <Suspense fallback={null}>
          <ConfirmWorkspaceModal
            action={confirmAction}
            busy={confirmBusy}
            onClose={() => !confirmBusy && setConfirmAction(null)}
          />
        </Suspense>
      )}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace debe usarse dentro de WorkspaceProvider");
  }
  return ctx;
}
