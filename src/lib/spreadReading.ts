import type { DrawnCard, Suit, TarotCardData } from "../data/tarot.ts";

export type SpreadSchemaId =
  | "tiempo"
  | "amor"
  | "decision"
  | "brujula"
  | "consejo";

export type DeckPoolMode = "illustrated" | "full";

export interface SpreadSchemaDef {
  id: SpreadSchemaId;
  name: string;
  shortLabel: string;
  cardCount: 1 | 3;
  positions: string[];
  subtitle: string;
  sampleQuestion: string;
}

export const SPREAD_SCHEMAS: SpreadSchemaDef[] = [
  {
    id: "tiempo",
    name: "Pasado · Presente · Futuro",
    shortLabel: "Tiempo (3)",
    cardCount: 3,
    positions: ["Pasado", "Presente", "Futuro"],
    subtitle: "Comprende de dónde vienes, qué sostienes hoy y hacia dónde se abre tu sendero.",
    sampleQuestion: "¿Cómo evoluciona este ciclo personal en las próximas semanas?",
  },
  {
    id: "amor",
    name: "Espejo del Vínculo",
    shortLabel: "Amor y Vínculo (3)",
    cardCount: 3,
    positions: ["Tu energía", "La otra parte", "El puente común"],
    subtitle: "Ilumina la reciprocidad, los silencios y lo que pide cuidado entre dos corazones.",
    sampleQuestion: "¿Qué necesita nuestro vínculo para crecer desde la calma y la verdad?",
  },
  {
    id: "decision",
    name: "La Encrucijada",
    shortLabel: "Decisión (3)",
    cardCount: 3,
    positions: ["Camino A", "Camino B", "Clave para elegir"],
    subtitle: "Contrasta dos rumbos posibles y descubre desde qué criterio íntimo tomar partido.",
    sampleQuestion: "¿Qué me aporta dar este salto frente a mantener mi rumbo actual?",
  },
  {
    id: "brujula",
    name: "Brújula Interior",
    shortLabel: "Mente · Corazón · Acción (3)",
    cardCount: 3,
    positions: ["Mente", "Corazón", "Acción concreta"],
    subtitle: "Alinea lo que piensas, lo que sientes de verdad y el primer gesto terrenal.",
    sampleQuestion: "¿Cómo desbloquear mi energía creativa y llevar mi propósito a tierra?",
  },
  {
    id: "consejo",
    name: "Oráculo de Una Carta",
    shortLabel: "Consejo rápido (1)",
    cardCount: 1,
    positions: ["Consejo central"],
    subtitle: "Una respuesta directa, limpia y certera para enfocar una duda concreta ahora mismo.",
    sampleQuestion: "¿En qué actitud debo apoyarme hoy ante esta situación?",
  },
];

export function getSpreadSchema(id: SpreadSchemaId): SpreadSchemaDef {
  return SPREAD_SCHEMAS.find((s) => s.id === id) ?? SPREAD_SCHEMAS[0];
}

/**
 * Filtra el mazo según la preferencia del consultante:
 * - "illustrated": devuelve únicamente las cartas con ilustración personalizada activa
 *   (por defecto las 38 cartas de Arcanos Mayores, Aguas y Raíces). Si hubiera menos de 3, devuelve el mazo completo.
 * - "full": devuelve las 78 cartas completas.
 */
export function filterDeckByPool(
  deck: TarotCardData[],
  poolMode: DeckPoolMode,
  illustratedIds: Set<string>
): TarotCardData[] {
  if (poolMode === "full") return deck;
  const illustrated = deck.filter((c) => illustratedIds.has(c.id));
  return illustrated.length >= 3 ? illustrated : deck;
}

/**
 * Corta el mazo barajado en tres montones y los recompone comenzando por el montón elegido (0, 1 o 2).
 */
export function cutDeckThreePiles<T>(cards: T[], chosenPile: 0 | 1 | 2): T[] {
  if (cards.length < 6) return [...cards];
  const third = Math.floor(cards.length / 3);
  const piles: [T[], T[], T[]] = [
    cards.slice(0, third),
    cards.slice(third, third * 2),
    cards.slice(third * 2),
  ];
  const order: Array<0 | 1 | 2> =
    chosenPile === 0
      ? [0, 2, 1]
      : chosenPile === 1
      ? [1, 0, 2]
      : [2, 1, 0];
  return [...piles[order[0]], ...piles[order[1]], ...piles[order[2]]];
}

