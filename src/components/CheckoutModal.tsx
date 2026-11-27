import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import confetti from "canvas-confetti";
import { Calendar, CheckCircle2, Download, ExternalLink } from "lucide-react";
import {
  ASYNC_READING_PLAN,
  LIVE_SESSION_PLAN,
  formatEuroPrice,
  isValidEmail,
  type CatalogPlan,
} from "../lib/accessQuota";
import {
  buildGoogleCalendarTemplateUrl,
  buildSessionIcsContent,
  formatBookingSlotHuman,
  generateAvailableDays,
  generateBookingCode,
  triggerTextFileDownload,
} from "../lib/bookingCalendar";
import { acquireScrollLock } from "../lib/scrollLock";
import { useAccess } from "../context/AccessContext";

const SUMUP_LINK_ID = "QVDJ846Y";

function buildSumupUrl(params: {
  plan: CatalogPlan;
  modality?: string;
  slotLabel?: string;
  bookingCode?: string;
}): string {
  const details = [
    params.bookingCode ? `Ref ${params.bookingCode}` : "",
    params.plan.requiresSchedule ? params.modality : "",
    params.plan.requiresSchedule ? params.slotLabel : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const title = details
    ? `${params.plan.name} (${details}) · Arcana`
    : `${params.plan.name} · Arcana`;

  return `https://pay.sumup.com/b2c/${SUMUP_LINK_ID}?amount=${params.plan.price.toFixed(
    2
  )}&title=${encodeURIComponent(title)}&currency=EUR`;
}

type Step = "form" | "processing" | "review";

const LIVE_MODALITIES = [
  "Videollamada privada",
  "Solo voz en directo",
] as const;

interface RegisteredBookingSummary {
  bookingCode: string;
  dateIso?: string;
  time?: string;
  slotHumanLabel?: string;
  googleCalendarUrl?: string;
}

export default function CheckoutModal({
  plan,
  initialTopic = "",
  onClose,
}: {
  plan: CatalogPlan;
  initialTopic?: string;
  onClose: () => void;
}) {
  const {
    quotaState,
    hasActivePass,
    activateDigitalPass,
    submitLeadRecord,
    unlockWithEmail,
  } = useAccess();

  const [activePlan, setActivePlan] = useState<CatalogPlan>(plan);
  const [step, setStep] = useState<Step>("form");
  const [email, setEmail] = useState(quotaState.memberEmail);
  const [name, setName] = useState(quotaState.memberName);
  const [modality, setModality] = useState<string>(LIVE_MODALITIES[0]);
  const [bookedSlots, setBookedSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const availableDays = useMemo(
    () => generateAvailableDays(new Date(), bookedSlots, 10),
    [bookedSlots]
  );

  const [selectedDateIso, setSelectedDateIso] = useState<string>("");
  const [selectedTime, setSelectedTime] = useState<string>("");

  const [topic, setTopic] = useState(initialTopic);
  const [shippingAddress, setShippingAddress] = useState("");
  const [error, setError] = useState("");

  const [bookingSummary, setBookingSummary] =
    useState<RegisteredBookingSummary | null>(null);
  const [sumupVisited, setSumupVisited] = useState(false);
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [passActivatedNow, setPassActivatedNow] = useState(false);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    setActivePlan(plan);
  }, [plan]);

  useEffect(() => {
    setTopic(initialTopic);
  }, [initialTopic]);

  // Cargar huecos reservados reales cuando la modalidad requiere cita
  useEffect(() => {
    if (!activePlan.requiresSchedule) return;
    let active = true;
    setLoadingSlots(true);
    fetch("/api/slots")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { bookedSlots?: string[] } | null) => {
        if (!active || !data?.bookedSlots) return;
        setBookedSlots(data.bookedSlots);
      })
      .catch(() => {
        // Fallback silencioso a agenda estándar si no hay red
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });
    return () => {
      active = false;
    };
  }, [activePlan.requiresSchedule]);

  // Preseleccionar primer día y primera hora disponible al cargar
  useEffect(() => {
    if (!activePlan.requiresSchedule || availableDays.length === 0) return;
    const currentDay =
      availableDays.find((d) => d.dateIso === selectedDateIso) ??
      availableDays.find((d) => d.slots.some((s) => !s.booked)) ??
      availableDays[0];

    if (!currentDay) return;
    if (selectedDateIso !== currentDay.dateIso) {
      setSelectedDateIso(currentDay.dateIso);
    }
    const stillValid = currentDay.slots.find(
      (s) => s.time === selectedTime && !s.booked
    );
    if (!stillValid) {
      const firstOpen = currentDay.slots.find((s) => !s.booked);
      setSelectedTime(firstOpen?.time ?? "");
    }
  }, [activePlan.requiresSchedule, availableDays, selectedDateIso, selectedTime]);

  useEffect(() => {
    const releaseScroll = acquireScrollLock();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      releaseScroll();
      timers.current.forEach(clearTimeout);
    };
  }, [onClose]);

  const activeDayOption = useMemo(
    () =>
      availableDays.find((d) => d.dateIso === selectedDateIso) ??
      availableDays[0],
    [availableDays, selectedDateIso]
  );

  const fireGoldConfetti = () => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const gold = ["#d9b36c", "#f0d49a", "#b8934f", "#efe6d4"];
    confetti({
      particleCount: 85,
      spread: 68,
      origin: { y: 0.6 },
      colors: gold,
    });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!isValidEmail(cleanEmail)) {
      setError("Escribe un correo electrónico válido para continuar.");
      return;
    }

    if (activePlan.requiresSchedule && (!selectedDateIso || !selectedTime)) {
      setError(
        "Elige un día y una hora disponibles en la agenda de Elena para bloquear tu cita."
      );
      return;
    }

    if (activePlan.kind === "async_reading" && !topic.trim()) {
      setError(
        "Cuéntale brevemente tu pregunta o situación a Elena para grabar tu lectura personalizada."
      );
      return;
    }

    if (activePlan.requiresShipping && shippingAddress.trim().length < 8) {
      setError(
        "Indica tu dirección completa, ciudad y código postal para el envío certificado del mazo."
      );
      return;
    }

    setError("");
    setStep("processing");

    void unlockWithEmail(cleanEmail, name, `checkout-${activePlan.id}`);

    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: activePlan.id,
          planName: activePlan.name,
          price: activePlan.price,
          email: cleanEmail,
          name: name.trim(),
          modality: activePlan.requiresSchedule ? modality : undefined,
          dateIso: activePlan.requiresSchedule ? selectedDateIso : undefined,
          time: activePlan.requiresSchedule ? selectedTime : undefined,
          topic: topic.trim() || undefined,
          shippingAddress: activePlan.requiresShipping
            ? shippingAddress.trim()
            : undefined,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        booking?: RegisteredBookingSummary;
      };

      if (!res.ok || !data.ok || !data.booking) {
        if (res.status === 409) {
          setBookedSlots((prev) => [
            ...prev,
            `${selectedDateIso}|${selectedTime}`,
          ]);
        }
        setStep("form");
        setError(
          data.error ||
            "No pudimos apartar ese horario ahora mismo. Prueba con otro hueco."
        );
        return;
      }

      setBookingSummary(data.booking);
      if (activePlan.requiresSchedule) {
        setBookedSlots((prev) => [
          ...prev,
          `${selectedDateIso}|${selectedTime}`,
        ]);
      }
      setStep("review");
    } catch {
      // Respaldo resiliente local si falla temporalmente el servidor
      const fallbackCode = generateBookingCode();
      const slotHuman = activePlan.requiresSchedule
        ? formatBookingSlotHuman(selectedDateIso, selectedTime)
        : undefined;
      const gcalUrl =
        activePlan.requiresSchedule && selectedDateIso && selectedTime
          ? buildGoogleCalendarTemplateUrl({
              bookingCode: fallbackCode,
              planName: activePlan.name,
              dateIso: selectedDateIso,
              time: selectedTime,
              modality,
              clientEmail: cleanEmail,
              topic: topic.trim() || undefined,
            })
          : undefined;

      void submitLeadRecord({
        email: cleanEmail,
        name: name.trim(),
        source: `checkout-${activePlan.id}`,
        planId: activePlan.id,
        modality: activePlan.requiresSchedule ? modality : undefined,
        schedule: activePlan.requiresSchedule
          ? `${selectedDateIso} ${selectedTime}`
          : undefined,
        topic: topic.trim() || undefined,
        shippingAddress: activePlan.requiresShipping
          ? shippingAddress.trim()
          : undefined,
      });

      setBookingSummary({
        bookingCode: fallbackCode,
        dateIso: activePlan.requiresSchedule ? selectedDateIso : undefined,
        time: activePlan.requiresSchedule ? selectedTime : undefined,
        slotHumanLabel: slotHuman,
        googleCalendarUrl: gcalUrl,
      });
      setStep("review");
    }
  };

  const handleConfirmPaymentAndCelebrate = async () => {
    if (activePlan.kind === "digital_pass") {
      activateDigitalPass({ email: email.trim(), name: name.trim() });
      setPassActivatedNow(true);
    }
    if (bookingSummary?.bookingCode) {
      void fetch("/api/bookings/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingCode: bookingSummary.bookingCode }),
      }).catch(() => {});
    }
    setPaymentConfirmed(true);
    fireGoldConfetti();
  };

  const handleDownloadIcs = () => {
    if (!bookingSummary?.dateIso || !bookingSummary?.time) return;
    const ics = buildSessionIcsContent({
      bookingCode: bookingSummary.bookingCode,
      planName: activePlan.name,
      dateIso: bookingSummary.dateIso,
      time: bookingSummary.time,
      modality,
      clientEmail: email.trim(),
      topic: topic.trim() || undefined,
    });
    triggerTextFileDownload(
      `sesion-elena-${bookingSummary.bookingCode.toLowerCase()}.ics`,
      ics
    );
  };

  const handleDownloadReceipt = () => {
    if (!bookingSummary) return;
    const lines = [
      `ARCANA · RESUMEN DE RESERVA (${bookingSummary.bookingCode})`,
      "================================================================",
      `Servicio / Producto: ${activePlan.name}`,
      `Importe: ${formatEuroPrice(activePlan.price)} (pago único SumUp)`,
      `Nombre: ${name.trim() || "Consultante"}`,
      `Correo vinculado: ${email.trim()}`,
      activePlan.requiresSchedule
        ? `Modalidad: ${modality}`
        : null,
      bookingSummary.slotHumanLabel
        ? `Fecha y hora elegidas: ${bookingSummary.slotHumanLabel}`
        : null,
      activePlan.requiresShipping
        ? `Dirección de envío: ${shippingAddress.trim()}\nEnvío estimado: preparación 24-48 h · entrega España 3-5 días laborables (7-12 días internacionales).`
        : null,
      topic.trim() ? `Tema / cartas compartidas: ${topic.trim()}` : null,
      `Estado: ${
        paymentConfirmed ? "Confirmada por quien consulta" : "Pendiente de abono en SumUp"
      }`,
      "",
      "Contacto y cambios sin coste (hasta 12 h antes): hola@arcana-tarot.es",
    ]
      .filter((l): l is string => l !== null)
      .join("\n");

    triggerTextFileDownload(
      `resumen-arcana-${bookingSummary.bookingCode.toLowerCase()}.txt`,
      lines
    );
  };

  const hasSpreadPrefill = Boolean(initialTopic.trim());
  const canToggleElenaTier =
    hasSpreadPrefill &&
    (activePlan.kind === "async_reading" || activePlan.kind === "live_session");

  const kickerLabel =
    activePlan.kind === "digital_pass"
      ? "Acceso Digital Ilimitado · 30 días"
      : activePlan.kind === "physical_deck"
      ? "Edición de Autor · 78 cartas completas"
      : "Lectura con Elena Morales";

  return createPortal(
    <div
      className="fixed inset-0 z-[98] flex items-end justify-center p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Reservar ${activePlan.name}`}
    >
      <button
        type="button"
        className="backdrop-in absolute inset-0 bg-night-950/90 backdrop-blur-sm"
        onClick={onClose}
        aria-label="Cerrar"
      />

      <div className="modal-in relative max-h-[92dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-2xl border border-gold-600/50 bg-night-900 shadow-[0_40px_90px_rgba(0,0,0,0.8)] sm:rounded-2xl">
        <div className="h-1 w-full bg-gradient-to-r from-gold-700 via-gold-300 to-gold-700" />
        <button
          type="button"
          autoFocus
          onClick={onClose}
          className="absolute right-3 top-3.5 z-10 flex h-11 w-11 items-center justify-center rounded-xl border border-gold-600/50 bg-night-950/85 text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
          aria-label="Cerrar ventana de pago"
        >
          ✕
        </button>

        {step !== "review" ? (
          <form onSubmit={submit} className="p-6 sm:p-7" noValidate>
            <p className="font-display text-xs font-semibold uppercase tracking-[0.2em] text-gold-400">
              Paso 1 de 2 · {kickerLabel}
            </p>
            <h3 className="mt-1.5 pr-10 font-display text-2xl font-bold text-ivory">
              {activePlan.name}
            </h3>

            {hasSpreadPrefill && (
              <p className="mt-2 rounded-lg border border-gold-600/35 bg-gold-500/10 px-3 py-2 text-xs italic text-gold-200">
                ✦ Hemos cargado tus cartas y pregunta de la mesa para que Elena
                las reciba al instante.
              </p>
            )}

            {canToggleElenaTier && (
              <div
                className="mt-3.5 grid grid-cols-2 gap-1.5 rounded-xl border border-gold-700/45 bg-night-950/85 p-1"
                role="group"
                aria-label="Elegir formato con Elena Morales"
              >
                <button
                  type="button"
                  aria-pressed={activePlan.id === ASYNC_READING_PLAN.id}
                  onClick={() => setActivePlan(ASYNC_READING_PLAN)}
                  className={`min-h-[44px] rounded-lg px-2 py-2 text-center font-display text-xs font-semibold tracking-wide tabular-nums transition-colors ${
                    activePlan.id === ASYNC_READING_PLAN.id
                      ? "bg-gold-500 text-night-950"
                      : "text-plum-300 hover:text-gold-300"
                  }`}
                >
                  Audio grabado · 19 €
                </button>
                <button
                  type="button"
                  aria-pressed={activePlan.id === LIVE_SESSION_PLAN.id}
                  onClick={() => setActivePlan(LIVE_SESSION_PLAN)}
                  className={`min-h-[44px] rounded-lg px-2 py-2 text-center font-display text-xs font-semibold tracking-wide tabular-nums transition-colors ${
                    activePlan.id === LIVE_SESSION_PLAN.id
                      ? "bg-gold-500 text-night-950"
                      : "text-plum-300 hover:text-gold-300"
                  }`}
                >
                  Sesión 1 a 1 · 45 €
                </button>
              </div>
            )}

            <dl className="mt-4 space-y-2 rounded-xl border border-gold-700/40 bg-night-950/70 p-4 text-base tabular-nums">
              <div className="flex justify-between gap-4">
                <dt className="italic text-plum-300">Formato</dt>
                <dd className="text-right text-ivory">{activePlan.duration}</dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-gold-700/30 pt-2">
                <dt className="font-display text-xs font-bold uppercase tracking-[0.16em] text-gold-300">
                  Importe único
                </dt>
                <dd className="font-display text-xl font-bold text-gold-300">
                  {formatEuroPrice(activePlan.price)}
                </dd>
              </div>
            </dl>

            {activePlan.requiresSchedule && (
              <div className="mt-4 space-y-3 rounded-xl border border-gold-700/35 bg-night-950/55 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display text-xs font-bold uppercase tracking-[0.14em] text-gold-400">
                    Elige día y hora reales (Madrid) *
                  </span>
                  {loadingSlots && (
                    <span className="text-xs italic text-plum-300">
                      Comprobando agenda…
                    </span>
                  )}
                </div>

                {/* Selector horizontal de días disponibles */}
                <div
                  className="no-scrollbar flex gap-2 overflow-x-auto pb-1"
                  role="group"
                  aria-label="Día de la cita"
                >
                  {availableDays.map((day) => {
                    const hasOpen = day.slots.some((s) => !s.booked);
                    const isSelected = day.dateIso === activeDayOption?.dateIso;
                    return (
                      <button
                        key={day.dateIso}
                        type="button"
                        disabled={!hasOpen}
                        aria-pressed={isSelected}
                        onClick={() => {
                          setSelectedDateIso(day.dateIso);
                          const firstOpen = day.slots.find((s) => !s.booked);
                          if (firstOpen) setSelectedTime(firstOpen.time);
                          if (error) setError("");
                        }}
                        className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-lg border px-3 py-1.5 font-display text-xs font-semibold capitalize transition-colors ${
                          !hasOpen
                            ? "cursor-not-allowed border-gold-700/20 text-plum-400/50 line-through"
                            : isSelected
                            ? "border-gold-400 bg-gold-500 font-bold text-night-950"
                            : "border-gold-700/45 bg-night-900/80 text-parch hover:border-gold-400 hover:text-gold-300"
                        }`}
                      >
                        {day.shortLabel}
                      </button>
                    );
                  })}
                </div>

                {/* Selector de hora exacta */}
                {activeDayOption && (
                  <div
                    className="grid grid-cols-2 gap-2 sm:grid-cols-4"
                    role="group"
                    aria-label="Hora de la cita"
                  >
                    {activeDayOption.slots.map((slot) => {
                      const isPicked = selectedTime === slot.time && !slot.booked;
                      return (
                        <button
                          key={slot.slotKey}
                          type="button"
                          disabled={slot.booked}
                          aria-pressed={isPicked}
                          onClick={() => {
                            setSelectedTime(slot.time);
                            if (error) setError("");
                          }}
                          className={`min-h-[44px] rounded-lg border px-2 py-1.5 font-display text-xs font-semibold tabular-nums transition-colors ${
                            slot.booked
                              ? "cursor-not-allowed border-gold-700/20 bg-night-900/40 text-plum-400/55 line-through"
                              : isPicked
                              ? "border-gold-400 bg-gold-500 font-bold text-night-950"
                              : "border-gold-700/45 bg-night-900/80 text-ivory hover:border-gold-400 hover:text-gold-300"
                          }`}
                        >
                          {slot.booked ? `${slot.time} · Ocupado` : slot.label}
                        </button>
                      );
                    })}
                  </div>
                )}

                <label className="block">
                  <span className="font-display text-xs font-bold uppercase tracking-[0.14em] text-plum-300">
                    Modalidad en directo
                  </span>
                  <select
                    value={modality}
                    onChange={(e) => setModality(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-gold-700/50 bg-night-950/90 px-3 py-2 text-base text-ivory focus:border-gold-400 focus:outline-none"
                  >
                    {LIVE_MODALITIES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            <div className="mt-3.5 grid gap-3.5 sm:grid-cols-2">
              <label className="block">
                <span className="font-display text-xs font-bold uppercase tracking-[0.14em] text-plum-300">
                  Tu nombre
                </span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="¿Cómo te llamamos?"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-gold-700/50 bg-night-950/90 px-3.5 py-2 text-base text-ivory placeholder:italic placeholder:text-plum-400 focus:border-gold-400 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="font-display text-xs font-bold uppercase tracking-[0.14em] text-plum-300">
                  Correo electrónico *
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError("");
                  }}
                  placeholder="tu@correo.com"
                  aria-required="true"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-gold-700/50 bg-night-950/90 px-3.5 py-2 text-base text-ivory placeholder:italic placeholder:text-plum-400 focus:border-gold-400 focus:outline-none"
                />
              </label>
            </div>

            {activePlan.requiresShipping && (
              <label className="mt-3.5 block">
                <span className="font-display text-xs font-bold uppercase tracking-[0.14em] text-plum-300">
                  Dirección postal completa (envío certificado) *
                </span>
                <input
                  value={shippingAddress}
                  onChange={(e) => {
                    setShippingAddress(e.target.value);
                    if (error) setError("");
                  }}
                  aria-required="true"
                  placeholder="Calle, número, piso, código postal y ciudad"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-gold-700/50 bg-night-950/90 px-3.5 py-2 text-base text-ivory placeholder:italic placeholder:text-plum-400 focus:border-gold-400 focus:outline-none"
                />
              </label>
            )}

            {activePlan.kind !== "digital_pass" && (
              <label className="mt-3.5 block">
                <span className="font-display text-xs font-bold uppercase tracking-[0.14em] text-plum-300">
                  {activePlan.kind === "async_reading"
                    ? "Tu pregunta, cartas y contexto para Elena *"
                    : "Tema, cartas o intención que te gustaría tratar (opcional)"}
                </span>
                <textarea
                  rows={hasSpreadPrefill ? 3 : 2}
                  value={topic}
                  onChange={(e) => {
                    setTopic(e.target.value);
                    if (error) setError("");
                  }}
                  aria-required={activePlan.kind === "async_reading"}
                  placeholder="Ej. Decisión laboral, vínculo afectivo, cambio vital…"
                  className="mt-1.5 w-full rounded-xl border border-gold-700/50 bg-night-950/90 px-3.5 py-2 text-base text-ivory placeholder:italic placeholder:text-plum-400 focus:border-gold-400 focus:outline-none"
                />
              </label>
            )}

            {error && (
              <p className="mt-2.5 text-sm italic text-rose-400" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={step === "processing"}
              className="mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gold-500 px-4 py-3 text-center font-display text-xs font-bold uppercase leading-snug tracking-[0.16em] text-night-950 transition-colors hover:bg-gold-400 disabled:cursor-wait disabled:opacity-80 sm:whitespace-nowrap"
            >
              {step === "processing"
                ? "Apartando hueco y generando código…"
                : `Continuar al pago (${formatEuroPrice(activePlan.price)})`}
            </button>

            <p className="mt-3 text-center text-xs italic text-plum-300">
              Pago único cifrado en SumUp · Sin suscripciones · Dudas o cambios:{" "}
              <a
                href="mailto:hola@arcana-tarot.es"
                className="text-gold-300 underline underline-offset-2"
              >
                hola@arcana-tarot.es
              </a>
            </p>
          </form>
        ) : (
          <div className="p-6 text-center sm:p-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-gold-500/45 bg-gold-500/10 px-3.5 py-1 font-display text-xs font-bold uppercase tracking-[0.16em] text-gold-300">
              {paymentConfirmed ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reserva confirmada · {bookingSummary?.bookingCode}</span>
                </>
              ) : (
                <span>
                  Paso 2 de 2 · Código {bookingSummary?.bookingCode ?? "ARC-OK"}
                </span>
              )}
            </div>

            <h3 className="mt-3 font-display text-2xl font-bold text-ivory sm:text-3xl">
              {paymentConfirmed
                ? `¡Todo listo${name ? `, ${name.trim().split(" ")[0]}` : ""}!`
                : `Tu solicitud está apartada`}
            </h3>

            <p className="mt-2.5 text-base italic leading-relaxed text-parch">
              {paymentConfirmed ? (
                <>
                  Hemos registrado tu confirmación para{" "}
                  <strong className="not-italic text-gold-300">
                    {activePlan.name}
                  </strong>{" "}
                  vinculada a{" "}
                  <span className="text-gold-300">{email.trim()}</span>.
                  {bookingSummary?.slotHumanLabel && (
                    <>
                      {" "}
                      Tu cita queda guardada para el{" "}
                      <strong className="not-italic text-ivory">
                        {bookingSummary.slotHumanLabel}
                      </strong>
                      .
                    </>
                  )}
                </>
              ) : (
                <>
                  Falta un último paso: abre la pasarela segura{" "}
                  <strong className="not-italic text-gold-300">SumUp</strong>{" "}
                  para completar el abono único de{" "}
                  <strong className="not-italic text-gold-300">
                    {formatEuroPrice(activePlan.price)}
                  </strong>
                  {bookingSummary?.slotHumanLabel
                    ? ` y confirmar tu cita del ${bookingSummary.slotHumanLabel}`
                    : ""}
                  .
                </>
              )}
            </p>

            {/* Botón principal hacia pasarela SumUp */}
            {!paymentConfirmed && (
              <a
                href={buildSumupUrl({
                  plan: activePlan,
                  modality,
                  slotLabel: bookingSummary?.slotHumanLabel,
                  bookingCode: bookingSummary?.bookingCode,
                })}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setSumupVisited(true)}
                className="mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gold-500 px-4 py-3 text-center font-display text-xs font-bold uppercase leading-snug tracking-[0.16em] text-night-950 transition-colors hover:bg-gold-400 sm:whitespace-nowrap"
              >
                <span>
                  1. Pagar {formatEuroPrice(activePlan.price)} en SumUp
                </span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}

            {/* Confirmación explícita tras pagar en SumUp (activa Pase o confirma código) */}
            <div className="mt-4 rounded-xl border border-gold-700/40 bg-night-950/75 p-4 text-left">
              {paymentConfirmed &&
              (activePlan.kind !== "digital_pass" ||
                passActivatedNow ||
                hasActivePass) ? (
                <div className="space-y-1 text-center text-sm text-gold-300">
                  <p className="font-semibold">
                    ✓{" "}
                    {activePlan.kind === "digital_pass"
                      ? `Pase Digital «Círculo Lunar» activado por 30 días para ${email.trim()}.`
                      : `Referencia ${bookingSummary?.bookingCode} confirmada para ${email.trim()}.`}
                  </p>
                  {activePlan.requiresShipping && (
                    <p className="text-xs italic text-parch">
                      Preparación en 24–48 h; entrega certificada en 3–5 días
                      laborables en España (7–12 días internacionales).
                    </p>
                  )}
                </div>
              ) : (
                <>
                  <p className="text-sm italic text-parch">
                    {sumupVisited
                      ? "¿Ya completaste el pago en la pestaña de SumUp? Confírmalo aquí debajo:"
                      : "Una vez completes el abono en SumUp, vuelve a esta ventana y pulsa este botón:"}
                  </p>
                  <button
                    type="button"
                    onClick={handleConfirmPaymentAndCelebrate}
                    className="mt-3 min-h-[46px] w-full rounded-xl border border-gold-400/70 bg-gold-500/15 px-4 py-2.5 text-center font-display text-[11px] font-bold uppercase leading-snug tracking-[0.1em] text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950 sm:text-xs"
                  >
                    {activePlan.kind === "digital_pass"
                      ? "2. Ya he abonado en SumUp · Activar mis 30 días"
                      : "2. Ya he abonado en SumUp · Confirmar reserva"}
                  </button>
                </>
              )}
            </div>

            {/* Bloque de Google Calendar + .ics cuando hay fecha y hora elegidas */}
            {bookingSummary?.googleCalendarUrl && (
              <div className="mt-4 rounded-xl border border-gold-600/35 bg-night-950/65 p-4 text-left">
                <p className="font-display text-xs font-bold uppercase tracking-[0.14em] text-gold-400">
                  Guarda tu cita en tu calendario
                </p>
                <p className="mt-1 text-sm italic text-parch">
                  {bookingSummary.slotHumanLabel} · {modality}
                </p>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <a
                    href={bookingSummary.googleCalendarUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-gold-500/60 bg-gold-500/15 px-3.5 py-2 font-display text-xs font-bold tracking-wider text-gold-200 transition-colors hover:bg-gold-500 hover:text-night-950"
                  >
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Añadir a mi Google Calendar</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleDownloadIcs}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-gold-700/55 px-3.5 py-2 font-display text-xs font-semibold tracking-wider text-parch transition-colors hover:border-gold-400 hover:text-gold-300"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Cita (.ics)</span>
                  </button>
                </div>
              </div>
            )}

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={handleDownloadReceipt}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-gold-700/50 px-4 py-2 font-display text-xs font-semibold tracking-wider text-parch transition-colors hover:border-gold-400 hover:text-gold-300"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Guardar resumen (.txt)</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] flex-1 rounded-xl border border-gold-500/60 px-4 py-2 text-center font-display text-xs font-semibold uppercase tracking-[0.14em] text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
              >
                Volver a Arcana
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
