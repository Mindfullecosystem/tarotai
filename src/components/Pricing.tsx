import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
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
    a: "La Carta del Día, el Horizonte Diario, el Códice de 78 cartas, el Santuario 3D y el Consejo rápido de 1 carta al día son siempre gratuitos. Además disfrutas de 1 tirada profunda de bienvenida, una 2.ª tirada profunda gratis al unirte con tu correo al Círculo Lunar (más 1 semanal después) y 2 minutos de prueba de voz en vivo. El Pase Digital de 9,90 € (pago único de 30 días, sin suscripción automática) abre tiradas profundas y voz en vivo sin límite.",
  },
  {
    q: "¿Qué diferencia hay entre la Lectura Grabada (19 €) y la Sesión en Directo (45 €)?",
    a: "En la Lectura Personal Grabada (19,00 €) no necesitas cuadrar agenda: nos dejas tu pregunta y en menos de 24 horas recibes un audio íntimo grabado por Elena Morales (15 min), la fotografía real de tus cartas y un resumen en PDF. En la Sesión Privada 1 a 1 (45,00 €) compartes 45 minutos en vivo por videollamada o voz con Elena, abriendo la Cruz Celta de 10 cartas y repreguntando al momento.",
  },
  {
    q: "¿Cómo es el mazo físico «Aguas y Raíces» y cuánto tarda el envío?",
    a: "Se imprime en papel algodón de núcleo negro de 350 g con tacto sedoso mate, cantos dorados bruñidos, estuche rígido de dos piezas y libreto de tiradas. Puedes pedir solo el mazo con envío certificado incluido por 39,00 € o el Pack Mazo + Sesión Privada de 45 min por 69,00 € (ahorrando 15 € respecto a reservarlos por separado).",
  },
  {
    q: "¿Cuál es vuestro enfoque al leer el tarot? ¿Predice un futuro cerrado?",
    a: "Nunca dictamos sentencias fatalistas ni cerradas. Trabajamos desde un tarot evolutivo, simbólico y respetuoso con tu libre albedrío: las cartas iluminan el mapa energético del presente para que tomes tus decisiones con lucidez y calma.",
  },
];