export interface SpreadCardInput {
  id: string;
  name: string;
  numeral: string;
  suit: Suit;
  arcana: "major" | "minor";
  element?: string;
  reversed: boolean;
  position: string;
  keywords: string[];
  description: string;
}

export interface SpreadReadingRequest {
  spreadId: SpreadSchemaId;
  question: string;
  cards: SpreadCardInput[];
}

export interface SpreadReadingResult {
  headline: string;
  synthesis: string;
  alchemyNote: string;
  actionAdvice: string;
  mirrorPrompt: string;
  source: "deterministic" | "oracle-ai";
}

type QuestionDomain = "amor" | "trabajo" | "decision" | "bienestar" | "general";

function detectQuestionDomain(question: string, spreadId: SpreadSchemaId): QuestionDomain {
  const q = question.toLowerCase();
  if (
    spreadId === "amor" ||
    /(amor|pareja|relaci[oó]n|v[ií]nculo|ex|coraz[oó]n|afecto|familia|amistad)/.test(q)
  ) {
    return "amor";
  }
  if (
    /(trabajo|empleo|dinero|proyecto|negocio|carrera|vocaci[oó]n|estudios|econ[oó]m|abundancia)/.test(
      q
    )
  ) {
    return "trabajo";
  }
  if (
    spreadId === "decision" ||
    /(decisi[oó]n|elegir|opci[oó]n|camino|mudar|cambiar|debo|conviene|encrucijada)/.test(q)
  ) {
    return "decision";
  }
  if (/(calma|salud|ansiedad|miedo|energ[ií]a|paz|bloqueo|duelo|sanar)/.test(q)) {
    return "bienestar";
  }
  return "general";
}

function getCardElementName(card: Pick<SpreadCardInput, "suit" | "arcana" | "element">): string {
  if (card.arcana === "major") return "Éter";
  if (card.element) return card.element;
  switch (card.suit) {
    case "copas":
      return "Agua";
    case "oros":
      return "Tierra";
    case "espadas":
      return "Aire";
    case "bastos":
      return "Fuego";
    default:
      return "Éter";
  }
}

export function buildSpreadCardInputs(
  drawn: DrawnCard[],
  positions: string[]
): SpreadCardInput[] {
  return drawn.map((d, idx) => ({
    id: d.card.id,
    name: d.card.name,
    numeral: d.card.numeral,
    suit: d.card.suit,
    arcana: d.card.arcana,
    element: d.card.element,
    reversed: d.reversed,
    position: positions[idx] ?? `Carta ${idx + 1}`,
    keywords: d.reversed ? d.card.reversed : d.card.upright,
    description: d.card.description,
  }));
}

/**
 * Síntesis determinista profunda que responde explícitamente a la pregunta formulada,
 * cruza las posiciones del esquema elegido y analiza la alquimia elemental y de arcanos.
 */
