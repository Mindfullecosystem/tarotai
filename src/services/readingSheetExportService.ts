import { POSITIONS, SUIT_LABEL, type DrawnCard, type TarotCardData } from "../data/tarot";
import { moonPhase } from "../components/MoonPhase";
import {
  createArcanaFolder,
  DEFAULT_JOURNAL_TITLE,
  DRIVE_API,
  escapeDriveQueryValue,
  formatSheetRange,
  getSpreadsheetDetails,
  SHEETS_API,
  workspaceFetch,
  type DriveFileItem,
  type SheetTabInfo,
  type SpreadsheetDetails,
} from "../lib/workspaceApi";

/* ============================================================================
   Servicio de Exportación de Lecturas de Tarot a Google Sheets y Google Drive
   ============================================================================ */

export type ReadingSpreadType = "three-card" | "card-of-day" | "custom";

export interface ReadingCardEntry {
  position: string;
  card: TarotCardData;
  reversed: boolean;
}

export interface CompletedTarotReading {
  id: string;
  completedAt: string; // ISO timestamp
  displayDate: string; // Fecha legible en es-ES
  moonPhaseName: string;
  spreadType: ReadingSpreadType;
  spreadLabel: string;
  question: string;
  cards: ReadingCardEntry[];
  synthesis: string;
  personalNotes?: string;
}

export interface ExportSheetDestination {
  spreadsheetId?: string;
  sheetTab?: SheetTabInfo | null;
  preferredSpreadsheetTitle?: string;
  organizeInArcanaDriveFolder?: boolean;
}

export interface SheetExportResult {
  spreadsheet: SpreadsheetDetails;
  sheetTab: SheetTabInfo;
  updatedRange: string;
  updatedRows: number;
  createdNewSpreadsheet: boolean;
  exportedAt: string;
}

export const TAROT_SHEET_HEADERS = [
  "ID Lectura",
  "Fecha y Hora",
  "Fase Lunar",
  "Tipo de Tirada",
  "Pregunta / Intención",
  "Pasado / Carta I",
  "Presente / Carta II",
  "Futuro / Carta III",
  "Orientaciones",
  "Arcanos y Elementos",
  "Síntesis del Oráculo",
  "Notas Personales",
] as const;

const LAST_HEADER_COL = "L";

function makeReadingId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  const ts = Date.now().toString(36).slice(-4).toUpperCase();
  return `${prefix}-${ts}${rand}`;
}

function formatCardSlot(entry?: ReadingCardEntry): string {
  if (!entry) return "—";
  const orientation = entry.reversed ? "Invertida" : "Al derecho";
  return `${entry.card.name} (${entry.card.numeral} · ${orientation})`;
}

function formatElementsSummary(cards: ReadingCardEntry[]): string {
  if (cards.length === 0) return "—";
  return cards
    .map((c) =>
      c.card.arcana === "major"
        ? `${c.card.name}: Arcano Mayor`
        : `${c.card.name}: ${c.card.element ?? SUIT_LABEL[c.card.suit]}`
    )
    .join(" | ");
}

/**
 * Construye un registro estructurado para una tirada completada (1 o 3 cartas).
 */
export function buildCompletedThreeCardReading(params: {
  drawn: DrawnCard[];
  synthesis: string;
  question?: string;
  personalNotes?: string;
  id?: string;
  completedAt?: Date;
  spreadLabel?: string;
  positions?: string[];
}): CompletedTarotReading {
  const when = params.completedAt ?? new Date();
  const { name: lunarName } = moonPhase(when);
  const posList = params.positions ?? POSITIONS;

  return {
    id: params.id ?? makeReadingId(params.drawn.length === 1 ? "TIR1" : "TIR3"),
    completedAt: when.toISOString(),
    displayDate: when.toLocaleString("es-ES"),
    moonPhaseName: lunarName,
    spreadType: "three-card",
    spreadLabel:
      params.spreadLabel?.trim() ||
      (params.drawn.length === 1 ? "Oráculo de una carta" : "Tirada de las tres cartas"),
    question: params.question?.trim() || "Consulta en silencio",
    cards: params.drawn.map((d, idx) => ({
      position: posList[idx] ?? `Carta ${idx + 1}`,
      card: d.card,
      reversed: d.reversed,
    })),
    synthesis: params.synthesis,
    personalNotes: params.personalNotes?.trim() || "",
  };
}

