/* ============================================================================
   Colección Personal de Cartas · Arcanos Mayores, «Aguas» (Copas) y «Raíces» (Oros)
   ============================================================================ */

export type CardFraming =
  | "square-wide"
  | "square-sheet"
  | "square-inset"
  | "square-tall"
  | "square-compact"
  | "full-bleed";

export interface CardFramingCrop {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  imgScaleClass: string;
}

export const CARD_FRAMING_CROPS: Record<CardFraming, CardFramingCrop> = {
  "square-wide": {
    sx: 0.1748,
    sy: 0.0075,
    sw: 0.6504,
    sh: 0.985,
    imgScaleClass: "scale-x-[1.025] scale-y-[1.015]",
  },
  "square-sheet": {
    sx: 0.1915,
    sy: 0.01,
    sw: 0.617,
    sh: 0.98,
    imgScaleClass: "scale-x-[1.08] scale-y-[1.02]",
  },
  "square-inset": {
    sx: 0.2025,
    sy: 0.0285,
    sw: 0.595,
    sh: 0.943,
    imgScaleClass: "scale-x-[1.12] scale-y-[1.06]",
  },
  "square-tall": {
    sx: 0.2115,
    sy: 0.0075,
    sw: 0.577,
    sh: 0.985,
    imgScaleClass: "scale-x-[1.155] scale-y-[1.015]",
  },
  "square-compact": {
    sx: 0.221,
    sy: 0.0415,
    sw: 0.558,
    sh: 0.917,
    imgScaleClass: "scale-x-[1.195] scale-y-[1.09]",
  },
  "full-bleed": {
    sx: 0,
    sy: 0,
    sw: 1,
    sh: 1,
    imgScaleClass: "scale-[1.015]",
  },
};

export function getCardFramingCrop(framing?: CardFraming): CardFramingCrop {
  if (!framing || !(framing in CARD_FRAMING_CROPS)) {
    return CARD_FRAMING_CROPS["square-sheet"];
  }
  return CARD_FRAMING_CROPS[framing];
}

export type CardArtVariant = "primary" | "alt";

export interface CustomCardOverride {
  cardId: string;
  customName?: string;
  subtitle?: string;
  imageUrl: string;
  framing: CardFraming;
  alternateImageUrl?: string;
  alternateFraming?: CardFraming;
  alternateSubtitle?: string;
  primaryVariantLabel?: string;
  alternateVariantLabel?: string;
  customDescription?: string;
  source: "author-gemini" | "upload" | "drive" | "forged";
  updatedAt?: string;
}

/**
 * Las 38 cartas personalizadas de autor (43 láminas en total contando las 5 variantes alternativas
 * para Tres de Aguas, Ocho de Raíces, El Diablo, La Torre y La Luna), vinculadas directamente a su arcano
 * correspondiente dentro de las 78 cartas del mazo.
 */