export function composeDeterministicSpreadReading(
  req: SpreadReadingRequest
): SpreadReadingResult {
  const schema = getSpreadSchema(req.spreadId);
  const cleanQuestion = req.question.trim();
  const domain = detectQuestionDomain(cleanQuestion, req.spreadId);
  const cards = req.cards;

  if (cards.length === 0) {
    return {
      headline: "El altar aguarda tu elección",
      synthesis: "Selecciona tus cartas sobre el tapete para desvelar la lectura.",
      alchemyNote: "Equilibrio en reposo.",
      actionAdvice: "Respira tres veces antes de elegir.",
      mirrorPrompt: "¿Qué verdad íntima deseas escuchar hoy?",
      source: "deterministic",
    };
  }

  const majorCount = cards.filter((c) => c.arcana === "major").length;
  const reversedCount = cards.filter((c) => c.reversed).length;
  const elements = cards.map(getCardElementName);
  const elemCounts = new Map<string, number>();
  for (const el of elements) {
    elemCounts.set(el, (elemCounts.get(el) ?? 0) + 1);
  }
  let dominantElement = elements[0] ?? "Éter";
  let maxCount = 0;
  for (const [el, count] of elemCounts.entries()) {
    if (count > maxCount) {
      maxCount = count;
      dominantElement = el;
    }
  }

  const domainFraming: Record<QuestionDomain, string> = {
    amor: "En el terreno de los afectos y los vínculos",
    trabajo: "Respecto a tu rumbo material, vocacional y creativo",
    decision: "Ante la encrucijada que planteas",
    bienestar: "En tu proceso de equilibrio interior y renovación",
    general: "Frente a la inquietud que traes hoy al altar",
  };

  const questionAnchor = cleanQuestion
    ? `${domainFraming[domain]} («${cleanQuestion}»), `
    : `${domainFraming[domain]}, `;

  const describeCardTurn = (c: SpreadCardInput): string => {
    const key = c.keywords[0]?.toLowerCase() ?? "conciencia";
    const secondKey = c.keywords[1]?.toLowerCase();
    const pair = secondKey ? `${key} y ${secondKey}` : key;
    return c.reversed
      ? `${c.name} invertida señala una energía de ${pair} que pide revisarse sin autoexigencia ni prisa`
      : `${c.name} despliega su fuerza de ${pair}`;
  };

  let synthesis = "";
  let headline = "";

  if (cards.length === 1) {
    const c0 = cards[0];
    headline = `${c0.name}: claridad directa para tu consulta`;
    synthesis =
      `${questionAnchor}${describeCardTurn(c0)}. ` +
      `${c0.description} ` +
      (c0.reversed
        ? "Al mostrarse invertida, la carta no te cierra el paso: te invita a aflojar la resistencia interna antes de actuar hacia fuera."
        : "Su aparición al derecho confirma que cuentas con el pulso interno necesario para sostener este paso con serenidad.");
  } else {
    const [c1, c2, c3] = cards;
    headline = `${c1.name} hacia ${c3.name}, con ${c2.name} en el centro`;

    if (schema.id === "amor") {
      synthesis =
        `${questionAnchor}en «${c1.position}» aparece ${describeCardTurn(c1)}, mostrando desde qué lugar emocional te acercas hoy. ` +
        `En «${c2.position}», ${describeCardTurn(c2)}, reflejando el clima o necesidad que habita al otro lado del espejo. ` +
        `Entre ambos, «${c3.position}» reúne la tirada con ${c3.name}${c3.reversed ? " (invertida)" : ""}: el vínculo pide cuidar ${c3.keywords.join(" y ").toLowerCase()} con palabras claras y presencia real.`;
    } else if (schema.id === "decision") {
      synthesis =
        `${questionAnchor}el «${c1.position}» se ilumina con ${describeCardTurn(c1)}, mientras que el «${c2.position}» responde desde ${describeCardTurn(c2)}. ` +
        `La balanza no se decide por miedo sino por coherencia: en «${c3.position}», ${c3.name}${c3.reversed ? " invertida" : ""} marca que la respuesta madura pasa por honrar ${c3.keywords.join(" y ").toLowerCase()}.`;
    } else if (schema.id === "brujula") {
      synthesis =
        `${questionAnchor}tu «${c1.position}» procesa el momento a través de ${describeCardTurn(c1)}, pero tu «${c2.position}» late con la verdad de ${describeCardTurn(c2)}. ` +
        `Para unir cabeza y pecho, «${c3.position}» convoca a ${c3.name}${c3.reversed ? " invertida" : ""}: traduce la intuición en ${c3.keywords[0]?.toLowerCase() ?? "un gesto concreto"} hoy mismo.`;
    } else {
      synthesis =
        `${questionAnchor}desde el «${c1.position}», ${describeCardTurn(c1)}, dejando un aprendizaje que todavía nutre tu suelo actual. ` +
        `En el «${c2.position}», ${describeCardTurn(c2)} ocupa el eje vivo de lo que atraviesas ahora. ` +
        `Al proyectarse hacia el «${c3.position}», ese movimiento desemboca en ${c3.name}${c3.reversed ? " invertida" : ""}, anunciando una etapa marcada por ${c3.keywords.join(" y ").toLowerCase()}.`;
    }
  }

  // Nota alquímica cruzando elementos, Arcanos Mayores y orientaciones
  const elementWisdom: Record<string, string> = {
    Éter: "Predomina el Éter de los Arcanos Mayores: no es un asunto pasajero, sino un umbral evolutivo de fondo.",
    Agua: "Predomina el elemento Agua (Palo de Aguas): la respuesta nace de la sensibilidad emocional, la escucha y la fluidez afectiva.",
    Tierra: "Predomina el elemento Tierra (Palo de Raíces): el mazo pide ritmo paciente, cuerpo presente y pasos tangibles.",
    Aire: "Predomina el elemento Aire (Espadas): conviene despejar el ruido mental y nombrar la verdad con sencillez.",
    Fuego: "Predomina el elemento Fuego (Bastos): hay chispa vital, deseo y coraje listos para ponerse en marcha.",
  };

  const polarityText =
    reversedCount === 0
      ? "Todas las cartas miran al derecho: la energía fluye de forma directa y exterior."
      : reversedCount === cards.length
      ? "Las cartas aparecen invertidas: el trabajo real ocurre primero hacia dentro antes de mostrarse afuera."
      : `${reversedCount} de ${cards.length} ${
          reversedCount === 1 ? "carta gira" : "cartas giran"
        } invertida, señalando dónde conviene soltar control antes de avanzar.`;

  const majorText =
    majorCount >= 2
      ? `Con ${majorCount} Arcanos Mayores en mesa, este momento marca un giro vital significativo.`
      : majorCount === 1
      ? "Un Arcano Mayor actúa como faro arquetípico guiando a las cartas cotidianas."
      : "Los Arcanos Menores indican que el timón está en tus gestos diarios y decisiones prácticas.";

  const alchemyNote = `${elementWisdom[dominantElement] ?? elementWisdom.Éter} ${majorText} ${polarityText}`;

  const lastCard = cards[cards.length - 1];
  const anchorProfile = getCardEsotericProfile(lastCard);

  const actionAdvice = lastCard.reversed
    ? `Antes de forzar una respuesta externa, dedica hoy diez minutos de calma a observar qué te impide habitar «${lastCard.keywords[0] ?? "tu centro"}» con ligereza.`
    : `Apóyate hoy en la cualidad de «${lastCard.keywords[0] ?? "presencia"}» que trae ${lastCard.name} y realiza un primer gesto pequeño pero visible en dirección a lo que deseas.`;

  return {
    headline,
    synthesis,
    alchemyNote,
    actionAdvice,
    mirrorPrompt: anchorProfile.mirrorPrompt,
    source: "deterministic",
  };
}

