import { DECK, type TarotCardData } from "../data/tarot";

export interface ZodiacSignInfo {
  id: string;
  name: string;
  dates: string;
  element: "Fuego" | "Tierra" | "Aire" | "Agua";
  planet: string;
  associatedMajorNumeral: string;
  associatedMajorName: string;
}

export const ZODIAC_ASTRONOMICAL: ZodiacSignInfo[] = [
  { id: "aries", name: "Aries", dates: "21 mar - 19 abr", element: "Fuego", planet: "Marte", associatedMajorNumeral: "IV", associatedMajorName: "El Emperador" },
  { id: "tauro", name: "Tauro", dates: "20 abr - 20 may", element: "Tierra", planet: "Venus", associatedMajorNumeral: "V", associatedMajorName: "El Hierofante" },
  { id: "geminis", name: "Géminis", dates: "21 may - 20 jun", element: "Aire", planet: "Mercurio", associatedMajorNumeral: "VI", associatedMajorName: "Los Enamorados" },
  { id: "cancer", name: "Cáncer", dates: "21 jun - 22 jul", element: "Agua", planet: "Luna", associatedMajorNumeral: "VII", associatedMajorName: "El Carro" },
  { id: "leo", name: "Leo", dates: "23 jul - 22 ago", element: "Fuego", planet: "Sol", associatedMajorNumeral: "VIII", associatedMajorName: "La Fuerza" },
  { id: "virgo", name: "Virgo", dates: "23 ago - 22 sep", element: "Tierra", planet: "Mercurio", associatedMajorNumeral: "IX", associatedMajorName: "El Ermitaño" },
  { id: "libra", name: "Libra", dates: "23 sep - 22 oct", element: "Aire", planet: "Venus", associatedMajorNumeral: "XI", associatedMajorName: "La Justicia" },
  { id: "escorpio", name: "Escorpio", dates: "23 oct - 21 nov", element: "Agua", planet: "Plutón · Marte", associatedMajorNumeral: "XIII", associatedMajorName: "La Muerte" },
  { id: "sagitario", name: "Sagitario", dates: "22 nov - 21 dic", element: "Fuego", planet: "Júpiter", associatedMajorNumeral: "XIV", associatedMajorName: "La Templanza" },
  { id: "capricornio", name: "Capricornio", dates: "22 dic - 19 ene", element: "Tierra", planet: "Saturno", associatedMajorNumeral: "XV", associatedMajorName: "El Diablo" },
  { id: "acuario", name: "Acuario", dates: "20 ene - 18 feb", element: "Aire", planet: "Urano · Saturno", associatedMajorNumeral: "XVII", associatedMajorName: "La Estrella" },
  { id: "piscis", name: "Piscis", dates: "19 feb - 20 mar", element: "Agua", planet: "Neptuno · Júpiter", associatedMajorNumeral: "XVIII", associatedMajorName: "La Luna" },
];

export function getZodiacSignFromDate(day: number, month: number): ZodiacSignInfo {
  if ((month === 3 && day >= 21) || (month === 4 && day <= 19)) return ZODIAC_ASTRONOMICAL[0]; // Aries
  if ((month === 4 && day >= 20) || (month === 5 && day <= 20)) return ZODIAC_ASTRONOMICAL[1]; // Tauro
  if ((month === 5 && day >= 21) || (month === 6 && day <= 20)) return ZODIAC_ASTRONOMICAL[2]; // Géminis
  if ((month === 6 && day >= 21) || (month === 7 && day <= 22)) return ZODIAC_ASTRONOMICAL[3]; // Cáncer
  if ((month === 7 && day >= 23) || (month === 8 && day <= 22)) return ZODIAC_ASTRONOMICAL[4]; // Leo
  if ((month === 8 && day >= 23) || (month === 9 && day <= 22)) return ZODIAC_ASTRONOMICAL[5]; // Virgo
  if ((month === 9 && day >= 23) || (month === 10 && day <= 22)) return ZODIAC_ASTRONOMICAL[6]; // Libra
  if ((month === 10 && day >= 23) || (month === 11 && day <= 21)) return ZODIAC_ASTRONOMICAL[7]; // Escorpio
  if ((month === 11 && day >= 22) || (month === 12 && day <= 21)) return ZODIAC_ASTRONOMICAL[8]; // Sagitario
  if ((month === 12 && day >= 22) || (month === 1 && day <= 19)) return ZODIAC_ASTRONOMICAL[9]; // Capricornio
  if ((month === 1 && day >= 20) || (month === 2 && day <= 18)) return ZODIAC_ASTRONOMICAL[10]; // Acuario
  return ZODIAC_ASTRONOMICAL[11]; // Piscis
}