export const AUTHOR_GEMINI_CARDS: Record<string, CustomCardOverride> = {
  /* ---------------- Arcanos Mayores (14 cartas · 17 láminas) ---------------- */
  "major-0": {
    cardId: "major-0",
    subtitle: "El salto luminoso",
    imageUrl:
      "/assets/aistudio/Gemini_Generated_Image_755fj4755fj4755f_b93a8acf.webp",
    framing: "square-tall",
    customDescription:
      "Al borde del risco entre islas flotantes y bajo un sol radiante, el joven caminante acorazado alza una rosa blanca acompañado por su perro fiel. Invita a confiar en el comienzo con ligereza y corazón despierto.",
    source: "author-gemini",
  },
  "major-VI": {
    cardId: "major-VI",
    subtitle: "Los Amantes · Pacto alado",
    imageUrl:
      "/assets/aistudio/Gemini_Generated_Image_yh4j9jyh4j9jyh4j_ad017c7e.webp",
    framing: "square-compact",
    customDescription:
      "Bajo las alas doradas del mensajero celeste, dos guardianes en mantos violeta entrelazan sus manos en mitad del sendero. Habla de unión consciente, lealtad elegida y coherencia del corazón.",
    source: "author-gemini",
  },
  "major-VII": {
    cardId: "major-VII",
    subtitle: "Riendas de luz y sombra",
    imageUrl:
      "/assets/aistudio/Gemini_Generated_Image_n4vs5in4vs5in4vs_92bafce8.webp",
    framing: "square-inset",
    customDescription:
      "El auriga acorazado empuña su lanza ígnea y guía a dos lobos —uno de sombra, otro de luz— frente al arco triunfal. La victoria nace cuando integras tus impulsos opuestos en una misma dirección.",
    source: "author-gemini",
  },
  "major-VIII": {
    cardId: "major-VIII",
    subtitle: "Coraje compasivo",
    imageUrl:
      "/assets/aistudio/Gemini_Generated_Image_7knzbi7knzbi7knz_893b42d4.webp",
    framing: "square-wide",
    customDescription:
      "Coronada por el símbolo del infinito, la doncella en armadura plateada acaricia con serenidad la melena del león dorado. El verdadero poder no somete: templa el instinto con presencia y ternura.",
    source: "author-gemini",
  },
  "major-IX": {
    cardId: "major-IX",
    subtitle: "La lámpara en la cumbre",
    imageUrl:
      "/assets/aistudio/Gemini_Generated_Image_ji0ycjji0ycjji0y_47514dff.webp",
    framing: "square-wide",
    customDescription:
      "En la cima nevada bajo el manto estelar, el sabio alza su farol encendido con una estrella de seis puntas. El silencio elegido ilumina exactamente el siguiente paso verdadero.",
    source: "author-gemini",
  },
  "major-X": {
    cardId: "major-X",
    subtitle: "Eje del destino",
    imageUrl:
      "/assets/aistudio/Gemini_Generated_Image_vl1xddvl1xddvl1x_e7f9f18f.webp",
    framing: "square-inset",
    customDescription:
      "Custodiada por guardianes alados en el cosmos profundo, la gran rueda dorada gira con sus signos sagrados. Todo cambia de estación: habita el centro sereno mientras el ciclo se renueva.",
    source: "author-gemini",
  },
  "major-XII": {
    cardId: "major-XII",
    subtitle: "Visión invertida",
    imageUrl:
      "/assets/aistudio/Gemini_Generated_Image_m347c5m347c5m347_089d36eb.webp",
    framing: "square-inset",
    customDescription:
      "Suspendido de una rama ancestral frente al crepúsculo montañoso, el caballero reposa envuelto en un halo dorado. Detener la prisa y mirar desde otro ángulo revela lo que antes permanecía oculto.",
    source: "author-gemini",
  },
  "major-XIII": {
    cardId: "major-XIII",
    subtitle: "Cosecha y brote dorado",
    imageUrl:
      "/assets/aistudio/Gemini_Generated_Image_l7lc93l7lc93l7lc_10c32de5.webp",
    framing: "square-compact",
    customDescription:
      "El jinete de armadura áurea porta su guadaña violeta mientras de la tierra agrietada emerge un brote luminoso ante quien se inclina con respeto. Lo que concluye despeja el suelo para una vida nueva.",
    source: "author-gemini",
  },
  "major-XV": {
    cardId: "major-XV",
    subtitle: "I · Trono del hechizo",
    imageUrl:
      "/assets/aistudio/Gemini_Generated_Image_2i6p492i6p492i6p_cd6679ec.webp",
    framing: "square-sheet",
    alternateImageUrl:
      "/assets/aistudio/Gemini_Generated_Image_hy8g73hy8g73hy8g_dd58bfb6.webp",
    alternateFraming: "square-compact",
    alternateSubtitle: "II · Relámpago de sombra",
    primaryVariantLabel: "I · Espiral áurea",
    alternateVariantLabel: "II · Relámpago púrpura",
    customDescription:
      "Sobre el pedestal oscuro, la figura cornuda muestra el hipnotismo del deseo y el oro mientras las cadenas permanecen sueltas. Reconocer qué te ata por costumbre o fascinación te devuelve la llave.",
    source: "author-gemini",
  },
  "major-XVI": {
    cardId: "major-XVI",
    subtitle: "I · Corona quebrada",
    imageUrl:
      "/assets/aistudio/Gemini_Generated_Image_iq09jsiq09jsiq09_f93c4427.webp",
    framing: "square-inset",
    alternateImageUrl:
      "/assets/aistudio/Gemini_Generated_Image_luy0tlluy0tlluy0_471fda89.webp",
    alternateFraming: "square-tall",
    alternateSubtitle: "II · Fulgor en la tormenta",
    primaryVariantLabel: "I · Rayo celeste",
    alternateVariantLabel: "II · Fulgor dorado",
    customDescription:
      "El relámpago celeste parte la cumbre amurallada y derriba toda coraza que ya no se sostenía en verdad. Tras el estruendo inicial llega el aire limpio de la autenticidad.",
    source: "author-gemini",
  },
  "major-XVII": {
    cardId: "major-XVII",
    subtitle: "Manantial bajo el lucero",
    imageUrl:
      "/assets/aistudio/Gemini_Generated_Image_ze27g9ze27g9ze27_bd4ecc21.webp",
    framing: "square-tall",
    customDescription:
      "Arrodillada en aguas cristalinas al pie de las montañas doradas, la doncella vierte su ánfora bajo el gran lucero de ocho puntas. Tiempo de sanación serena, fe renovada e inspiración transparente.",
    source: "author-gemini",
  },
  "major-XVIII": {
    cardId: "major-XVIII",
    subtitle: "I · Espejo de marea",
    imageUrl:
      "/assets/aistudio/Gemini_Generated_Image_m40fcnm40fcnm40f_8116996c.webp",
    framing: "square-sheet",
    alternateImageUrl:
      "/assets/aistudio/Gemini_Generated_Image_4bbysl4bbysl4bby_167a66d5.webp",
    alternateFraming: "square-inset",
    alternateSubtitle: "II · Niebla del creciente",
    primaryVariantLabel: "I · Rostro lunar",
    alternateVariantLabel: "II · Creciente de bruma",
    customDescription:
      "Entre las dos torres de piedra y el canto de los lobos, las aguas profundas despiertan símbolos antiguos bajo el plenilunio. Escucha los sueños y atraviesa la bruma guiado por tu intuición.",
    source: "author-gemini",
  },
  "major-XX": {
    cardId: "major-XX",
    subtitle: "Trompeta del despertar",
    imageUrl:
      "/assets/aistudio/Gemini_Generated_Image_6fgbn16fgbn16fgb_0de44b13.webp",
    framing: "square-sheet",
    customDescription:
      "Sobre las cumbres nevadas resuena el clarín de fuego dorado y quienes aguardaban se alzan hacia la claridad. Es la llamada vocacional que perdona el pasado y despierta tu propósito real.",
    source: "author-gemini",
  },
  "major-XXI": {
    cardId: "major-XXI",
    subtitle: "Corona de plenitud",
    imageUrl:
      "/assets/aistudio/Gemini_Generated_Image_el4te7el4te7el4t_f4fcdd66.webp",
    framing: "square-wide",
    customDescription:
      "En el corazón de la guirnalda de laurel escoltada por las cuatro criaturas aladas, la figura coronada danza sosteniendo los dos cetros de luz. Culminación armónica, integración total y nuevo horizonte.",
    source: "author-gemini",
  },

  /* ---------------- Palo de Aguas · Copas (11 cartas · 12 láminas) ---------------- */
  "copas-A": {
    cardId: "copas-A",
    customName: "As de Aguas",
    subtitle: "Manantial primordial",
    imageUrl: "/assets/aistudio/7684337088902478765_d57feaad.webp",
    framing: "square-wide",
    customDescription:
      "Del fondo del templo sumergido emerge un cáliz de oro vivo coronado por una paloma blanca. Es el nacimiento puro de una emoción verdadera que desborda y renueva el alma.",
    source: "author-gemini",
  },
  "copas-II": {
    cardId: "copas-II",
    customName: "Dos de Aguas",
    subtitle: "Alianza bajo el mar",
    imageUrl: "/assets/aistudio/1123084464354047224_e1450a7d.webp",
    framing: "square-wide",
    customDescription:
      "Dos guardianas marinas alzan sus cálices frente a frente bajo haces de sol submarino, entrelazando un caduceo luminoso. Habla de reciprocidad, pacto sincero y reconocimiento mutuo.",
    source: "author-gemini",
  },
  "copas-III": {
    cardId: "copas-III",
    customName: "Tres de Aguas",
    subtitle: "I · Alegría compartida",
    imageUrl: "/assets/aistudio/2844679226875557020_a0097492.webp",
    framing: "square-wide",
    alternateImageUrl: "/assets/aistudio/9563202277136331839_41447cd4.webp",
    alternateFraming: "square-wide",
    alternateSubtitle: "II · Brindis coralino",
    primaryVariantLabel: "I · Alegría",
    alternateVariantLabel: "II · Coralina",
    customDescription:
      "El brindis coralino eleva espirales de luz hacia la superficie. Celebra la tribu del corazón, la amistad que sostiene y la gratitud compartida tras la travesía.",
    source: "author-gemini",
  },
  "copas-IV": {
    cardId: "copas-IV",
    customName: "Cuatro de Aguas",
    subtitle: "Reflexión abisal",
    imageUrl: "/assets/aistudio/4198430120068167493_2d0d7d23.webp",
    framing: "square-tall",
    customDescription:
      "En la quietud azul del arrecife, la mirada se recoge hacia dentro antes de aceptar una nueva copa. Invita a escuchar el silencio interior sin cerrarse a los dones que llegan.",
    source: "author-gemini",
  },
  "copas-V": {
    cardId: "copas-V",
    customName: "Cinco de Aguas",
    subtitle: "Tránsito sagrado",
    imageUrl: "/assets/aistudio/8575584081081095063_76526c89.webp",
    framing: "square-sheet",
    customDescription:
      "Arrodillada con su tridente junto a dos copas derramadas, la guerrera aún conserva dos cálices intactos iluminados en lo alto y un pórtico abierto al fondo. Honra el duelo y recuerda lo que permanece vivo.",
    source: "author-gemini",
  },
  "copas-VI": {
    cardId: "copas-VI",
    customName: "Seis de Aguas",
    subtitle: "Inocencia y memoria",
    imageUrl: "/assets/aistudio/6556300383647654816_92c13809.webp",
    framing: "square-compact",
    customDescription:
      "El regalo sencillo que brota de las raíces emocionales más tiernas. Reencuentro con la dulzura original, la infancia luminosa y la bondad sin cálculo.",
    source: "author-gemini",
  },
  "copas-VII": {
    cardId: "copas-VII",
    customName: "Siete de Aguas",
    subtitle: "Espejismos y opciones",
    imageUrl: "/assets/aistudio/13532341135202049485_82735e06.webp",
    framing: "square-compact",
    customDescription:
      "Siete visiones flotan en las corrientes del deseo. Pide discernir con el corazón despierto qué sueño tiene raíz real y cuál es solo espuma brillante.",
    source: "author-gemini",
  },
  "copas-VIII": {
    cardId: "copas-VIII",
    customName: "Ocho de Aguas",
    subtitle: "Búsqueda interior",
    imageUrl: "/assets/aistudio/17892111693855096469_114f6653.webp",
    framing: "square-compact",
    customDescription:
      "Dejar atrás lo conocido cuando ya cumplió su marea para ascender hacia aguas más verdaderas. Valentía serena de quien escucha una llamada mayor.",
    source: "author-gemini",
  },
  "copas-IX": {
    cardId: "copas-IX",
    customName: "Nueve de Aguas",
    subtitle: "Satisfacción plena",
    imageUrl: "/assets/aistudio/13060720824166423393_0db9737a.webp",
    framing: "square-inset",
    customDescription:
      "Plenitud emocional conquistada desde dentro. Las copas alineadas resplandecen como faros: es tiempo de agradecer, habitar el gozo y confiar en tu propia abundancia afectiva.",
    source: "author-gemini",
  },
  "copas-S": {
    cardId: "copas-S",
    customName: "Guardián de Aguas",
    subtitle: "Paje de la intuición",
    imageUrl: "/assets/aistudio/17955452236215566985_6188666e.webp",
    framing: "square-compact",
    customDescription:
      "Custodio joven de las mareas sutiles. Trae noticias del corazón, inspiración poética naciente y una sensibilidad limpia dispuesta a aprender.",
    source: "author-gemini",
  },
  "copas-C": {
    cardId: "copas-C",
    customName: "Exploradora de Aguas",
    subtitle: "Caballero de las mareas",
    imageUrl: "/assets/aistudio/3181001604174704585_0af55841.webp",
    framing: "square-sheet",
    customDescription:
      "Cabalgando un hipocampo acorazado entre columnas sumergidas, alza un cáliz llameante bajo el océano. Es el impulso romántico, creativo y valiente que avanza guiado por la intuición.",
    source: "author-gemini",
  },

  /* ---------------- Palo de Raíces · Oros (13 cartas · 14 láminas) ---------------- */
  "oros-A": {
    cardId: "oros-A",
    customName: "As de Raíces",
    subtitle: "Semilla de oro vivo",
    imageUrl: "/assets/aistudio/1763908331123_935f70f0.webp",
    framing: "square-tall",
    customDescription:
      "De la tierra fértil entrelazada de raíces brota una mano firme que alza la moneda primordial con un germen luminoso frente a trigales dorados y cumbres al amanecer. Anuncia un comienzo concreto, próspero y lleno de vida real.",
    source: "author-gemini",
  },
  "oros-II": {
    cardId: "oros-II",
    customName: "Dos de Raíces",
    subtitle: "Danza del equilibrio",
    imageUrl: "/assets/aistudio/1763908337458_6f3c93da.webp",
    framing: "square-compact",
    customDescription:
      "En el claro del bosque y junto a la azada y el grano recién cosechado, una joven guardiana mantiene en movimiento dos sellos dorados —espiga y creciente— unidos por un aro de luz. Invita a sostener tus prioridades con flexibilidad y ritmo sereno.",
    source: "author-gemini",
  },
  "oros-III": {
    cardId: "oros-III",
    customName: "Tres de Raíces",
    subtitle: "Alianza de artesanos",
    imageUrl: "/assets/aistudio/1763908433232_fc613d82.webp",
    framing: "square-tall",
    customDescription:
      "Alrededor de un altar de piedra labrada en el bosque soleado, tres jóvenes maestros unen pergamino, cincel y luz esmeralda dentro de un círculo de sellos áureos. Celebra la obra bien hecha en equipo, donde cada talento engrandece al conjunto.",
    source: "author-gemini",
  },
  "oros-IV": {
    cardId: "oros-IV",
    customName: "Cuatro de Raíces",
    subtitle: "Custodio del tronco antiguo",
    imageUrl: "/assets/aistudio/1763908519170_c6e940ad.webp",
    framing: "square-tall",
    customDescription:
      "Al pie de un árbol colosal marcado con runas de luz, el guardián de armadura de madera y bronce resguarda una esfera dorada contra su pecho flanqueado por cuatro sellos firmes. Habla de proteger tu base material sin cerrarte al fluir de la vida.",
    source: "author-gemini",
  },
  "oros-V": {
    cardId: "oros-V",
    customName: "Cinco de Raíces",
    subtitle: "Umbral en la intemperie",
    imageUrl: "/assets/aistudio/1763908603157_21cb09a4.webp",
    framing: "square-wide",
    customDescription:
      "Bajo el plenilunio invernal y el bosque desnudo, dos caminantes exhaustos avanzan sin advertir el arco de piedra donde brillan cinco sellos de pan, abrigo y fuego, mientras una mano luminosa les señala el refugio. Recuerda que la ayuda está cerca si te permites pedirla.",
    source: "author-gemini",
  },
  "oros-VI": {
    cardId: "oros-VI",
    customName: "Seis de Raíces",
    subtitle: "Balanza de generosidad",
    imageUrl: "/assets/aistudio/1763909646970_cfce1a8e.webp",
    framing: "square-tall",
    customDescription:
      "Sobre la tarima del bosque y rodeado de cestos rebosantes de frutos y espigas, el caballero de manto carmesí sostiene la balanza justa y comparte monedas de luz con quien extiende las manos. Armonía entre dar con nobleza y saber recibir con dignidad.",
    source: "author-gemini",
  },
  "oros-VIII": {
    cardId: "oros-VIII",
    customName: "Ocho de Raíces",
    subtitle: "I · Taller del ventanal",
    imageUrl: "/assets/aistudio/1763910187525_67f814ff.webp",
    framing: "square-sheet",
    alternateImageUrl: "/assets/aistudio/1763909808627_6898960a.webp",
    alternateFraming: "full-bleed",
    alternateSubtitle: "II · Taller del bosque",
    primaryVariantLabel: "I · Ventanal",
    alternateVariantLabel: "II · Bosque",
    customDescription:
      "Bañado por la luz dorada que entra al taller, el joven orfebre cincela con pulso paciente cada medallón sagrado sobre su banco de madera. Es la maestría silenciosa que nace del oficio diario, el detalle cuidado y el amor por lo que construyes.",
    source: "author-gemini",
  },
  "oros-IX": {
    cardId: "oros-IX",
    customName: "Nueve de Raíces",
    subtitle: "Jardín de abundancia propia",
    imageUrl: "/assets/aistudio/1763910515927_c811f0ae.webp",
    framing: "square-wide",
    customDescription:
      "En su vergel florido junto a la cabaña encendida y un ciervo manso en reposo, la guardiana alza su cáliz dorado bajo nueve medallones que cuelgan de los manzanos. Celebra la independencia conquistada, la serenidad fértil y el disfrute merecido de tu cosecha.",
    source: "author-gemini",
  },
  "oros-X": {
    cardId: "oros-X",
    customName: "Diez de Raíces",
    subtitle: "Legado del gran árbol",
    imageUrl: "/assets/aistudio/10897751453696346204_878ae498.webp",
    framing: "square-inset",
    customDescription:
      "Bajo el roble ancestral, generaciones enteras se reúnen rodeadas de diez sellos dorados de tierra y cosecha. Representa hogar firme, linaje vivo y prosperidad que trasciende el tiempo.",
    source: "author-gemini",
  },
  "oros-S": {
    cardId: "oros-S",
    customName: "Guardián de Raíces",
    subtitle: "Semilla y propósito",
    imageUrl: "/assets/aistudio/12888102679911195733_2ccf1d1e.webp",
    framing: "square-sheet",
    customDescription:
      "El aprendiz del bosque que observa con reverencia el germen dorado entre sus manos. Estudio paciente, dedicación artesanal y promesa de fruto duradero.",
    source: "author-gemini",
  },
  "oros-C": {
    cardId: "oros-C",
    customName: "Explorador de Raíces",
    subtitle: "Senda del bosque antiguo",
    imageUrl: "/assets/aistudio/12088737530856193028_7d75afa2.webp",
    framing: "square-inset",
    customDescription:
      "Sobre un corcel negro coronado con astas de ciervo, la jinete abre camino al amanecer alzando el disco solar del norte. Constancia inquebrantable, rumbo firme y lealtad al propósito.",
    source: "author-gemini",
  },
  "oros-Q": {
    cardId: "oros-Q",
    customName: "Sanadora de Raíces",
    subtitle: "Reina de la tierra fértil",
    imageUrl: "/assets/aistudio/2862508538318178404_a8120890.webp",
    framing: "full-bleed",
    customDescription:
      "Soberana serena de los bosques vivos: nutre el cuerpo, cuida el jardín material y convierte la paciencia cotidiana en refugio abundante para todos.",
    source: "author-gemini",
  },
  "oros-K": {
    cardId: "oros-K",
    customName: "Sabio de Raíces",
    subtitle: "Rey del roble y la piedra",
    imageUrl: "/assets/aistudio/17066371153395364304_df231b4f.webp",
    framing: "square-tall",
    customDescription:
      "Maestría terrenal madura y generosa. Quien conoce los ciclos de la semilla y la roca construye con templanza un reino próspero y estable.",
    source: "author-gemini",
  },
};