export interface CardEsotericProfile {
  correspondence: string;
  elementLabel: string;
  loveMeaning: string;
  workMeaning: string;
  soulMeaning: string;
  mirrorPrompt: string;
}

const MAJOR_CORRESPONDENCES: Record<
  string,
  { astro: string; love: string; work: string; soul: string; mirror: string }
> = {
  "major-0": {
    astro: "Urano · Aire libre",
    love: "Apertura sincera a lo inesperado, vínculos libres de máscaras y frescura emocional.",
    work: "Inicio de una etapa creativa o salto valiente hacia un terreno aún sin explorar.",
    soul: "Confiar en la vida sin exigir todas las garantías antes del primer paso.",
    mirror: "¿Qué paso darías hoy si confiaras en que la red aparece al caminar?",
  },
  "major-I": {
    astro: "Mercurio · Alquimia consciente",
    love: "Comunicación magnética, iniciativa clara y capacidad de materializar acuerdos reales.",
    work: "Todos los recursos están ya sobre tu mesa: es hora de enfocar la voluntad y empezar.",
    soul: "Reconocer que palabra, intención y gesto crean tu realidad cotidiana.",
    mirror: "¿Qué talento tienes ya en las manos esperando a ser puesto en juego?",
  },
  "major-II": {
    astro: "La Luna · Agua velada",
    love: "Escucha sutil más allá de las palabras; vínculo profundo que madura en la discreción.",
    work: "Observa y reúne comprensión antes de exponer tus planes; confía en tu olfato.",
    soul: "Habitar el silencio fértil donde la intuición susurra sin prisa.",
    mirror: "¿Qué sabes ya en silencio aunque todavía no hayas querido pronunciarlo?",
  },
  "major-III": {
    astro: "Venus · Tierra fértil",
    love: "Ternura expansiva, gozo compartido, sensualidad y cuidado que nutre a ambos.",
    work: "Gestación próspera de ideas, diseño o proyectos que crecen con belleza natural.",
    soul: "Honrar el cuerpo, el placer sencillo y la paciencia orgánica de cada cosecha.",
    mirror: "¿Qué parte de tu vida te pide hoy más mimo y menos exigencia?",
  },
  "major-IV": {
    astro: "Aries · Piedra angular",
    love: "Compromiso estable, lealtad protectora y límites claros que dan paz al corazón.",
    work: "Orden, liderazgo sereno y estructura firme para sostener metas a largo plazo.",
    soul: "Ejercer tu propia autoridad interna sin caer en la rigidez.",
    mirror: "¿Qué límite sano daría hoy un hogar más seguro a tu energía?",
  },
  "major-V": {
    astro: "Tauro · Puente sagrado",
    love: "Valores compartidos, pactos honestos y aprendizaje mutuo desde el respeto.",
    work: "Mentoría, formación sólida o transmisión ética de un oficio bien aprendido.",
    soul: "Distinguir entre la tradición que te enraíza y el molde que ya te queda estrecho.",
    mirror: "¿Qué enseñanza recibida sigue viva en ti y cuál necesitas actualizar?",
  },
  "major-VI": {
    astro: "Géminis · Alianza del corazón",
    love: "Encuentro recíproco, magnetismo verdadero y elección consciente de caminar juntos.",
    work: "Sociedad afín o decisión profesional que exige total coherencia con tus valores.",
    soul: "Unificar lo que deseas y lo que eliges para no dividirte por dentro.",
    mirror: "¿Qué elección de hoy te alinea de verdad con quien quieres ser?",
  },
  "major-VII": {
    astro: "Cáncer · Impulso dirigido",
    love: "Avanzar con claridad emocional sin dejar que viejos temores tomen las riendas.",
    work: "Determinación enfocada, avance firme y superación de pruebas mediante disciplina.",
    soul: "Armonizar tus fuerzas opuestas hacia un mismo norte vital.",
    mirror: "¿Hacia dónde se dirige tu energía cuando unes razón e instinto?",
  },
  "major-VIII": {
    astro: "Leo · Fuego compasivo",
    love: "Paciencia cálida, ternura que desarma defensas y pasión vivida desde la nobleza.",
    work: "Perseverancia tranquila ante la presión; liderar desde el temple, nunca desde el grito.",
    soul: "Abrazar tu parte instintiva con amor en lugar de pelear contra ella.",
    mirror: "¿Qué fiera interior necesita hoy una caricia firme en lugar de cadenas?",
  },
  "major-IX": {
    astro: "Virgo · Lámpara en la cumbre",
    love: "Tiempo de claridad íntima para comprender qué deseas compartir de verdad.",
    work: "Investigación profunda, criterio propio y maduración silenciosa de una maestría.",
    soul: "Descubrir que la soledad elegida no aísla: enciende tu propia luz.",
    mirror: "¿Qué se ilumina cuando apagas por un rato las voces ajenas?",
  },
  "major-X": {
    astro: "Júpiter · Giro del cosmos",
    love: "Movimiento renovador, encuentros inesperados y evolución necesaria en la dinámica.",
    work: "Cambio de etapa, oportunidad emergente y adaptación ágil al nuevo ciclo.",
    soul: "Permanecer sereno en el eje mientras las estaciones externas giran.",
    mirror: "¿A qué cambio de estación te resistes cuando la rueda ya está girando?",
  },
  "major-XI": {
    astro: "Libra · Balanza de oro",
    love: "Reciprocidad limpia, acuerdos justos y conversaciones honestas que equilibran.",
    work: "Resoluciones favorables, contratos claros y cosecha proporcional al mérito.",
    soul: "Mirarte con total honestidad, sin dureza innecesaria ni autoengaño.",
    mirror: "¿Qué decisión restablecería hoy el equilibrio justo en tu balanza?",
  },
  "major-XII": {
    astro: "Neptuno · Aguas suspendidas",
    love: "Soltar expectativas rígidas para mirar a la otra persona desde una empatía nueva.",
    work: "Pausa estratégica que evita desgastes inútiles y revela una solución creativa.",
    soul: "Comprender que detener la prisa abre ángulos invisibles para la mente apurada.",
    mirror: "¿Qué cambia por completo si miras este obstáculo cabeza abajo?",
  },
  "major-XIII": {
    astro: "Escorpio · Renacimiento profundo",
    love: "Cierre honesto de dinámicas agotadas para permitir un vínculo verdaderamente vivo.",
    work: "Fin de una etapa laboral que despeja tierra fértil para una vocación renovada.",
    soul: "Despedir con gratitud la piel antigua para que brote la siguiente estación.",
    mirror: "¿Qué hoja seca estás listo para soltar hoy con agradecimiento?",
  },
  "major-XIV": {
    astro: "Sagitario · Alquimia serena",
    love: "Armonía empática, conciliación suave y tiempos compartidos que sanan heridas.",
    work: "Integración equilibrada de equipos, ritmos e ideas antes distantes.",
    soul: "Mezclar fuego y agua en su medida exacta hasta hallar paz duradera.",
    mirror: "¿Qué dos extremos de tu vida piden hoy mezclarse con suavidad?",
  },
  "major-XV": {
    astro: "Capricornio · Espejo de la sombra",
    love: "Magnetismo intenso; invita a distinguir entre pasión viva y apego que resta libertad.",
    work: "Revisar ambiciones o ataduras materiales para recuperar tu soberanía real.",
    soul: "Ver que las cadenas están flojas en cuanto nombras aquello que te hipnotiza.",
    mirror: "¿Qué costumbre o deseo perdería su peso si recordaras que tienes la llave?",
  },
  "major-XVI": {
    astro: "Marte · Relámpago liberador",
    love: "Verdad repentina que derriba apariencias para dejar solo lo auténtico.",
    work: "Reestructuración brusca pero liberadora de estructuras que ya no te sostenían.",
    soul: "Agradecer el aire limpio que entra cuando cae una coraza demasiado estrecha.",
    mirror: "¿Qué estructura fingida agradecerías dejar de sostener con tanto esfuerzo?",
  },
  "major-XVII": {
    astro: "Acuario · Lucero del alba",
    love: "Transparencia emocional, ternura reparadora y confianza que vuelve a brotar.",
    work: "Inspiración genuina, proyectos con propósito luminoso y horizonte despejado.",
    soul: "Beber del manantial sereno sabiendo que la tormenta ya quedó atrás.",
    mirror: "¿Qué esperanza silenciosa merece hoy que vuelvas a regarla?",
  },
  "major-XVIII": {
    astro: "Piscis · Marea nocturna",
    love: "Sensibilidad honda; conviene hablar claro para no confundir intuición con temor.",
    work: "Creatividad imaginativa y simbólica; avanza paso a paso mientras se disipa la bruma.",
    soul: "Escuchar tus sueños y atravesar la noche guiado por tu brújula interior.",
    mirror: "¿Qué mensaje intenta susurrarte tu intuición debajo de la duda?",
  },
  "major-XIX": {
    astro: "El Sol · Mediodía radiante",
    love: "Calidez compartida, celebración sincera y afecto sin sombras ni reservas.",
    work: "Reconocimiento claro, vitalidad expansiva y culminación luminosa de esfuerzos.",
    soul: "Habitar la alegría sencilla de mostrarte tal cual eres a plena luz.",
    mirror: "¿Dónde puedes permitirte brillar hoy con gratitud y sin esconderte?",
  },
  "major-XX": {
    astro: "Plutón · Clarín del despertar",
    love: "Perdón liberador, renovación profunda o llamada a vivir un vínculo más verdadero.",
    work: "Vocación que despierta con fuerza y te pide responder sin seguir posponiéndola.",
    soul: "Reconciliarte con tu historia completa para responder a quien hoy eres.",
    mirror: "¿Qué llamada interior llevas tiempo escuchando y ya es hora de atender?",
  },
  "major-XXI": {
    astro: "Saturno · Corona del cosmos",
    love: "Plenitud afectiva, compañerismo maduro y sensación de hogar compartido.",
    work: "Cierre magistral de un gran proyecto, expansión internacional o logro redondo.",
    soul: "Celebrar el viaje recorrido integrando cada estación antes de abrir un ciclo mayor.",
    mirror: "¿Qué logro vital mereces celebrar hoy antes de mirar la próxima cumbre?",
  },
};