export interface TarotBirthProfile {
  day: number;
  month: number;
  year: number;
  dateIso: string;
  primaryNumber: number;
  primaryNumeral: string;
  primaryCard: TarotCardData;
  soulNumber?: number;
  soulNumeral?: string;
  soulCard?: TarotCardData;
  zodiacSign: ZodiacSignInfo;
  lifeGift: string;
  soulChallenge: string;
  anchorMantra: string;
  esotericSummary: string;
}

const MAJOR_NUMERALS: Record<number, string> = {
  1: "I",
  2: "II",
  3: "III",
  4: "IV",
  5: "V",
  6: "VI",
  7: "VII",
  8: "VIII",
  9: "IX",
  10: "X",
  11: "XI",
  12: "XII",
  13: "XIII",
  14: "XIV",
  15: "XV",
  16: "XVI",
  17: "XVII",
  18: "XVIII",
  19: "XIX",
  20: "XX",
  21: "XXI",
  22: "0", // El Loco representa el 22 en la rueda numerológica de Arrien
};

const MAJOR_DESCRIPTIONS: Record<
  number,
  { gift: string; challenge: string; mantra: string; summary: string }
> = {
  1: {
    gift: "Poder de inicio, elocuencia y capacidad de materializar ideas con los recursos a mano.",
    challenge: "Evitar la dispersión mental o usar la persuasión como medio de control.",
    mantra: "«Tengo las herramientas necesarias; confío en mi capacidad de manifestar.»",
    summary: "Tu sendero es el del Creador Consciente. Has venido a unir el cielo y la tierra mediante actos tangibles.",
  },
  2: {
    gift: "Percepción intuitiva profunda, comprensión de misterios y sabiduría del silencio.",
    challenge: "No recluirte en el aislamiento o guardar secretos por temor a la vulnerabilidad.",
    mantra: "«Escucho la verdad serena que habita bajo el ruido del mundo.»",
    summary: "Tu sendero es el de la Guardiana del Umbral. Tu brújula más certera nunca es la lógica externa, sino tu pulso interior.",
  },
  3: {
    gift: "Fecundidad creadora, amor por la belleza, capacidad de nutrir proyectos y vínculos.",
    challenge: "No caer en la sobreprotección, el apego estético superficial o el auto-descuido.",
    mantra: "«Merezco florecer y permitir que la vida me nutra tanto como yo nutro a los demás.»",
    summary: "Tu sendero es el de la Madre Nutricia y Creadora. Todo lo que tocas con paciencia y deleite acaba floreciendo.",
  },
  4: {
    gift: "Estructura, firmeza, liderazgo protector y capacidad de dar orden al caos.",
    challenge: "Cuidar la inflexibilidad, la exigencia desmedida y el miedo a perder el control.",
    mantra: "«Construyo cimientos firmes desde la calma, no desde la rigidez.»",
    summary: "Tu sendero es el del Soberano Justo. Eres sostén y anclaje para quienes te rodean.",
  },
  5: {
    gift: "Maestría espiritual, búsqueda de sentido, transmisión de conocimientos profundos.",
    challenge: "No quedar atrapado en dogmas rígidos ni juzgar el camino ajeno desde la superioridad moral.",
    mantra: "«Aprendo para compartir; enseño desde la humildad del eterno aprendiz.»",
    summary: "Tu sendero es el del Guía y Puente. Tu voz tiene el poder de devolverle el propósito a quienes han perdido el rumbo.",
  },
  6: {
    gift: "Capacidad de amar con hondura, diplomacia, discernimiento moral y reconciliación de opuestos.",
    challenge: "La parálisis por duda ante elecciones cruciales o buscar la aprobación externa.",
    mantra: "«Elijo desde mi verdad más íntima y asumo mi libertad con el corazón en paz.»",
    summary: "Tu sendero es el de la Elección Sagrada. Tu maestría reside en ser fiel a tus valores aún cuando cueste.",
  },
  7: {
    gift: "Voluntad inquebrantable, superación de pruebas y dirección clara hacia la victoria.",
    challenge: "El desgaste por hiperactividad, la impaciencia y la tentación de arrollar obstáculos a la fuerza.",
    mantra: "«No empujo el río: dirijo mi energía con serenidad y propósito.»",
    summary: "Tu sendero es el del Auriga Vencedor. Cuando alineas mente, corazón y cuerpo, ningún destino es inalcanzable.",
  },
  8: {
    gift: "Fuerza moral, compasión infinita, paciencia transformadora y templanza ante la fiera interior.",
    challenge: "La auto-duda oculta tras la exigencia de parecer siempre invulnerable.",
    mantra: "«Mi ternura es mi mayor escudo; mi paciencia doma cualquier tormenta.»",
    summary: "Tu sendero es el de la Fuerza del Corazón. Tu poder no doblega a los demás: los sana e inspira.",
  },
  9: {
    gift: "Sabiduría ancestral, autosuficiencia espiritual, prudencia y luz para iluminar la oscuridad.",
    challenge: "El retraimiento amargo, el desdén por lo social o creer que debes cargar todo en soledad.",
    mantra: "«Mi lámpara interior alumbra el siguiente paso con paciencia y certeza.»",
    summary: "Tu sendero es el del Sabio Caminante. Eres faro para los momentos de transición y búsqueda íntima.",
  },
  10: {
    gift: "Comprensión de los ciclos vitales, adaptación fluida al cambio y sincronía con el destino.",
    challenge: "La sensación de fatalismo o marearse ante las altas y bajas inevitables de la existencia.",
    mantra: "«Permanezco en el centro del eje: el movimiento gira, pero mi paz es inmutable.»",
    summary: "Tu sendero es el del Navegante de los Ciclos. Sabes intuir cuándo sembrar y cuándo recoger.",
  },
  11: {
    gift: "Equidad, discernimiento certero, ética innegociable y claridad para ver causa y consecuencia.",
    challenge: "La excesiva severidad con uno mismo y con los otros; la frialdad ante las emociones.",
    mantra: "«Busco la verdad con compasión; mi juicio es siempre medicina y armonía.»",
    summary: "Tu sendero es el de la Balanza Imparcial. Has venido a restablecer el equilibrio donde reina la confusión.",
  },
  12: {
    gift: "Capacidad de ver el mundo desde ángulos insospechados, entrega generosa y sabiduría del desapego.",
    challenge: "El victimismo, la inmolación innecesaria o la postergación eterna por miedo a actuar.",
    mantra: "«En la pausa fértil encuentro la revelación que la prisa me negaba.»",
    summary: "Tu sendero es el de la Mirada Revertida. En tu aparente silencio hay una profunda iluminación.",
  },
  13: {
    gift: "Poder de regeneración radical, honestidad implacable para soltar lo marchito y renacer.",
    challenge: "El miedo visceral a las pérdidas o aferrarse a formas muertas por seguridad.",
    mantra: "«Cierro lo que ha cumplido su ciclo; abro mis brazos con fe al renacimiento.»",
    summary: "Tu sendero es el del Gran Alquimista de la Transformación. Eres el Ave Fénix del mazo.",
  },
  14: {
    gift: "Alquimia emocional, armonía de contrarios, serenidad de espíritu y sanación a través del flujo.",
    challenge: "La apatía o evitar las decisiones firmes bajo la excusa de no alterar la paz aparente.",
    mantra: "«Mezclo mis aguas interiores con paciencia: de mi calma brota la medicina.»",
    summary: "Tu sendero es el del Ángel Sanador. Tu presencia devuelve la templanza a los entornos más revueltos.",
  },
  15: {
    gift: "Fuerza vital apasionada, magnetismo, capacidad de ver la sombra y sublimar los instintos.",
    challenge: "Las dependencias, la ilusión de control y quedar cautivo de miedos o deseos compulsivos.",
    mantra: "«Miro de frente a mis sombras y elijo la libertad de mi espíritu.»",
    summary: "Tu sendero es el de la Integración de la Sombra. Conoces las profundidades y sabes transformarlas en oro.",
  },
  16: {
    gift: "Despertar fulgurante, valentía para derribar ilusiones y reconstruir sobre roca verdadera.",
    challenge: "El pánico al colapso de estructuras caducas y resistirse a la verdad cuando sacude.",
    mantra: "«La tormenta limpia lo falso; mi esencia indestructible permanece en pie.»",
    summary: "Tu sendero es el del Rompedor de Espejismos. Eres el rayo que despeja el cielo para la luz auténtica.",
  },
  17: {
    gift: "Esperanza inagotable, fe cósmica, autenticidad, creatividad luminosa y generosidad del alma.",
    challenge: "El desaliento cuando la realidad no iguala el ideal; perder los pies de la tierra.",
    mantra: "«Confío en mi estrella guía; mi luz es un bálsamo para quien comparte mi sendero.»",
    summary: "Tu sendero es el del Portador de la Esperanza. Eres la luz serena que devuelve las ganas de vivir.",
  },
  18: {
    gift: "Acceso al subconsciente, conexión con el mundo de los sueños, empatía psíquica y sensibilidad poética.",
    challenge: "La confusión entre imaginación y realidad, la hipersensibilidad y la ansiedad nocturna.",
    mantra: "«Navego la noche de mi alma con serenidad; mi intuición es un faro infalible.»",
    summary: "Tu sendero es el del Guardián del Subconsciente. Descifras los misterios que habitan en la penumbra.",
  },
  19: {
    gift: "Alegría vital contagiosa, calidez humana, éxito consciente, claridad y generosidad de corazón.",
    challenge: "El orgullo herido, la ingenuidad desbordada o la necesidad de ser siempre el centro de admiración.",
    mantra: "«Brillo sin miedo a encandilar y celebro la dicha de existir hoy.»",
    summary: "Tu sendero es el del Hacedor de Luz. Tu energía disuelve la pesadumbre y hace crecer todo a tu alrededor.",
  },
  20: {
    gift: "Conciencia despierta, capacidad de atender al llamado vocacional y perdonar el pasado para renacer.",
    challenge: "La culpa paralizante, la severidad del auto-reproche o posponer la verdadera vocación.",
    mantra: "«Atiendo a la llamada de mi alma; renazco libre de las cargas de ayer.»",
    summary: "Tu sendero es el de la Resurrección Vocacional. Has venido a despertar de tu propio letargo e invitar a otros a despertar.",
  },
  21: {
    gift: "Visión global, maestría integral, cierre gozoso de ciclos y celebración de la danza cósmica.",
    challenge: "El vértigo al completar etapas o la postergación del paso final por no despedirse de lo conocido.",
    mantra: "«Danzo en armonía con el universo; mi camino es sagrado y completo en cada paso.»",
    summary: "Tu sendero es el de la Plenitud Cósmica. Llevas en tu espíritu la madurez de todos los arcanos.",
  },
  22: {
    gift: "Libertad pura, desapego divino, fe absoluta en el vacío y frescura para comenzar de cero.",
    challenge: "La impulsividad inconsciente, la irresponsabilidad o huir del compromiso cotidiano.",
    mantra: "«Salto al abismo con el corazón sereno: el universo siempre me sostiene.»",
    summary: "Tu sendero es el del Peregrino Infinito. Eres el cero y el infinito, la libertad primordial del espíritu.",
  },
};