export default function Pricing() {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [deckOption, setDeckOption] = useState<"solo" | "bundle">("solo");

  const { resolvedDeck } = useCustomDeck();
  const { openCheckout, hasActivePass, passExpiryLabel } = useAccess();

  const readerCard = useMemo(
    () => resolvedDeck.find((c) => c.id === "major-XVII") ?? resolvedDeck[0],
    [resolvedDeck]
  );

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
      className="relative overflow-hidden py-16 sm:py-24 md:py-28"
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
              Desde el acceso ilimitado de 30 días al Oráculo y la voz en vivo
              hasta lecturas personales grabadas, sesiones individuales de 45
              minutos y la baraja física de autor «Aguas y Raíces».
            </p>
          </div>
        </Reveal>

        {/* Quién te acompaña + Vitrina de la Edición Física */}
        <div className="mt-10 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
          <div className="flex flex-col justify-between rounded-2xl border border-gold-700/40 bg-night-900/75 p-6 sm:p-7">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="w-24 shrink-0 sm:w-28">
                <CardFace
                  card={readerCard}
                  className="aspect-[2/3] w-full rounded-xl shadow-[0_12px_28px_rgba(0,0,0,0.55)]"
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
                    Aguas y Raíces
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
              <span>Audio en &lt; 24 h o directo 1 a 1</span>
              <span aria-hidden="true">·</span>
              <span>Confidencialidad absoluta</span>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-gold-700/40 bg-night-900/75 p-6 sm:p-7">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="relative flex h-36 w-36 shrink-0 items-center justify-center self-center sm:self-auto">
                {deckPreviewCards.map((c, idx) => (
                  <div
                    key={c.id}
                    className={`absolute w-20 ${
                      idx === 0
                        ? "-translate-x-5 rotate-[-10deg]"
                        : idx === 1
                        ? "z-10 -translate-y-1"
                        : "translate-x-5 rotate-[10deg]"
                    }`}
                  >
                    <CardFace
                      card={c}
                      className="aspect-[2/3] w-full rounded-lg shadow-[0_10px_22px_rgba(0,0,0,0.65)]"
                    />
                  </div>
                ))}
              </div>
              <div className="min-w-0">
                <p className="text-sm italic text-gold-400">
                  Edición de coleccionista · Serie numerada
                </p>
                <h3 className="mt-1 font-display text-2xl font-bold text-ivory">
                  El Mazo Físico «Aguas y Raíces»
                </h3>
                <p className="mt-2 text-base italic leading-relaxed text-parch">
                  Las 78 láminas impresas en papel algodón de 350 g con cantos
                  dorados mates, estuche rígido grabado en oro y manual de
                  tiradas. Disponible suelto (39,00 €) o con sesión privada
                  (69,00 €).
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-gold-700/25 pt-4 text-sm italic text-plum-300 tabular-nums">
              <span className="text-gold-300">Papel 350 g tacto seda</span>
              <span aria-hidden="true">·</span>
              <span>78 cartas + libreto</span>
              <span aria-hidden="true">·</span>
              <span>Envío certificado incluido</span>
            </div>
          </div>
        </div>

        {/* Cómo funciona paso a paso */}
        <div className="mt-8 grid grid-cols-1 gap-4 rounded-2xl border border-gold-700/30 bg-night-900/45 p-5 sm:grid-cols-3 sm:p-6">
          <div>
            <p className="font-display text-xs font-bold uppercase tracking-[0.16em] text-gold-400">
              01. Escoge tu escalón
            </p>
            <p className="mt-1 text-base italic text-parch">
              Pase digital de 30 días, audio personal grabado por Elena en menos
              de 24 h, encuentro en directo o baraja impresa.
            </p>
          </div>
          <div>
            <p className="font-display text-xs font-bold uppercase tracking-[0.16em] text-gold-400">
              02. Pago único seguro
            </p>
            <p className="mt-1 text-base italic text-parch">
              Procesado en SumUp con tarjeta, Apple Pay o Google Pay. Sin cuotas
              recurrentes ni cargos ocultos.
            </p>
          </div>
          <div>
            <p className="font-display text-xs font-bold uppercase tracking-[0.16em] text-gold-400">
              03. Activación o entrega
            </p>
            <p className="mt-1 text-base italic text-parch">
              El Pase Digital se activa al instante; las lecturas y envíos se
              confirman directamente en tu correo electrónico.
            </p>
          </div>
        </div>

        {/* Escalera comercial de 4 planes en cuadrícula equilibrada 2x2 */}
        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:gap-7">
          {corePlans.map((plan, i) => {
            const featured = Boolean(plan.tag);
            const isPassCard = plan.kind === "digital_pass";
            return (
              <Reveal key={plan.id} delay={i * 70}>
                <article
                  className={`group relative flex h-full flex-col rounded-2xl border p-6 transition-transform duration-200 hover:-translate-y-1 sm:p-7 ${
                    featured
                      ? "border-gold-400/80 bg-night-800 shadow-[0_24px_60px_rgba(217,179,108,0.14)]"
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
                        className="text-base italic leading-relaxed text-parch"
                      >
                        <span className="mr-2 not-italic text-gold-400">·</span>
                        {inc}
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() => openCheckout(plan)}
                    className={`mt-6 min-h-[48px] w-full whitespace-nowrap rounded-xl px-4 py-3 font-display text-xs font-bold uppercase tracking-[0.15em] transition-colors duration-200 active:scale-[0.98] ${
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

          {/* Escalón 4: Mazo Físico «Aguas y Raíces» (39 € suelto / 69 € pack con sesión 45 min) */}
          <Reveal delay={210}>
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
                Mazo Físico «Aguas y Raíces»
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
                  className={`min-h-[38px] whitespace-nowrap rounded-lg px-2.5 py-1.5 font-display text-[11px] font-semibold uppercase tracking-wider tabular-nums transition-colors ${
                    deckOption === "solo"
                      ? "bg-gold-500 text-night-950"
                      : "text-plum-300 hover:text-gold-300"
                  }`}
                >
                  Solo mazo · 39 €
                </button>
                <button
                  type="button"
                  aria-pressed={deckOption === "bundle"}
                  onClick={() => setDeckOption("bundle")}
                  className={`min-h-[38px] whitespace-nowrap rounded-lg px-2.5 py-1.5 font-display text-[11px] font-semibold uppercase tracking-wider tabular-nums transition-colors ${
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
                    className="text-base italic leading-relaxed text-parch"
                  >
                    <span className="mr-2 not-italic text-gold-400">·</span>
                    {inc}
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() => openCheckout(activeDeckPlan)}
                className="mt-6 min-h-[48px] w-full whitespace-nowrap rounded-xl border border-gold-500/60 px-4 py-3 font-display text-xs font-bold uppercase tracking-[0.15em] text-gold-300 transition-colors duration-200 hover:bg-gold-500 hover:text-night-950 active:scale-[0.98]"
              >
                {deckOption === "solo"
                  ? `Pedir mazo físico (${formatEuroPrice(activeDeckPlan.price)})`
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
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="flex min-h-[54px] w-full items-center justify-between gap-4 px-5 py-4 text-left font-display text-sm font-semibold text-ivory transition-colors hover:text-gold-300 sm:px-6 sm:text-base"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-gold-400 transition-transform duration-200 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-5 text-base italic leading-relaxed text-parch sm:px-6">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <Reveal className="mt-12 text-center">
          <GoldRule className="mx-auto max-w-lg" />
          <p className="mt-5 text-base italic text-plum-300">
            Pagos cifrados con{" "}
            <strong className="not-italic text-gold-400">SumUp</strong>. Si
            necesitas reprogramar tu sesión o resolver cualquier duda previa, lo
            gestionamos sin coste.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