/**
 * Construye un registro estructurado para la Carta del Día revelada.
 */
export function buildCompletedDailyCardReading(params: {
  card: TarotCardData;
  personalNotes?: string;
  date?: Date;
}): CompletedTarotReading {
  const when = params.date ?? new Date();
  const dayKey = `${when.getFullYear()}${String(when.getMonth() + 1).padStart(2, "0")}${String(
    when.getDate()
  ).padStart(2, "0")}`;
  const { name: lunarName } = moonPhase(when);

  return {
    id: `DIA-${dayKey}-${params.card.id.toUpperCase()}`,
    completedAt: when.toISOString(),
    displayDate: when.toLocaleString("es-ES"),
    moonPhaseName: lunarName,
    spreadType: "card-of-day",
    spreadLabel: "Carta del día",
    question: `Augurio diario (${when.toLocaleDateString("es-ES", {
      day: "numeric",
      month: "long",
      year: "numeric",
    })})`,
    cards: [
      {
        position: "Augurio del día",
        card: params.card,
        reversed: false,
      },
    ],
    synthesis: params.card.description,
    personalNotes: params.personalNotes?.trim() || params.card.upright.join(" · "),
  };
}

/**
 * Construye un apunte libre compatible con la exportación a Google Sheets.
 */
export function buildCustomNoteReading(params: {
  question?: string;
  cardsText?: string;
  notes: string;
}): CompletedTarotReading {
  const when = new Date();
  const { name: lunarName } = moonPhase(when);
  return {
    id: makeReadingId("NOTA"),
    completedAt: when.toISOString(),
    displayDate: when.toLocaleString("es-ES"),
    moonPhaseName: lunarName,
    spreadType: "custom",
    spreadLabel: "Apunte personal",
    question: params.question?.trim() || "Reflexión libre",
    cards: [],
    synthesis: params.notes.trim(),
    personalNotes: params.cardsText?.trim()
      ? `Cartas citadas: ${params.cardsText.trim()}`
      : "",
  };
}

/**
 * Convierte una lectura completada en una fila ordenada para Google Sheets.
 */
export function serializeReadingToSheetRow(reading: CompletedTarotReading): string[] {
  const orientations =
    reading.cards.length > 0
      ? reading.cards
          .map((c) => `${c.position}: ${c.reversed ? "Invertida" : "Al derecho"}`)
          .join(" | ")
      : "—";

  const slot1 =
    reading.cards[0] !== undefined
      ? formatCardSlot(reading.cards[0])
      : reading.personalNotes?.startsWith("Cartas citadas:")
      ? reading.personalNotes.replace("Cartas citadas:", "").trim()
      : "—";

  return [
    reading.id,
    reading.displayDate,
    reading.moonPhaseName,
    reading.spreadLabel,
    reading.question || "Consulta en silencio",
    slot1,
    formatCardSlot(reading.cards[1]),
    formatCardSlot(reading.cards[2]),
    orientations,
    formatElementsSummary(reading.cards),
    reading.synthesis,
    reading.personalNotes || "",
  ];
}

/**
 * Aplica estilo editorial (fondo ciruela profundo y tipografía dorada) a la fila de cabecera.
 */