/**
 * Reduce un número sumando sus dígitos hasta que el resultado esté en el rango de los Arcanos Mayores (1 a 22).
 */
export function reduceTarotNumber(sum: number): number {
  if (sum <= 0) return 1;
  let current = sum;
  while (current > 22) {
    const digits = current
      .toString()
      .split("")
      .map((d) => parseInt(d, 10));
    current = digits.reduce((acc, v) => acc + v, 0);
  }
  return current;
}

/**
 * Para cartas dobles (10 a 22), calcula el Arcano del Alma secundario mediante reducción de sus dos dígitos.
 */
export function calculateSoulNumber(primaryNumber: number): number | undefined {
  if (primaryNumber < 10) return undefined;
  if (primaryNumber === 19) return 1; // 1+9=10 -> 1+0=1 (Tríada Sol - Rueda - Mago)
  if (primaryNumber === 22) return 4; // 2+2=4 (El Loco se ancla en El Emperador)
  const digits = primaryNumber
    .toString()
    .split("")
    .map((d) => parseInt(d, 10));
  return digits.reduce((acc, v) => acc + v, 0);
}

/**
 * Busca la carta del mazo correspondiente al numeral romano del Arcano Mayor
 */
export function findMajorCardByNumeral(numeral: string): TarotCardData {
  const found = DECK.find((c) => c.suit === "major" && c.numeral === numeral);
  if (found) return found;
  // Fallback si no se localiza exactamente
  return DECK[0];
}