/**
 * Decanatos astrológicos tradicionales del Golden Dawn / Hermetismo para Arcanos Menores.
 * Cada número del 2 al 10 corresponde a un decanato exacto (planeta en signo).
 * Los Ases encarnan la raíz elemental pura de su estación, y las figuras de corte rigen cuadrantes estacionales.
 */
const MINOR_DECAN_CORRESPONDENCES: Record<string, string> = {
  // --- PALO DE AGUAS (COPAS) ---
  "copas-A": "Raíz primordial del Agua (Cáncer · Escorpio · Piscis)",
  "copas-II": "Venus en Cáncer (1.er decanato · Amor recíproco)",
  "copas-III": "Mercurio en Cáncer (2.º decanato · Celebración y danza)",
  "copas-IV": "Luna en Cáncer (3.er decanato · Introspección y pausa)",
  "copas-V": "Marte en Escorpio (1.er decanato · Duelo fecundo y filtro)",
  "copas-VI": "Sol en Escorpio (2.º decanato · Memoria viva e inocencia)",
  "copas-VII": "Venus en Escorpio (3.er decanato · Espejismos e imaginación)",
  "copas-VIII": "Saturno en Piscis (1.er decanato · Búsqueda del manantial)",
  "copas-IX": "Júpiter en Piscis (2.º decanato · Gratitud colmada y gozo)",
  "copas-X": "Marte en Piscis (3.er decanato · Paz compartida y arraigo)",
  "copas-P": "Tierra de Agua (Exploradora · La intuición naciente)",
  "copas-C": "Fuego de Agua (Guardián · El corazón apasionado)",
  "copas-Q": "Agua de Agua (Reina · La receptividad infinita)",
  "copas-K": "Aire de Agua (Rey · La sabiduría compasiva)",

  // --- PALO DE RAÍCES (OROS) ---
  "oros-A": "Raíz primordial de la Tierra (Tauro · Virgo · Capricornio)",
  "oros-II": "Júpiter en Capricornio (1.er decanato · Juego armónico)",
  "oros-III": "Marte en Capricornio (2.º decanato · Obra maestra artesanal)",
  "oros-IV": "Sol en Capricornio (3.er decanato · Custodia y cimientos)",
  "oros-V": "Mercurio en Tauro (1.er decanato · Tránsito en la intemperie)",
  "oros-VI": "Luna en Tauro (2.º decanato · Generosidad y justicia justa)",
  "oros-VII": "Saturno en Tauro (3.er decanato · Paciencia de la siembra)",
  "oros-VIII": "Sol en Virgo (1.er decanato · Esmero y labranza diaria)",
  "oros-IX": "Venus en Virgo (2.º decanato · Autosuficiencia y fruto maduro)",
  "oros-X": "Mercurio en Virgo (3.er decanato · Legado de generaciones)",
  "oros-P": "Tierra de Tierra (Explorador · El aprendiz humilde)",
  "oros-C": "Fuego de Tierra (Guardián · La constancia inquebrantable)",
  "oros-Q": "Agua de Tierra (Sanadora / Reina · Nutrición y amparo)",
  "oros-K": "Aire de Tierra (Sabio / Rey · El arquitecto del reino)",

  // --- PALO DE ESPADAS ---
  "espadas-A": "Raíz primordial del Aire (Géminis · Libra · Acuario)",
  "espadas-II": "Luna en Libra (1.er decanato · Paz armada y tregua mental)",
  "espadas-III": "Saturno en Libra (2.º decanato · Dolor lúcido que madura)",
  "espadas-IV": "Júpiter en Libra (3.er decanato · Silencio sanador y reposo)",
  "espadas-V": "Venus en Acuario (1.er decanato · Victoria amarga y orgullo)",
  "espadas-VI": "Mercurio en Acuario (2.º decanato · Travesía a aguas calmas)",
  "espadas-VII": "Luna en Acuario (3.er decanato · Estrategia sutil y sigilo)",
  "espadas-VIII": "Júpiter en Géminis (1.er decanato · Velo de la mente)",
  "espadas-IX": "Marte en Géminis (2.º decanato · Desvelo y vigilia)",
  "espadas-X": "Sol en Géminis (3.er decanato · Fin de la noche oscura)",
  "espadas-P": "Tierra de Aire (Paje · La mente inquisitiva)",
  "espadas-C": "Fuego de Aire (Caballero · La verdad tajante)",
  "espadas-Q": "Agua de Aire (Reina · El discernimiento puro)",
  "espadas-K": "Aire de Aire (Rey · La justicia de la razón)",

  // --- PALO DE BASTOS ---
  "bastos-A": "Raíz primordial del Fuego (Aries · Leo · Sagitario)",
  "bastos-II": "Marte en Aries (1.er decanato · El horizonte conquistado)",
  "bastos-III": "Sol en Aries (2.º decanato · Los barcos en camino)",
  "bastos-IV": "Venus en Aries (3.er decanato · Hogar y alianza sagrada)",
  "bastos-V": "Saturno en Leo (1.er decanato · Contienda y prueba de fuego)",
  "bastos-VI": "Júpiter en Leo (2.º decanato · Victoria compartida y laurel)",
  "bastos-VII": "Marte en Leo (3.er decanato · Defensa noble del centro)",
  "bastos-VIII": "Mercurio en Sagitario (1.er decanato · Velocidad de la flecha)",
  "bastos-IX": "Luna en Sagitario (2.º decanato · Guardia paciente y fortaleza)",
  "bastos-X": "Saturno en Sagitario (3.er decanato · La carga casi cumplida)",
  "bastos-P": "Tierra de Fuego (Paje · La chispa entusiasta)",
  "bastos-C": "Fuego de Fuego (Caballero · El viaje impetuoso)",
  "bastos-Q": "Agua de Fuego (Reina · El carisma generoso)",
  "bastos-K": "Aire de Fuego (Rey · La visión pionera)",
};

