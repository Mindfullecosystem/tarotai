import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  activatePassInStore,
  confirmBookingPaymentInStore,
  createBookingInStore,
  getBookedSlotsFromStore,
  getPassStatusFromStore,
  upsertLeadRecord,
} from "./serverStore.ts";

function makeTempStorePath(suffix: string): string {
  return path.join(
    os.tmpdir(),
    `arcana-store-test-${Date.now()}-${suffix}.json`
  );
}

test("upsertLeadRecord and activatePassInStore persist across reads", () => {
  const file = makeTempStorePath("pass");
  try {
    const leadRes = upsertLeadRecord(file, {
      email: "Lucia@Ejemplo.ES",
      name: "Lucía",
      source: "reading-second-spread",
    });
    assert.equal(leadRes.record.email, "lucia@ejemplo.es");
    assert.equal(leadRes.totalMembers, 1);

    const now = new Date("2026-11-22T12:00:00Z");
    const pass = activatePassInStore(
      file,
      { email: "Lucia@Ejemplo.ES", name: "Lucía", durationDays: 30 },
      now
    );
    assert.equal(pass.email, "lucia@ejemplo.es");

    const status = getPassStatusFromStore(
      file,
      "lucia@ejemplo.es",
      now.getTime() + 1000
    );
    assert.equal(status.active, true);
    assert.equal(status.record?.name, "Lucía");

    const expiredStatus = getPassStatusFromStore(
      file,
      "lucia@ejemplo.es",
      now.getTime() + 31 * 86400000
    );
    assert.equal(expiredStatus.active, false);
  } finally {
    fs.rmSync(file, { force: true });
  }
});

test("createBookingInStore reserves slot atomically and blocks double booking", () => {
  const file = makeTempStorePath("booking");
  try {
    const first = createBookingInStore(file, {
      planId: "sesion-directo",
      planName: "Sesión Privada 1 a 1 en Directo",
      price: 45,
      email: "ana@ejemplo.es",
      name: "Ana",
      modality: "Videollamada privada",
      dateIso: "2026-11-24",
      time: "16:30",
      topic: "Cambio profesional",
    });

    assert.equal(first.ok, true);
    if (!first.ok) throw new Error("expected ok");
    assert.match(first.booking.bookingCode, /^ARC-/);
    assert.match(
      first.booking.googleCalendarUrl ?? "",
      /calendar\.google\.com\/calendar\/render/
    );

    const booked = getBookedSlotsFromStore(file);
    assert.deepEqual(booked, ["2026-11-24|16:30"]);

    const collision = createBookingInStore(file, {
      planId: "sesion-directo",
      planName: "Sesión Privada 1 a 1 en Directo",
      price: 45,
      email: "otro@ejemplo.es",
      dateIso: "2026-11-24",
      time: "16:30",
    });
    assert.equal(collision.ok, false);
    if (collision.ok) throw new Error("expected collision");
    assert.equal(collision.status, 409);

    const confirmed = confirmBookingPaymentInStore(
      file,
      first.booking.bookingCode
    );
    assert.equal(confirmed?.paymentConfirmed, true);
  } finally {
    fs.rmSync(file, { force: true });
  }
});