/**
 * Valida que día, mes y año correspondan a una fecha real del calendario gregoriano (incluyendo años bisiestos).
 */
export function isValidCalendarDate(
  day: number,
  month: number,
  year: number
): boolean {
  if (
    !Number.isInteger(day) ||
    !Number.isInteger(month) ||
    !Number.isInteger(year) ||
    year < 1900 ||
    year > 2100 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return false;
  }
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

/**
 * Parsea una fecha ISO (YYYY-MM-DD) verificando que exista realmente en el calendario.
 */
export function parseIsoBirthDate(
  dateIso?: string | null
): { day: number; month: number; year: number } | null {
  const match = dateIso ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso.trim()) : null;
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!isValidCalendarDate(day, month, year)) return null;
  return { day, month, year };
}

/**
 * Calcula el perfil completo del Arcano Natal a partir de una fecha de nacimiento
 */
export function calculateTarotBirthProfile(
  day: number,
  month: number,
  year: number
): TarotBirthProfile {
  // Asegurar límites razonables
  const safeDay = Math.min(31, Math.max(1, day));
  const safeMonth = Math.min(12, Math.max(1, month));
  const safeYear = Math.max(1, year);

  // Método clásico Mary K. Greer / Angeles Arrien:
  // Se suman día + mes + año y se reduce teosóficamente hasta <= 22.
  const rawSum = safeDay + safeMonth + safeYear;
  const primaryNumber = reduceTarotNumber(rawSum);
  const primaryNumeral = MAJOR_NUMERALS[primaryNumber] ?? "I";
  const primaryCard = findMajorCardByNumeral(primaryNumeral);

  const soulNumber = calculateSoulNumber(primaryNumber);
  const soulNumeral = soulNumber ? MAJOR_NUMERALS[soulNumber] : undefined;
  const soulCard = soulNumeral ? findMajorCardByNumeral(soulNumeral) : undefined;

  const zodiacSign = getZodiacSignFromDate(safeDay, safeMonth);
  const details = MAJOR_DESCRIPTIONS[primaryNumber] ?? MAJOR_DESCRIPTIONS[1];

  const pad = (n: number) => n.toString().padStart(2, "0");
  const dateIso = `${safeYear}-${pad(safeMonth)}-${pad(safeDay)}`;

  return {
    day: safeDay,
    month: safeMonth,
    year: safeYear,
    dateIso,
    primaryNumber,
    primaryNumeral,
    primaryCard,
    soulNumber,
    soulNumeral,
    soulCard,
    zodiacSign,
    lifeGift: details.gift,
    soulChallenge: details.challenge,
    anchorMantra: details.mantra,
    esotericSummary: details.summary,
  };
}
