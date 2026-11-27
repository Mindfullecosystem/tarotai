import { useMemo, useState } from "react";
import { ChevronDown, Mail } from "lucide-react";
import elenaPortraitImg from "../assets/images/elena_morales_portrait_1795374355904.jpg";
import deckBoxImg from "../assets/images/deck_box_showcase_1795374355615.jpg";
import deckHandImg from "../assets/images/deck_cards_hand_1795374355604.jpg";
import { useCustomDeck } from "../context/CustomDeckContext";
import { useAccess } from "../context/AccessContext";
import {
  ASYNC_READING_PLAN,
  DIGITAL_PASS_PLAN,
  LIVE_SESSION_PLAN,
  PHYSICAL_DECK_BUNDLE_PLAN,
  PHYSICAL_DECK_SOLO_PLAN,
  formatEuroPrice,
  type CatalogPlan,
} from "../lib/accessQuota";
import CardFace from "./CardFace";
import Reveal, { GoldRule } from "./Reveal";

const FAQS = [
  {
    q: "¿Qué incluye gratis Arcana y qué desbloquea el Pase «Círculo Lunar» de 9,90 €?",
    a: "La Carta del Día, el Horizonte Diario, el Códice de 78 cartas, el Santuario 3D y el Consejo rápido de 1 carta al día son siempre gratuitos. Además disfrutas de 1 tirada profunda de bienvenida, una 2.ª tirada profunda gratis al unirte con tu correo (más 1 de cortesía en cada Luna Nueva y Luna Llena, cada ~14 días) y 2 minutos de prueba de voz. El Pase Digital de 9,90 € (pago único de 30 días, sin suscripción automática) abre tiradas ilimitadas, Oráculo de voz con memoria de tu Grimorio y Lectura Evolutiva de fin de ciclo (30 días).",
  },
  {
    q: "¿Qué diferencia hay entre la Lectura Grabada (19 €) y la Sesión en Directo (45 €)?",
    a: "En la Lectura Personal Grabada (19,00 €) no necesitas cuadrar agenda: nos dejas tu pregunta y en menos de 24 horas recibes un audio íntimo grabado por Elena Morales (15 min), la fotografía real de tus cartas y un resumen en PDF. En la Sesión Privada 1 a 1 (45,00 €) compartes 45 minutos en vivo por videollamada o voz con Elena eligiendo día y hora exactos en la agenda.",
  },
  {
    q: "¿Cómo es el mazo físico completo y cuánto tarda exactamente el envío?",
    a: "Incluye las 78 cartas completas de «Agua, Fuego, Tierra y Viento» (22 Arcanos Mayores y los 4 palos completos de 14 cartas), impresas en papel algodón de núcleo negro de 350 g con tacto sedoso mate, cantos dorados bruñidos, estuche rígido de dos piezas y libreto. Preparamos cada pedido en 24–48 h laborables; la entrega certificada con seguimiento llega en 3–5 días laborables en España peninsular y en 7–12 días laborables en envíos internacionales. Si algún ejemplar llegara dañado en el transporte, lo reponemos sin coste escribiendo a hola@arcana-tarot.es.",
  },
  {
    q: "¿Puedo cambiar la fecha de mi sesión o cancelar si surge un imprevisto?",
    a: "Sí. Puedes reprogramar tu sesión sin ningún coste avisando al menos con 12 horas de antelación a hola@arcana-tarot.es. Nunca dictamos sentencias fatalistas: trabajamos desde un tarot evolutivo y simbólico pensado para darte claridad práctica.",
  },
];

const CLIENT_TESTIMONIALS = [
  {
    quote:
      "Me ayudó a ordenar un cambio laboral que llevaba meses posponiendo. La Cruz Celta de 45 minutos fue concreta, serena y sin exageraciones.",
    author: "Lucía M.",
    city: "Madrid",
    service: "Sesión Privada 1 a 1",
  },
  {
    quote:
      "El papel de 350 g y los cantos dorados tienen una caída impecable al barajar. Llegó a Valencia en tres días perfectamente embalado.",
    author: "Javier R.",
    city: "Valencia",
    service: "Mazo Físico Completo",
  },
  {
    quote:
      "Encargué la lectura grabada antes de una mudanza y guardar el audio y mi Diario Lunar me dio calma real durante semanas.",
    author: "Clara G.",
    city: "Sevilla",
    service: "Lectura Grabada + Pase",
  },
] as const;

