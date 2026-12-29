import fs from "node:fs";
import path from "node:path";
import {
  buildGoogleCalendarTemplateUrl,
  buildSlotKey,
  formatBookingSlotHuman,
  generateBookingCode,
} from "./bookingCalendar.ts";

export interface LeadEntry {
  email: string;
  name: string;
  source: string;
  planId?: string;
  modality?: string;
  schedule?: string;
  topic?: string;
  shippingAddress?: string;
  registeredAt: string;
}

export interface PassRecord {
  email: string;
  name: string;
  activatedAtIso: string;
  expiresAtIso: string;
}

export interface BookingRecord {
  bookingCode: string;
  planId: string;
  planName: string;
  price: number;
  email: string;
  name: string;
  modality?: string;
  dateIso?: string;
  time?: string;
  slotKey?: string;
  slotHumanLabel?: string;
  googleCalendarUrl?: string;
  topic?: string;
  shippingAddress?: string;
  createdAtIso: string;
  paymentConfirmed: boolean;
}

export interface ArcanaStoreData {
  leads: Record<string, LeadEntry>;
  passes: Record<string, PassRecord>;
  bookings: Record<string, BookingRecord>;
  bookedSlots: Record<string, string>; // slotKey -> bookingCode
}

export function createEmptyStoreData(): ArcanaStoreData {
  return {
    leads: {},
    passes: {},
    bookings: {},
    bookedSlots: {},
  };
}

export function readStore(filePath: string): ArcanaStoreData {
  try {
    if (!fs.existsSync(filePath)) {
      return createEmptyStoreData();
    }
    const raw = fs.readFileSync(filePath, "utf-8");
    const parsed = JSON.parse(raw) as Partial<ArcanaStoreData>;
    return {
      leads: parsed.leads && typeof parsed.leads === "object" ? parsed.leads : {},
      passes: parsed.passes && typeof parsed.passes === "object" ? parsed.passes : {},
      bookings:
        parsed.bookings && typeof parsed.bookings === "object" ? parsed.bookings : {},
      bookedSlots:
        parsed.bookedSlots && typeof parsed.bookedSlots === "object"
          ? parsed.bookedSlots
          : {},
    };
  } catch (err) {
    console.warn(
      `[arcana-store] No se pudo leer ${filePath}, usando almacén vacío en memoria:`,
      err instanceof Error ? err.message : err
    );
    return createEmptyStoreData();
  }
}

export function writeStore(filePath: string, data: ArcanaStoreData): void {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpFile = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), "utf-8");
  fs.renameSync(tmpFile, filePath);
}

export function upsertLeadRecord(
  filePath: string,
  input: {
    email: string;
    name?: string;
    source?: string;
    planId?: string;
    modality?: string;
    schedule?: string;
    topic?: string;
    shippingAddress?: string;
  },
  now: Date = new Date()
): { record: LeadEntry; totalMembers: number } {
  const cleanEmail = input.email.trim().toLowerCase();
  const data = readStore(filePath);
  const existing = data.leads[cleanEmail];
  const registeredAt = now.toISOString();

  const record: LeadEntry = {
    email: cleanEmail,
    name: String(input.name || existing?.name || "")
      .trim()
      .slice(0, 120),
    source: String(input.source || "lunar-circle")
      .trim()
      .slice(0, 64),
    planId: input.planId ? String(input.planId).slice(0, 64) : existing?.planId,
    modality: input.modality
      ? String(input.modality).slice(0, 80)
      : existing?.modality,
    schedule: input.schedule
      ? String(input.schedule).slice(0, 80)
      : existing?.schedule,
    topic: input.topic ? String(input.topic).slice(0, 400) : existing?.topic,
    shippingAddress: input.shippingAddress
      ? String(input.shippingAddress).slice(0, 300)
      : existing?.shippingAddress,
    registeredAt,
  };

  data.leads[cleanEmail] = record;
  writeStore(filePath, data);
  return { record, totalMembers: Object.keys(data.leads).length };
}