export const AUTHOR_CARD_IDS = Object.keys(AUTHOR_GEMINI_CARDS);

export const AUTHOR_VARIANT_CARD_IDS = AUTHOR_CARD_IDS.filter((id) =>
  Boolean(AUTHOR_GEMINI_CARDS[id]?.alternateImageUrl)
);

export const TOTAL_AUTHOR_ILLUSTRATIONS = AUTHOR_CARD_IDS.reduce(
  (sum, id) => sum + (AUTHOR_GEMINI_CARDS[id]?.alternateImageUrl ? 2 : 1),
  0
);

export function resolveAuthorCardOverride(
  cardId: string,
  activeVariants: Record<string, CardArtVariant> = {}
): CustomCardOverride | undefined {
  const base = AUTHOR_GEMINI_CARDS[cardId];
  if (!base) return undefined;
  if (activeVariants[cardId] === "alt" && base.alternateImageUrl) {
    return {
      ...base,
      imageUrl: base.alternateImageUrl,
      framing: base.alternateFraming ?? base.framing,
      subtitle: base.alternateSubtitle ?? base.subtitle,
    };
  }
  return base;
}

export function buildMergedCustomOverrides(
  activeVariants: Record<string, CardArtVariant> = {},
  userOverrides: Record<string, CustomCardOverride> = {}
): Record<string, CustomCardOverride> {
  const merged: Record<string, CustomCardOverride> = {};
  for (const id of AUTHOR_CARD_IDS) {
    const resolved = resolveAuthorCardOverride(id, activeVariants);
    if (resolved) {
      merged[id] = resolved;
    }
  }
  for (const [id, ov] of Object.entries(userOverrides)) {
    merged[id] = ov;
  }
  return merged;
}
