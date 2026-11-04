export class WorkspaceAuthError extends Error {
  constructor(message = "La sesión con Google expiró. Vuelve a iniciar sesión.") {
    super(message);
    this.name = "WorkspaceAuthError";
  }
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  webViewLink?: string;
  iconLink?: string;
  size?: string;
  parents?: string[];
}

export interface SheetTabInfo {
  sheetId: number;
  title: string;
  index: number;
}

export interface SpreadsheetDetails {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl?: string;
  sheets: SheetTabInfo[];
}

export const DRIVE_API = "https://www.googleapis.com/drive/v3";
export const DRIVE_UPLOAD_API = "https://www.googleapis.com/upload/drive/v3";
export const SHEETS_API = "https://sheets.googleapis.com/v4/spreadsheets";

export const ARCANA_FOLDER_NAME = "Arcana · Oráculo de Tarot";
export const DEFAULT_JOURNAL_TITLE = "Bitácora de Tarot · Arcana";

export async function workspaceFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const { getAccessToken, invalidateAccessToken } = await import("./workspaceAuth");
  const token = await getAccessToken();
  if (!token) {
    throw new WorkspaceAuthError();
  }

  const headers = new Headers(init.headers || {});
  headers.set("Authorization", `Bearer ${token}`);

  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    invalidateAccessToken();
    throw new WorkspaceAuthError();
  }
  if (!res.ok) {
    let detail = "";
    try {
      const errJson = await res.json();
      detail = errJson?.error?.message || "";
    } catch {
      // ignore parse failure
    }
    throw new Error(detail || `Error de Google Workspace (${res.status})`);
  }
  return res;
}

export function escapeDriveQueryValue(val: string): string {
  return val.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

export function formatSheetRange(sheetTitle: string, cellRange?: string): string {
  const escaped = `'${sheetTitle.replace(/'/g, "''")}'`;
  return cellRange ? `${escaped}!${cellRange}` : escaped;
}

/* ==================== GOOGLE DRIVE API ==================== */

export async function listDriveFiles(options: {
  search?: string;
  filter?: "all" | "folder" | "spreadsheets" | "documents" | "images";
  folderId?: string | null;
  pageSize?: number;
} = {}): Promise<DriveFileItem[]> {
  const clauses: string[] = ["trashed = false"];

  if (options.filter === "folder" && options.folderId) {
    clauses.push(`'${escapeDriveQueryValue(options.folderId)}' in parents`);
  } else if (options.filter === "spreadsheets") {
    clauses.push("mimeType = 'application/vnd.google-apps.spreadsheet'");
  } else if (options.filter === "documents") {
    clauses.push(
      "(mimeType = 'application/vnd.google-apps.document' or mimeType contains 'text/' or name contains '.md' or name contains '.txt')"
    );
  } else if (options.filter === "images") {
    clauses.push("mimeType contains 'image/'");
  }

  if (options.search && options.search.trim()) {
    clauses.push(`name contains '${escapeDriveQueryValue(options.search.trim())}'`);
  }

  const params = new URLSearchParams({
    q: clauses.join(" and "),
    pageSize: String(options.pageSize ?? 24),
    orderBy: "modifiedTime desc",
    fields: "files(id,name,mimeType,modifiedTime,webViewLink,iconLink,size,parents)",
  });

  const res = await workspaceFetch(`${DRIVE_API}/files?${params.toString()}`);
  const data = (await res.json()) as { files?: DriveFileItem[] };
  return data.files ?? [];
}

export async function findArcanaFolder(): Promise<DriveFileItem | null> {
  const q = `mimeType = 'application/vnd.google-apps.folder' and name = '${escapeDriveQueryValue(
    ARCANA_FOLDER_NAME
  )}' and trashed = false`;
  const params = new URLSearchParams({
    q,
    pageSize: "1",
    fields: "files(id,name,mimeType,webViewLink)",
  });
  const res = await workspaceFetch(`${DRIVE_API}/files?${params.toString()}`);
  const data = (await res.json()) as { files?: DriveFileItem[] };
  return data.files?.[0] ?? null;
}

export async function createArcanaFolder(): Promise<DriveFileItem> {
  const existing = await findArcanaFolder();
  if (existing) return existing;

  const res = await workspaceFetch(
    `${DRIVE_API}/files?fields=id,name,mimeType,webViewLink,modifiedTime`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: ARCANA_FOLDER_NAME,
        mimeType: "application/vnd.google-apps.folder",
      }),
    }
  );
  return (await res.json()) as DriveFileItem;
}