export function getCardEsotericProfile(card: {
  id: string;
  name: string;
  numeral: string;
  suit: Suit;
  arcana: "major" | "minor";
  element?: string;
  upright?: string[];
  keywords?: string[];
}): CardEsotericProfile {
  const major = MAJOR_CORRESPONDENCES[card.id];
  if (major) {
    return {
      correspondence: major.astro,
      elementLabel: "Arcano Mayor · Éter",
      loveMeaning: major.love,
      workMeaning: major.work,
      soulMeaning: major.soul,
      mirrorPrompt: major.mirror,
    };
  }

  const keys = card.upright ?? card.keywords ?? [];
  const key0 = keys[0]?.toLowerCase() ?? "equilibrio";
  const key1 = keys[1]?.toLowerCase() ?? "conciencia";

  const decanCorrespondence = MINOR_DECAN_CORRESPONDENCES[card.id];

  const suitMeta: Record<
    Exclude<Suit, "major">,
    { element: string; defaultAstro: string; loveBase: string; workBase: string; soulBase: string }
  > = {
    copas: {
      element: "Agua · Palo de Aguas",
      defaultAstro: "Trígono de Agua (Cáncer · Escorpio · Piscis)",
      loveBase: `Cultiva ${key0} y ${key1} desde la escucha afectiva y la apertura del corazón.`,
      workBase: `Aporta sensibilidad creativa, intuición empática y armonía humana a tu labor.`,
      soulBase: `Deja que la marea emocional fluya sin represarla para recuperar claridad interior.`,
    },
    oros: {
      element: "Tierra · Palo de Raíces",
      defaultAstro: "Trígono de Tierra (Tauro · Virgo · Capricornio)",
      loveBase: `Construye confianza mediante presencia diaria, gestos cuidados y ${key0}.`,
      workBase: `Momento propicio para consolidar ${key0} y ${key1} con constancia artesanal.`,
      soulBase: `Enraiza tus ideas en el cuerpo, la naturaleza y el ritmo paciente de la semilla.`,
    },
    espadas: {
      element: "Aire · Palo de Espadas",
      defaultAstro: "Trígono de Aire (Géminis · Libra · Acuario)",
      loveBase: `La palabra honesta y serena despeja malentendidos y abre espacio a ${key0}.`,
      workBase: `Aplica discernimiento limpio, estrategia lúcida y foco en ${key1}.`,
      soulBase: `Ordena el pensamiento para que la mente sea una aliada clara y no una tormenta.`,
    },
    bastos: {
      element: "Fuego · Palo de Bastos",
      defaultAstro: "Trígono de Fuego (Aries · Leo · Sagitario)",
      loveBase: `Aviva la espontaneidad, el entusiasmo compartido y la calidez de ${key0}.`,
      workBase: `Canaliza tu iniciativa hacia ${key0} y ${key1} con coraje creativo.`,
      soulBase: `Honra la chispa vital que te entusiasma y dale dirección consciente.`,
    },
  };

  const chosen = suitMeta[card.suit === "major" ? "copas" : card.suit];

  return {
    correspondence: decanCorrespondence ?? chosen.defaultAstro,
    elementLabel: chosen.element,
    loveMeaning: chosen.loveBase,
    workMeaning: chosen.workBase,
    soulMeaning: chosen.soulBase,
    mirrorPrompt: `¿Cómo puedes encarnar hoy la energía de ${key0} que te propone ${card.name}?`,
  };
}