async function styleSheetHeaderRow(spreadsheetId: string, sheetId: number): Promise<void> {
  try {
    await workspaceFetch(`${SHEETS_API}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requests: [
          {
            repeatCell: {
              range: {
                sheetId,
                startRowIndex: 0,
                endRowIndex: 1,
                startColumnIndex: 0,
                endColumnIndex: TAROT_SHEET_HEADERS.length,
              },
              cell: {
                userEnteredFormat: {
                  backgroundColor: { red: 0.09, green: 0.063, blue: 0.153 },
                  textFormat: {
                    foregroundColor: { red: 0.941, green: 0.831, blue: 0.604 },
                    bold: true,
                  },
                  verticalAlignment: "MIDDLE",
                },
              },
              fields: "userEnteredFormat(backgroundColor,textFormat,verticalAlignment)",
            },
          },
          {
            updateSheetProperties: {
              properties: {
                sheetId,
                gridProperties: { frozenRowCount: 1 },
              },
              fields: "gridProperties.frozenRowCount",
            },
          },
        ],
      }),
    });
  } catch {
    // El formato visual es opcional; no interrumpe la escritura de datos.
  }
}

/**
 * Si la pestaña destino está vacía (sin fila A1:L1), inicializa las cabeceras de exportación.
 */
export async function ensureSheetTabHeaders(
  spreadsheetId: string,
  tab: SheetTabInfo
): Promise<void> {
  const checkRange = encodeURIComponent(
    formatSheetRange(tab.title, `A1:${LAST_HEADER_COL}1`)
  );
  const checkRes = await workspaceFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${checkRange}`
  );
  const checkData = (await checkRes.json()) as { values?: string[][] };
  const firstRow = checkData.values?.[0] ?? [];

  const hasContent = firstRow.some((cell) => String(cell ?? "").trim().length > 0);
  if (hasContent) return;

  await workspaceFetch(
    `${SHEETS_API}/${encodeURIComponent(
      spreadsheetId
    )}/values/${checkRange}?valueInputOption=USER_ENTERED`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        values: [[...TAROT_SHEET_HEADERS]],
      }),
    }
  );

  await styleSheetHeaderRow(spreadsheetId, tab.sheetId);
}

/**
 * Mueve una hoja recién creada a la carpeta dedicada de Arcana en Google Drive.
 */
async function moveFileToArcanaDriveFolder(fileId: string): Promise<void> {
  try {
    const folder = await createArcanaFolder();
    const metaRes = await workspaceFetch(
      `${DRIVE_API}/files/${encodeURIComponent(fileId)}?fields=parents`
    );
    const meta = (await metaRes.json()) as { parents?: string[] };
    const previousParents = (meta.parents ?? []).join(",");

    const params = new URLSearchParams({
      addParents: folder.id,
      fields: "id,parents",
    });
    if (previousParents) {
      params.set("removeParents", previousParents);
    }

    await workspaceFetch(
      `${DRIVE_API}/files/${encodeURIComponent(fileId)}?${params.toString()}`,
      { method: "PATCH" }
    );
  } catch {
    // Si no se puede mover de carpeta, la hoja sigue siendo plenamente accesible en Mi unidad.
  }
}

/**
 * Crea una nueva hoja de cálculo estructurada para exportar lecturas de tarot.
 */
export async function createConnectedReadingSpreadsheet(
  title = DEFAULT_JOURNAL_TITLE,
  organizeInDriveFolder = true
): Promise<SpreadsheetDetails> {
  const initialTabTitle = "Lecturas";
  const res = await workspaceFetch(SHEETS_API, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      properties: { title: title.trim() || DEFAULT_JOURNAL_TITLE },
      sheets: [
        {
          properties: {
            title: initialTabTitle,
            gridProperties: {
              frozenRowCount: 1,
              columnCount: TAROT_SHEET_HEADERS.length,
            },
          },
        },
      ],
    }),
  });

  const created = (await res.json()) as {
    spreadsheetId: string;
    sheets?: Array<{ properties?: { sheetId?: number; title?: string; index?: number } }>;
  };

  const tabProp = created.sheets?.[0]?.properties;
  const tab: SheetTabInfo = {
    sheetId: tabProp?.sheetId ?? 0,
    title: tabProp?.title ?? initialTabTitle,
    index: tabProp?.index ?? 0,
  };

  await ensureSheetTabHeaders(created.spreadsheetId, tab);

  if (organizeInDriveFolder) {
    await moveFileToArcanaDriveFolder(created.spreadsheetId);
  }

  return getSpreadsheetDetails(created.spreadsheetId);
}

/**
 * Busca en Google Drive una hoja existente de Arcana o crea una nueva si no existe.
 */