export async function createDriveReadingDocument(params: {
  name: string;
  content: string;
  folderId?: string | null;
  asGoogleDoc?: boolean;
}): Promise<DriveFileItem> {
  const boundary = "arcana_oracle_boundary_" + Date.now();
  const metadata: Record<string, unknown> = {
    name: params.name,
    mimeType: params.asGoogleDoc ? "application/vnd.google-apps.document" : "text/markdown",
  };
  if (params.folderId) {
    metadata.parents = [params.folderId];
  }

  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: text/plain; charset=UTF-8\r\n\r\n` +
    `${params.content}\r\n` +
    `--${boundary}--`;

  const res = await workspaceFetch(
    `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id,name,mimeType,modifiedTime,webViewLink`,
    {
      method: "POST",
      headers: {
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );
  return (await res.json()) as DriveFileItem;
}

export async function uploadCardImageToDrive(params: {
  name: string;
  dataUrl: string;
  folderId?: string | null;
}): Promise<DriveFileItem> {
  const match = params.dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  let mimeType = "image/png";
  let base64Payload = "";

  if (match) {
    mimeType = match[1];
    base64Payload = match[2];
  } else {
    const fetched = await fetch(params.dataUrl);
    const blob = await fetched.blob();
    mimeType = blob.type || "image/png";
    const buf = await blob.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let binary = "";
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    base64Payload = btoa(binary);
  }

  const boundary = "arcana_card_img_" + Date.now();
  const metadata: Record<string, unknown> = {
    name: params.name.endsWith(".png") || params.name.endsWith(".jpg") ? params.name : `${params.name}.png`,
    mimeType,
  };
  if (params.folderId) {
    metadata.parents = [params.folderId];
  }

  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${mimeType}\r\n` +
    `Content-Transfer-Encoding: base64\r\n\r\n` +
    `${base64Payload}\r\n` +
    `--${boundary}--`;

  const res = await workspaceFetch(
    `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id,name,mimeType,modifiedTime,webViewLink`,
    {
      method: "POST",
      headers: {
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );
  return (await res.json()) as DriveFileItem;
}

export async function readDriveImageAsDataUrl(file: DriveFileItem): Promise<string> {
  const res = await workspaceFetch(
    `${DRIVE_API}/files/${encodeURIComponent(file.id)}?alt=media`
  );
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("No se pudo leer la imagen desde Google Drive."));
    reader.readAsDataURL(blob);
  });
}

export async function readDriveFileText(file: DriveFileItem): Promise<string> {
  if (file.mimeType === "application/vnd.google-apps.document") {
    const res = await workspaceFetch(
      `${DRIVE_API}/files/${encodeURIComponent(file.id)}/export?mimeType=text/plain`
    );
    return await res.text();
  }
  const res = await workspaceFetch(
    `${DRIVE_API}/files/${encodeURIComponent(file.id)}?alt=media`
  );
  return await res.text();
}

export async function renameDriveFile(fileId: string, newName: string): Promise<DriveFileItem> {
  const res = await workspaceFetch(
    `${DRIVE_API}/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType,modifiedTime,webViewLink`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName }),
    }
  );
  return (await res.json()) as DriveFileItem;
}

export async function trashDriveFile(fileId: string): Promise<void> {
  await workspaceFetch(`${DRIVE_API}/files/${encodeURIComponent(fileId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ trashed: true }),
  });
}

/* ==================== GOOGLE SHEETS API ==================== */

export async function listUserSpreadsheets(): Promise<DriveFileItem[]> {
  return listDriveFiles({ filter: "spreadsheets", pageSize: 30 });
}

export async function getSpreadsheetDetails(spreadsheetId: string): Promise<SpreadsheetDetails> {
  const params = new URLSearchParams({
    fields: "spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title,index)",
  });
  const res = await workspaceFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}?${params.toString()}`
  );
  const data = (await res.json()) as {
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { sheetId?: number; title?: string; index?: number } }>;
  };

  const sheets: SheetTabInfo[] = (data.sheets ?? []).map((s, idx) => ({
    sheetId: s.properties?.sheetId ?? idx,
    title: s.properties?.title ?? `Hoja ${idx + 1}`,
    index: s.properties?.index ?? idx,
  }));

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title ?? "Hoja sin título",
    spreadsheetUrl: data.spreadsheetUrl,
    sheets,
  };
}

export async function readSheetRows(
  spreadsheetId: string,
  sheetTitle: string
): Promise<string[][]> {
  const range = encodeURIComponent(formatSheetRange(sheetTitle, "A1:L200"));
  const res = await workspaceFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${range}`
  );
  const data = (await res.json()) as { values?: string[][] };
  return data.values ?? [];
}

export async function deleteSheetRowByIndex(
  spreadsheetId: string,
  sheetId: number,
  zeroBasedRowIndex: number
): Promise<void> {
  await workspaceFetch(`${SHEETS_API}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      requests: [
        {
          deleteDimension: {
            range: {
              sheetId,
              dimension: "ROWS",
              startIndex: zeroBasedRowIndex,
              endIndex: zeroBasedRowIndex + 1,
            },
          },
        },
      ],
    }),
  });
}