type ShowcaseView = "box" | "hand" | "cards";

export default function Pricing() {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [deckOption, setDeckOption] = useState<"solo" | "bundle">("solo");
  const [showcaseView, setShowcaseView] = useState<ShowcaseView>("box");
  const [recoverEmail, setRecoverEmail] = useState("");
  const [recoverStatus, setRecoverStatus] = useState<{
    message: string;
    active: boolean;
  } | null>(null);
  const [recovering, setRecovering] = useState(false);

  const { resolvedDeck } = useCustomDeck();
  const { openCheckout, hasActivePass, passExpiryLabel, restorePassByEmail } =
    useAccess();

  const handleRecoverSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecovering(true);
    const res = await restorePassByEmail(recoverEmail);
    setRecovering(false);
    setRecoverStatus({ message: res.message, active: res.active });
  };

  const deckPreviewCards = useMemo(
    () =>
      ["oros-Q", "copas-II", "major-VIII"].map(
        (id) => resolvedDeck.find((c) => c.id === id) ?? resolvedDeck[0]
      ),
    [resolvedDeck]
  );

  const activeDeckPlan: CatalogPlan =
    deckOption === "solo" ? PHYSICAL_DECK_SOLO_PLAN : PHYSICAL_DECK_BUNDLE_PLAN;

  const corePlans: CatalogPlan[] = [
    DIGITAL_PASS_PLAN,
    ASYNC_READING_PLAN,
    LIVE_SESSION_PLAN,
  ];

  return (
    <section
      id="reserva"
      className="relative scroll-mt-20 overflow-hidden py-16 sm:py-24 md:py-28"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(217,179,108,0.08),transparent_60%)]" />
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="max-w-2xl">
            <p className="font-display text-xs font-semibold uppercase tracking-[0.2em] text-gold-400">
              05. Planes, Lecturas y Edición Impresa
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold text-ivory [text-wrap:balance] sm:text-4xl md:text-5xl">
              Profundiza a tu ritmo o consulta en privado con Elena Morales
            </h2>
            <p className="mt-3 text-lg italic leading-relaxed text-parch sm:text-xl">
              Del diálogo libre con el Oráculo y tu Diario Lunar a las lecturas
              personales grabadas, sesiones individuales con horario reservado y
              la edición impresa completa de 78 cartas{" "}
              <strong className="not-italic text-gold-300">
                «Agua, Fuego, Tierra y Viento»
              </strong>
              .
            </p>
          </div>
        </Reveal>

        {/* Quién te acompaña + Vitrina táctil de 3 vistas de la Edición Física */}
        <div className="mt-10 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
          <div className="flex flex-col justify-between rounded-2xl border border-gold-700/40 bg-night-900/75 p-6 sm:p-7">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="w-28 shrink-0 self-center overflow-hidden rounded-2xl border border-gold-500/45 shadow-lg sm:w-32 sm:self-auto">
                <img
                  src={elenaPortraitImg}
                  alt="Elena Morales, tarotista evolutiva e ilustradora de Arcana"
                  className="aspect-square w-full object-cover object-top"
                  loading="lazy"
                />
              </div>
              <div className="min-w-0">
                <p className="text-sm italic text-gold-400">
                  Quién guía tus lecturas · 12 años de práctica
                </p>
                <h3 className="mt-1 font-display text-2xl font-bold text-ivory">
                  Elena Morales
                </h3>
                <p className="mt-2 text-base italic leading-relaxed text-parch">
                  Tarotista evolutiva e ilustradora conceptual del universo{" "}
                  <strong className="not-italic text-gold-300">
                    Agua, Fuego, Tierra y Viento
                  </strong>
                  . Ha acompañado más de 1.400 lecturas individuales en España y
                  Latinoamérica con un enfoque cálido, claro y libre de
                  determinismos.
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-gold-700/25 pt-4 text-sm italic text-plum-300 tabular-nums">
              <span className="text-gold-300">+1.400 sesiones realizadas</span>
              <span aria-hidden="true">·</span>
              <span>Audio en &lt; 24 h o agenda real 1 a 1</span>
              <span aria-hidden="true">·</span>
              <span>Reprogramación sin coste (12 h)</span>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-gold-700/40 bg-night-900/75 p-6 sm:p-7">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="flex w-full shrink-0 flex-col items-center gap-2 sm:w-44">
                <div className="relative flex h-32 w-full items-center justify-center overflow-hidden rounded-xl border border-gold-600/40 bg-night-950/70">
                  {showcaseView === "box" && (
                    <img
                      src={deckBoxImg}
                      alt="Estuche rígido grabado en oro y abanico de cartas con cantos dorados"
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  )}
                  {showcaseView === "hand" && (
                    <img
                      src={deckHandImg}
                      alt="Cartas en papel algodón de 350 g sostenidas en mano sobre libreto impreso"
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  )}
                  {showcaseView === "cards" && (
                    <div className="relative flex h-full w-full items-center justify-center">
                      {deckPreviewCards.map((c, idx) => (
                        <div
                          key={c.id}
                          className={`absolute w-16 ${
                            idx === 0
                              ? "-translate-x-5 rotate-[-10deg]"
                              : idx === 1
                              ? "z-10 -translate-y-0.5"
                              : "translate-x-5 rotate-[10deg]"
                          }`}
                        >
                          <CardFace
                            card={c}
                            className="arcana-card-shadow aspect-[2/3] w-full rounded-md"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Selector de 3 vistas del producto físico */}
                <div
                  className="grid w-full grid-cols-3 gap-1 rounded-lg border border-gold-700/40 bg-night-950/80 p-1"
                  role="group"
                  aria-label="Vistas de la edición física"
                >
                  {(
                    [
                      ["box", "Estuche"],
                      ["hand", "Papel 350 g"],
                      ["cards", "Láminas"],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={showcaseView === key}
                      onClick={() => setShowcaseView(key)}
                      className={`min-h-[32px] rounded px-1.5 py-1 font-display text-[10px] font-semibold tracking-wider transition-colors ${
                        showcaseView === key
                          ? "bg-gold-500 text-night-950"
                          : "text-plum-300 hover:text-gold-300"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="min-w-0">
                <p className="text-sm italic text-gold-400">
                  Edición de coleccionista · 78 cartas completas
                </p>
                <h3 className="mt-1 font-display text-2xl font-bold text-ivory">
                  Mazo «Agua, Fuego, Tierra y Viento»
                </h3>
                <p className="mt-2 text-base italic leading-relaxed text-parch">
                  Baraja completa de 78 arcanos en papel algodón de 350 g con
                  cantos dorados mates, estuche rígido grabado y libreto.
                  Disponible suelto (39,00 €) o con sesión de 45 min (69,00 €).
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-gold-700/25 pt-4 text-sm italic text-plum-300 tabular-nums">
              <span className="text-gold-300">Despacho en 24–48 h</span>
              <span aria-hidden="true">·</span>
              <span>España 3–5 días laborables</span>
              <span aria-hidden="true">·</span>
              <span>Seguimiento certificado</span>
            </div>
          </div>
        </div>

        {/* Tres testimonios concretos y creíbles */}
        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          {CLIENT_TESTIMONIALS.map((item) => (
            <figure
              key={item.author}
              className="flex flex-col justify-between rounded-2xl border border-gold-700/30 bg-night-900/55 p-5"
            >
              <blockquote className="text-base italic leading-relaxed text-parch">
                «{item.quote}»
              </blockquote>
              <figcaption className="mt-4 flex items-center justify-between gap-2 border-t border-gold-700/20 pt-3 font-display text-xs">
                <span className="font-bold text-gold-300">
                  {item.author} · {item.city}
                </span>
                <span className="text-plum-300">{item.service}</span>
              </figcaption>
            </figure>
          ))}
        </div>

        {/* Cómo funciona paso a paso */}
        <div className="mt-8 grid grid-cols-1 gap-4 rounded-2xl border border-gold-700/30 bg-night-900/45 p-5 sm:grid-cols-3 sm:p-6">
          <div>
            <p className="font-display text-xs font-bold uppercase tracking-[0.16em] text-gold-400">
              01. Escoge tu formato
            </p>
            <p className="mt-1 text-base italic text-parch">
              Pase digital de 30 días, audio personal grabado en &lt; 24 h, cita
              con día y hora reales en directo o mazo físico.
            </p>
          </div>
          <div>
            <p className="font-display text-xs font-bold uppercase tracking-[0.16em] text-gold-400">
              02. Pago único en SumUp
            </p>
            <p className="mt-1 text-base italic text-parch">
              Tarjeta, Apple Pay o Google Pay. Sin suscripciones automáticas ni
              cargos ocultos.
            </p>
          </div>
          <div>
            <p className="font-display text-xs font-bold uppercase tracking-[0.16em] text-gold-400">
              03. Confirmación y calendario
            </p>
            <p className="mt-1 text-base italic text-parch">
              Recibes código de reserva ARC-XXXX y puedes añadir tu cita a
              Google Calendar o Apple Calendar en un clic.
            </p>
          </div>
        </div>

        {/* Escalera comercial de 4 planes en cuadrícula equilibrada 2x2 */}
        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:gap-7">
          {corePlans.map((plan) => {
            const featured = Boolean(plan.tag);
            const isPassCard = plan.kind === "digital_pass";
            return (
              <Reveal key={plan.id} delay={0}>
                <article
                  className={`group relative flex h-full flex-col rounded-2xl border p-6 transition-transform duration-200 hover:-translate-y-1 sm:p-7 ${
                    featured
                      ? "arcana-card-featured border-gold-400/80 bg-night-800"
                      : "border-gold-700/40 bg-night-900/80 hover:border-gold-500/60"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs italic text-gold-400">
                    <span>{plan.duration}</span>
                    {isPassCard && hasActivePass ? (
                      <span className="font-display font-bold not-italic uppercase tracking-wider text-gold-300">
                        ✓ Activo{passExpiryLabel ? ` hasta ${passExpiryLabel}` : ""}
                      </span>
                    ) : plan.tag ? (
                      <span className="font-display font-bold not-italic uppercase tracking-wider text-gold-300">
                        ★ {plan.tag}
                      </span>
                    ) : null}
                  </div>

                  <h3 className="mt-2 font-display text-2xl font-bold text-ivory">
                    {plan.name}
                  </h3>

                  <p className="mt-4 flex items-baseline gap-1.5">
                    <span
                      className={`font-display font-black tabular-nums ${
                        featured
                          ? "text-5xl text-gold-300"
                          : "text-4xl text-ivory"
                      }`}
                    >
                      {plan.price.toFixed(2).replace(".", ",")}
                    </span>
                    <span className="font-display text-lg text-plum-300">
                      €
                    </span>
                    <span className="ml-1 text-sm italic text-plum-300">
                      · pago único
                    </span>
                  </p>

                  <ul className="mt-5 flex-1 space-y-2.5 border-t border-gold-700/30 pt-5">
                    {plan.includes.map((inc) => (
                      <li
                        key={inc}
                        className="flex items-start gap-2.5 text-base italic leading-relaxed text-parch"
                      >
                        <span
                          className="shrink-0 not-italic text-gold-400"
                          aria-hidden="true"
                        >
                          ·
                        </span>
                        <span>{inc}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() => openCheckout(plan)}
                    className={`mt-6 min-h-[48px] w-full rounded-xl px-4 py-3 text-center font-display text-xs font-bold uppercase leading-snug tracking-[0.15em] transition-colors duration-200 active:scale-[0.98] sm:whitespace-nowrap ${
                      featured
                        ? "bg-gold-500 text-night-950 hover:bg-gold-400"
                        : "border border-gold-500/60 text-gold-300 hover:bg-gold-500 hover:text-night-950"
                    }`}
                  >
                    {isPassCard && hasActivePass
                      ? "Ampliar Pase 30 días más"
                      : plan.ctaLabel}
                  </button>
                </article>
              </Reveal>
            );
          })}

          {/* Escalón 4: Mazo Físico completo (39 € suelto / 69 € pack con sesión 45 min) */}
          <Reveal delay={0}>
            <article className="group relative flex h-full flex-col rounded-2xl border border-gold-700/40 bg-night-900/80 p-6 transition-transform duration-200 hover:-translate-y-1 hover:border-gold-500/60 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs italic text-gold-400">
                <span>{activeDeckPlan.duration}</span>
                {activeDeckPlan.tag && (
                  <span className="font-display font-bold not-italic uppercase tracking-wider text-gold-300">
                    ★ {activeDeckPlan.tag}
                  </span>
                )}
              </div>

              <h3 className="mt-2 font-display text-2xl font-bold text-ivory">
                Mazo «Agua, Fuego, Tierra y Viento»
              </h3>

              {/* Selector interactivo entre Solo Mazo (39 €) y Mazo + Sesión (69 €) */}
              <div
                className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl border border-gold-700/45 bg-night-950/85 p-1"
                role="group"
                aria-label="Modalidad del mazo físico"
              >
                <button
                  type="button"
                  aria-pressed={deckOption === "solo"}
                  onClick={() => setDeckOption("solo")}
                  className={`min-h-[44px] rounded-lg px-2 py-2 text-center font-display text-xs font-semibold leading-snug tracking-wide tabular-nums transition-colors sm:whitespace-nowrap sm:px-3 ${
                    deckOption === "solo"
                      ? "bg-gold-500 text-night-950"
                      : "text-plum-300 hover:text-gold-300"
                  }`}
                >
                  78 cartas · 39 €
                </button>
                <button
                  type="button"
                  aria-pressed={deckOption === "bundle"}
                  onClick={() => setDeckOption("bundle")}
                  className={`min-h-[44px] rounded-lg px-2 py-2 text-center font-display text-xs font-semibold leading-snug tracking-wide tabular-nums transition-colors sm:whitespace-nowrap sm:px-3 ${
                    deckOption === "bundle"
                      ? "bg-gold-500 text-night-950"
                      : "text-plum-300 hover:text-gold-300"
                  }`}
                >
                  Mazo + Sesión · 69 €
                </button>
              </div>

              <p className="mt-4 flex items-baseline gap-1.5">
                <span className="font-display text-4xl font-black text-ivory tabular-nums">
                  {activeDeckPlan.price.toFixed(2).replace(".", ",")}
                </span>
                <span className="font-display text-lg text-plum-300">€</span>
                <span className="ml-1 text-sm italic text-plum-300">
                  · envío certificado incluido
                </span>
              </p>

              <ul className="mt-5 flex-1 space-y-2.5 border-t border-gold-700/30 pt-5">
                {activeDeckPlan.includes.map((inc) => (
                  <li
                    key={inc}
                    className="flex items-start gap-2.5 text-base italic leading-relaxed text-parch"
                  >
                    <span
                      className="shrink-0 not-italic text-gold-400"
                      aria-hidden="true"
                    >
                      ·
                    </span>
                    <span>{inc}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() => openCheckout(activeDeckPlan)}
                className="mt-6 min-h-[48px] w-full rounded-xl border border-gold-500/60 px-4 py-3 text-center font-display text-xs font-bold uppercase leading-snug tracking-[0.15em] text-gold-300 transition-colors duration-200 hover:bg-gold-500 hover:text-night-950 active:scale-[0.98] sm:whitespace-nowrap"
              >
                {deckOption === "solo"
                  ? `Pedir mazo completo (${formatEuroPrice(activeDeckPlan.price)})`
                  : `Reservar pack completo (${formatEuroPrice(activeDeckPlan.price)})`}
              </button>
            </article>
          </Reveal>
        </div>

        {/* Preguntas frecuentes reales antes de comprar */}
        <div className="mx-auto mt-14 max-w-3xl">
          <h3 className="text-center font-display text-2xl font-bold text-ivory">
            Preguntas frecuentes sobre pases, sesiones y envíos
          </h3>
          <div className="mt-6 divide-y divide-gold-700/25 rounded-2xl border border-gold-700/35 bg-night-900/65">
            {FAQS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              const panelId = `pricing-faq-panel-${idx}`;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    className="flex min-h-[54px] w-full items-center justify-between gap-4 px-5 py-4 text-left font-display text-sm font-semibold text-ivory transition-colors hover:text-gold-300 sm:px-6 sm:text-base"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-gold-400 transition-transform duration-200 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div
                      id={panelId}
                      className="px-5 pb-5 text-base italic leading-relaxed text-parch sm:px-6"
                    >
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Recuperar Pase Digital activo por correo electrónico */}
        <div className="mx-auto mt-10 max-w-3xl rounded-2xl border border-gold-700/35 bg-night-900/75 p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-display text-xs font-bold uppercase tracking-[0.18em] text-gold-400">
                Acceso entre dispositivos
              </p>
              <h3 className="mt-1 font-display text-lg font-bold text-ivory">
                ¿Ya activaste tu Pase Digital? Recupéralo con tu correo
              </h3>
              <p className="mt-1 text-sm italic text-parch">
                Si abres Arcana desde otro navegador o dispositivo, introduce el
                correo que vinculaste a tu Pase «Círculo Lunar».
              </p>
            </div>
          </div>
          <form
            onSubmit={handleRecoverSubmit}
            className="mt-4 flex flex-col gap-2.5 sm:flex-row"
            noValidate
          >
            <label htmlFor="pricing-pass-recovery-email" className="sr-only">
              Correo electrónico de tu Pase Digital
            </label>
            <input
              id="pricing-pass-recovery-email"
              type="email"
              value={recoverEmail}
              onChange={(e) => {
                setRecoverEmail(e.target.value);
                if (recoverStatus) setRecoverStatus(null);
              }}
              placeholder="tu@correo.com"
              className="min-h-[44px] flex-1 rounded-xl border border-gold-700/50 bg-night-950/90 px-3.5 py-2 text-base text-ivory placeholder:italic placeholder:text-plum-400 focus:border-gold-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={recovering}
              className="min-h-[44px] shrink-0 whitespace-nowrap rounded-xl border border-gold-500/65 bg-gold-500/15 px-5 py-2 font-display text-xs font-bold uppercase tracking-wider text-gold-200 transition-colors hover:bg-gold-500 hover:text-night-950 disabled:opacity-60"
            >
              {recovering ? "Comprobando…" : "Recuperar mi Pase"}
            </button>
          </form>
          {recoverStatus && (
            <p
              role="status"
              className={`mt-2.5 text-sm italic ${
                recoverStatus.active ? "text-gold-300" : "text-parch"
              }`}
            >
              {recoverStatus.message}
            </p>
          )}
        </div>

        <Reveal className="mt-12 text-center">
          <GoldRule className="mx-auto max-w-lg" />
          <p className="mt-5 text-base italic text-plum-300">
            Pagos cifrados con{" "}
            <strong className="not-italic text-gold-400">SumUp</strong>. ¿Dudas
            previas sobre una lectura o envío? Escríbenos directamente a{" "}
            <a
              href="mailto:hola@arcana-tarot.es"
              className="inline-flex items-center gap-1 text-gold-300 underline decoration-gold-600/50 underline-offset-4 hover:text-gold-200"
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              hola@arcana-tarot.es
            </a>
            .
          </p>
        </Reveal>
      </div>
    </section>
  );
}