export async function findOrCreateConnectedTarotSheet(options?: {
  preferredTitle?: string;
  organizeInArcanaDriveFolder?: boolean;
}): Promise<{ spreadsheet: SpreadsheetDetails; createdNew: boolean }> {
  const title = options?.preferredTitle?.trim() || DEFAULT_JOURNAL_TITLE;
  const q = [
    "mimeType = 'application/vnd.google-apps.spreadsheet'",
    `name = '${escapeDriveQueryValue(title)}'`,
    "trashed = false",
  ].join(" and ");

  const params = new URLSearchParams({
    q,
    pageSize: "1",
    orderBy: "modifiedTime desc",
    fields: "files(id,name)",
  });

  const searchRes = await workspaceFetch(`${DRIVE_API}/files?${params.toString()}`);
  const searchData = (await searchRes.json()) as { files?: DriveFileItem[] };
  const existing = searchData.files?.[0];

  if (existing) {
    const details = await getSpreadsheetDetails(existing.id);
    return { spreadsheet: details, createdNew: false };
  }

  const created = await createConnectedReadingSpreadsheet(
    title,
    options?.organizeInArcanaDriveFolder ?? true
  );
  return { spreadsheet: created, createdNew: true };
}

/**
 * Resuelve la hoja y pestaña destino reales (sin asumir nombres fijos como "Sheet1").
 */
async function resolveTargetSheetAndTab(
  destination?: ExportSheetDestination
): Promise<{
  spreadsheet: SpreadsheetDetails;
  sheetTab: SheetTabInfo;
  createdNewSpreadsheet: boolean;
}> {
  if (destination?.spreadsheetId) {
    const spreadsheet = await getSpreadsheetDetails(destination.spreadsheetId);
    const matchedTab =
      (destination.sheetTab &&
        spreadsheet.sheets.find(
          (t) =>
            t.sheetId === destination.sheetTab?.sheetId ||
            t.title === destination.sheetTab?.title
        )) ??
      spreadsheet.sheets[0];

    if (!matchedTab) {
      throw new Error("La hoja de Google Sheets seleccionada no contiene pestañas disponibles.");
    }

    return {
      spreadsheet,
      sheetTab: matchedTab,
      createdNewSpreadsheet: false,
    };
  }

  const { spreadsheet, createdNew } = await findOrCreateConnectedTarotSheet({
    preferredTitle: destination?.preferredSpreadsheetTitle,
    organizeInArcanaDriveFolder: destination?.organizeInArcanaDriveFolder ?? true,
  });

  const firstTab = spreadsheet.sheets[0];
  if (!firstTab) {
    throw new Error("No se encontró ninguna pestaña válida en la hoja de cálculo.");
  }

  return {
    spreadsheet,
    sheetTab: firstTab,
    createdNewSpreadsheet: createdNew,
  };
}

/**
 * Exporta una lectura de tarot completada a la hoja de Google Sheets conectada.
 */
export async function exportReadingToSheet(
  reading: CompletedTarotReading,
  destination?: ExportSheetDestination
): Promise<SheetExportResult> {
  return exportReadingsBatchToSheet([reading], destination);
}

/**
 * Exporta una o varias lecturas completadas en una sola operación a Google Sheets.
 */
export async function exportReadingsBatchToSheet(
  readings: CompletedTarotReading[],
  destination?: ExportSheetDestination
): Promise<SheetExportResult> {
  if (readings.length === 0) {
    throw new Error("No hay lecturas completadas para exportar.");
  }

  const { spreadsheet, sheetTab, createdNewSpreadsheet } =
    await resolveTargetSheetAndTab(destination);

  await ensureSheetTabHeaders(spreadsheet.spreadsheetId, sheetTab);

  const values = readings.map(serializeReadingToSheetRow);
  const appendRange = encodeURIComponent(
    formatSheetRange(sheetTab.title, `A:${LAST_HEADER_COL}`)
  );

  const res = await workspaceFetch(
    `${SHEETS_API}/${encodeURIComponent(
      spreadsheet.spreadsheetId
    )}/values/${appendRange}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ values }),
    }
  );

  const data = (await res.json()) as {
    updates?: {
      updatedRange?: string;
      updatedRows?: number;
    };
  };

  return {
    spreadsheet,
    sheetTab,
    updatedRange: data.updates?.updatedRange ?? formatSheetRange(sheetTab.title),
    updatedRows: data.updates?.updatedRows ?? readings.length,
    createdNewSpreadsheet,
    exportedAt: new Date().toISOString(),
  };
}