export function activatePassInStore(
  filePath: string,
  input: { email: string; name?: string; durationDays?: number },
  now: Date = new Date()
): PassRecord {
  const cleanEmail = input.email.trim().toLowerCase();
  const daysNum = Number(input.durationDays ?? 30);
  const safeDays =
    Number.isFinite(daysNum) && daysNum > 0 ? Math.min(365, daysNum) : 30;
  const nowMs = now.getTime();
  const data = readStore(filePath);
  const existing = data.passes[cleanEmail];
  const existingExpMs = existing ? Date.parse(existing.expiresAtIso) : 0;
  const baseMs =
    Number.isFinite(existingExpMs) && existingExpMs > nowMs
      ? existingExpMs
      : nowMs;

  const record: PassRecord = {
    email: cleanEmail,
    name: String(input.name || existing?.name || "")
      .trim()
      .slice(0, 120),
    activatedAtIso: existing?.activatedAtIso ?? new Date(nowMs).toISOString(),
    expiresAtIso: new Date(baseMs + safeDays * 86400000).toISOString(),
  };

  data.passes[cleanEmail] = record;
  writeStore(filePath, data);
  return record;
}

export function getPassStatusFromStore(
  filePath: string,
  email: string,
  nowMs: number = Date.now()
): { active: boolean; record?: PassRecord } {
  const cleanEmail = email.trim().toLowerCase();
  const data = readStore(filePath);
  const record = data.passes[cleanEmail];
  if (!record) return { active: false };
  const expMs = Date.parse(record.expiresAtIso);
  if (Number.isNaN(expMs) || expMs <= nowMs) {
    delete data.passes[cleanEmail];
    writeStore(filePath, data);
    return { active: false };
  }
  return { active: true, record };
}

export function getBookedSlotsFromStore(filePath: string): string[] {
  const data = readStore(filePath);
  return Object.keys(data.bookedSlots);
}

export function createBookingInStore(
  filePath: string,
  input: {
    planId: string;
    planName: string;
    price: number;
    email: string;
    name?: string;
    modality?: string;
    dateIso?: string;
    time?: string;
    topic?: string;
    shippingAddress?: string;
  },
  now: Date = new Date()
):
  | { ok: true; booking: BookingRecord }
  | { ok: false; status: number; error: string } {
  const cleanEmail = input.email.trim().toLowerCase();
  const data = readStore(filePath);

  let slotKey: string | undefined;
  let slotHumanLabel: string | undefined;
  let googleCalendarUrl: string | undefined;

  if (input.dateIso && input.time) {
    slotKey = buildSlotKey(input.dateIso, input.time);
    if (data.bookedSlots[slotKey]) {
      return {
        ok: false,
        status: 409,
        error:
          "Ese día y hora acaban de ser reservados por otra persona. Elige otro hueco libre.",
      };
    }
    slotHumanLabel = formatBookingSlotHuman(input.dateIso, input.time);
  }

  let bookingCode = generateBookingCode(now);
  while (data.bookings[bookingCode]) {
    bookingCode = generateBookingCode(now);
  }

  if (input.dateIso && input.time) {
    googleCalendarUrl = buildGoogleCalendarTemplateUrl({
      bookingCode,
      planName: input.planName,
      dateIso: input.dateIso,
      time: input.time,
      modality: input.modality,
      clientEmail: cleanEmail,
      topic: input.topic?.trim() || undefined,
    });
  }

  const booking: BookingRecord = {
    bookingCode,
    planId: input.planId,
    planName: input.planName,
    price: input.price,
    email: cleanEmail,
    name: String(input.name || "").trim().slice(0, 120),
    modality: input.modality?.trim().slice(0, 80),
    dateIso: input.dateIso,
    time: input.time,
    slotKey,
    slotHumanLabel,
    googleCalendarUrl,
    topic: input.topic?.trim().slice(0, 400),
    shippingAddress: input.shippingAddress?.trim().slice(0, 300),
    createdAtIso: now.toISOString(),
    paymentConfirmed: false,
  };

  data.bookings[bookingCode] = booking;
  if (slotKey) {
    data.bookedSlots[slotKey] = bookingCode;
  }

  writeStore(filePath, data);
  return { ok: true, booking };
}

export function confirmBookingPaymentInStore(
  filePath: string,
  bookingCode: string
): BookingRecord | null {
  const cleanCode = bookingCode.trim().toUpperCase();
  const data = readStore(filePath);
  const existing = data.bookings[cleanCode];
  if (!existing) return null;
  const updated: BookingRecord = {
    ...existing,
    paymentConfirmed: true,
  };
  data.bookings[cleanCode] = updated;
  writeStore(filePath, data);
  return updated;
}
