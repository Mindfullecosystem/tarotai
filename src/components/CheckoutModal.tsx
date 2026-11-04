import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import confetti from "canvas-confetti";
import {
  formatEuroPrice,
  isValidEmail,
  type CatalogPlan,
} from "../lib/accessQuota";
import { useAccess } from "../context/AccessContext";

const SUMUP_LINK_ID = "QVDJ846Y";

function buildSumupUrl(params: {
  plan: CatalogPlan;
  modality?: string;
  schedule?: string;
}): string {
  const details = [
    params.plan.requiresSchedule ? params.modality : "",
    params.plan.requiresSchedule ? params.schedule : "",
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

type Step = "form" | "processing" | "done";

const LIVE_MODALITIES = [
  "Videollamada privada",
  "Solo voz en directo",
] as const;

const SCHEDULES = [
  "Mañanas (10:00 – 14:00)",
  "Tardes (16:00 – 20:00)",
  "Fines de semana",
] as const;

export default function CheckoutModal({
  plan,
  onClose,
}: {
  plan: CatalogPlan;
  onClose: () => void;
}) {
  const {
    quotaState,
    hasActivePass,
    activateDigitalPass,
    submitLeadRecord,
    unlockWithEmail,
  } = useAccess();

  const [step, setStep] = useState<Step>("form");
  const [email, setEmail] = useState(quotaState.memberEmail);
  const [name, setName] = useState(quotaState.memberName);
  const [modality, setModality] = useState<string>(LIVE_MODALITIES[0]);
  const [schedule, setSchedule] = useState<string>(SCHEDULES[1]);
  const [topic, setTopic] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [error, setError] = useState("");
  const [passActivatedNow, setPassActivatedNow] = useState(false);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      timers.current.forEach(clearTimeout);
    };
  }, [onClose]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!isValidEmail(cleanEmail)) {
      setError("Escribe un correo electrónico válido para continuar.");
      return;
    }

    if (plan.kind === "async_reading" && !topic.trim()) {
      setError(
        "Cuéntale brevemente tu pregunta o situación a Elena para grabar tu lectura personalizada."
      );
      return;
    }

    if (plan.requiresShipping && shippingAddress.trim().length < 8) {
      setError(
        "Indica tu dirección completa, ciudad y código postal para el envío certificado del mazo."
      );
      return;
    }

    setError("");
    setStep("processing");

    void unlockWithEmail(cleanEmail, name, `checkout-${plan.id}`);
    void submitLeadRecord({
      email: cleanEmail,
      name: name.trim(),
      source: `checkout-${plan.id}`,
      planId: plan.id,
      modality: plan.requiresSchedule ? modality : undefined,
      schedule: plan.requiresSchedule ? schedule : undefined,
      topic: topic.trim() || undefined,
      shippingAddress: plan.requiresShipping
        ? shippingAddress.trim()
        : undefined,
    });

    timers.current.push(
      window.setTimeout(() => {
        setStep("done");
        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          const gold = ["#d9b36c", "#f0d49a", "#b8934f", "#efe6d4"];
          confetti({
            particleCount: 85,
            spread: 68,
            origin: { y: 0.6 },
            colors: gold,
          });
        }
      }, 520)
    );
  };

  const handleConfirmPassPaid = () => {
    activateDigitalPass({ email: email.trim(), name: name.trim() });
    setPassActivatedNow(true);
  };

  const kickerLabel =
    plan.kind === "digital_pass"
      ? "Acceso Digital Ilimitado · 30 días"
      : plan.kind === "physical_deck"
      ? "Edición de Autor · Aguas y Raíces"
      : "Lectura con Elena Morales";

  return createPortal(
    <div
      className="fixed inset-0 z-[98] flex items-end justify-center p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Reservar ${plan.name}`}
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

        {step !== "done" ? (
          <form onSubmit={submit} className="p-6 sm:p-7" noValidate>
            <p className="font-display text-xs font-semibold uppercase tracking-[0.2em] text-gold-400">
              {kickerLabel}
            </p>
            <h3 className="mt-1.5 pr-10 font-display text-2xl font-bold text-ivory">
              {plan.name}
            </h3>

            <dl className="mt-4 space-y-2 rounded-xl border border-gold-700/40 bg-night-950/70 p-4 text-base tabular-nums">
              <div className="flex justify-between gap-4">
                <dt className="italic text-plum-300">Formato</dt>
                <dd className="text-right text-ivory">{plan.duration}</dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-gold-700/30 pt-2">
                <dt className="font-display text-xs font-bold uppercase tracking-[0.16em] text-gold-300">
                  Importe único
                </dt>
                <dd className="font-display text-xl font-bold text-gold-300">
                  {formatEuroPrice(plan.price)}
                </dd>
              </div>
            </dl>

            {plan.requiresSchedule && (
              <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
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

                <label className="block">
                  <span className="font-display text-xs font-bold uppercase tracking-[0.14em] text-plum-300">
                    Franja horaria
                  </span>
                  <select
                    value={schedule}
                    onChange={(e) => setSchedule(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-gold-700/50 bg-night-950/90 px-3 py-2 text-base text-ivory focus:border-gold-400 focus:outline-none"
                  >
                    {SCHEDULES.map((s) => (
                      <option key={s} value={s}>
                        {s}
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

            {plan.requiresShipping && (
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

            {plan.kind !== "digital_pass" && (
              <label className="mt-3.5 block">
                <span className="font-display text-xs font-bold uppercase tracking-[0.14em] text-plum-300">
                  {plan.kind === "async_reading"
                    ? "Tu pregunta y contexto para Elena *"
                    : "Tema o intención que te gustaría tratar (opcional)"}
                </span>
                <input
                  value={topic}
                  onChange={(e) => {
                    setTopic(e.target.value);
                    if (error) setError("");
                  }}
                  aria-required={plan.kind === "async_reading"}
                  placeholder="Ej. Decisión laboral, vínculo afectivo, cambio vital…"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-gold-700/50 bg-night-950/90 px-3.5 py-2 text-base text-ivory placeholder:italic placeholder:text-plum-400 focus:border-gold-400 focus:outline-none"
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
              className="mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gold-500 px-4 py-3 font-display text-xs font-bold uppercase tracking-[0.16em] text-night-950 transition-colors hover:bg-gold-400 disabled:cursor-wait disabled:opacity-80"
            >
              {step === "processing"
                ? "Preparando tu enlace seguro…"
                : `Continuar al pago (${formatEuroPrice(plan.price)})`}
            </button>

            <p className="mt-3 text-center text-sm italic text-plum-300">
              Pago único cifrado con SumUp · Sin renovaciones automáticas.
            </p>
          </form>
        ) : (
          <div className="p-6 text-center sm:p-8">
            <h3 className="font-display text-2xl font-bold text-ivory sm:text-3xl">
              ¡Todo listo{name ? `, ${name.trim().split(" ")[0]}` : ""}!
            </h3>

            <p className="mt-3 text-lg italic leading-relaxed text-parch">
              Hemos registrado tu solicitud de{" "}
              <strong className="not-italic text-gold-300">{plan.name}</strong>{" "}
              vinculada a <span className="text-gold-300">{email.trim()}</span>.
              {plan.kind === "async_reading" &&
                " Recibirás el audio privado de Elena y tu PDF en menos de 24 horas tras completar el pago."}
              {plan.requiresSchedule &&
                ` Te enviaremos los huecos disponibles en ${schedule.toLowerCase()}.`}
              {plan.requiresShipping &&
                " Te enviaremos el código de seguimiento certificado en cuanto salga del taller."}
            </p>

            {topic.trim() && (
              <p className="mt-3 text-sm italic text-plum-300">
                Pregunta anotada: «{topic.trim()}»
              </p>
            )}

            <a
              href={buildSumupUrl({ plan, modality, schedule })}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 flex min-h-[48px] w-full items-center justify-center whitespace-nowrap rounded-xl bg-gold-500 px-4 py-3 font-display text-xs font-bold uppercase tracking-[0.16em] text-night-950 transition-colors hover:bg-gold-400"
            >
              Completar pago de {formatEuroPrice(plan.price)} en SumUp ↗
            </a>

            {plan.kind === "digital_pass" && (
              <div className="mt-4 rounded-xl border border-gold-700/40 bg-night-950/75 p-4 text-left">
                {passActivatedNow || hasActivePass ? (
                  <p className="text-center text-base text-gold-300">
                    ✓ Pase Digital «Círculo Lunar» activado por 30 días. Ya
                    tienes tiradas profundas y voz en vivo sin límite.
                  </p>
                ) : (
                  <>
                    <p className="text-sm italic text-parch">
                      En cuanto completes el abono en la pestaña de SumUp, pulsa
                      aquí para activar tu acceso ilimitado en este dispositivo:
                    </p>
                    <button
                      type="button"
                      onClick={handleConfirmPassPaid}
                      className="mt-3 min-h-[44px] w-full whitespace-nowrap rounded-xl border border-gold-400/70 bg-gold-500/15 px-4 py-2.5 font-display text-xs font-bold uppercase tracking-[0.14em] text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
                    >
                      Ya he abonado en SumUp · Activar mis 30 días
                    </button>
                  </>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="mt-3 min-h-[44px] w-full whitespace-nowrap rounded-xl border border-gold-500/60 px-4 py-2.5 font-display text-xs font-semibold uppercase tracking-[0.16em] text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
            >
              Volver a Arcana
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
