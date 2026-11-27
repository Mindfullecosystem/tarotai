/* ============================================================================
   Colección Personal de Cartas · Arcanos Mayores (22), «Agua» (Copas - 14), «Fuego» (Bastos - 14), «Tierra» (Oros - 14) y «Viento» (Espadas - 14) · 78 cartas / 86 láminas (100% Completo)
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
 * Las cartas personalizadas de autor con ilustraciones originales vinculadas directamente
 * a su arcano correspondiente dentro de las 78 cartas del mazo sagrado (Arcanos Mayores, Agua, Fuego, Tierra y Viento).
 */
export const AUTHOR_GEMINI_CARDS: Record<string, CustomCardOverride> = {
  /* ---------------- Arcanos Mayores (22 cartas · 25 láminas) · 100% Completo ---------------- */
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
  "major-I": {
    cardId: "major-I",
    customName: "El Mago",
    subtitle: "Arquitecto de los cuatro reinos",
    imageUrl: "/assets/aistudio/major_el_mago.webp",
    framing: "full-bleed",
    customDescription:
      "Frente al altar de piedra donde reposan los cuatro elementos de la creación —el cáliz de aguas, la espada de vientos, la vara de fuegos y el pentáculo de luces—, el sabio alza su cetro coronado por el lemniscata. Capacidad absoluta de manifestar lo sagrado en la materia.",
    source: "author-gemini",
  },
  "major-II": {
    cardId: "major-II",
    customName: "La Papisa",
    subtitle: "Sacerdotisa del velo estelar",
    imageUrl: "/assets/aistudio/major_la_papisa.webp",
    framing: "full-bleed",
    customDescription:
      "Entronizada entre las columnas del templo con el libro sagrado sobre su regazo y el creciente lunar a sus pies. Silencio iniciático, intuición profunda y custodia de los misterios invisibles.",
    source: "author-gemini",
  },
  "major-III": {
    cardId: "major-III",
    customName: "La Emperatriz",
    subtitle: "Soberana de la vida naciente",
    imageUrl: "/assets/aistudio/major_la_emperatriz.webp",
    framing: "full-bleed",
    customDescription:
      "Coronada de doce estrellas sobre su trono esculpido en oro y rodeada de trigales maduros y bosques exuberantes. Encarna la fertilidad, la creación generosa y el poder nutridor de la naturaleza.",
    source: "author-gemini",
  },
  "major-IV": {
    cardId: "major-IV",
    customName: "El Emperador",
    subtitle: "Trono de orden y firmeza",
    imageUrl: "/assets/aistudio/major_el_emperador.webp",
    framing: "full-bleed",
    customDescription:
      "En su trono tallado con carneros sagrados bajo el cielo crepuscular de las montañas, el monarca sostiene el orbe y el cetro con mirada inquebrantable. Estructura, soberanía justa y cimientos sólidos para el reino.",
    source: "author-gemini",
  },
  "major-V": {
    cardId: "major-V",
    customName: "El Hierofante",
    subtitle: "Puente de la sabiduría antigua",
    imageUrl: "/assets/aistudio/major_el_hierofante.webp",
    framing: "full-bleed",
    customDescription:
      "Sentado entre las columnas de piedra del templo ancestral bajo volutas de incienso y candelabros encendidos, el pontífice alza la mano en bendición y sostiene la cruz triple mientras dos llaves doradas reposan al pie del altar. Encarna la transmisión sagrada del conocimiento, el mentor fiel y el puente ético entre tradición y espíritu.",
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
  "major-XI": {
    cardId: "major-XI",
    customName: "La Justicia",
    subtitle: "Balanza y espada de verdad",
    imageUrl: "/assets/aistudio/major_la_justicia.webp",
    framing: "full-bleed",
    customDescription:
      "Coronada frente al arco luminoso del atardecer entre cortinajes púrpura y carmesí, la soberana acorazada en oro sostiene erguida la espada de la verdad en su diestra y la balanza equilibrada en su izquierda. Señala claridad ética, coherencia entre intención y acto y restitución justa.",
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
  "major-XIV": {
    cardId: "major-XIV",
    customName: "La Templanza",
    subtitle: "Alquimia del flujo sereno",
    imageUrl: "/assets/aistudio/major_la_templanza.webp",
    framing: "full-bleed",
    customDescription:
      "El ángel alado con halo solar y manto púrpura vierte las aguas vivas entre dos cálices dorados, manteniendo un pie en el manantial y otro en la hierba sagrada mientras el sendero asciende hacia el amanecer. Armonía de opuestos, sanación paciente y transmutación sagrada del alma.",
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
  "major-XIX": {
    cardId: "major-XIX",
    customName: "El Sol",
    subtitle: "Radiación y despertar sagrado",
    imageUrl: "/assets/aistudio/major_el_sol.webp",
    framing: "full-bleed",
    customDescription:
      "Bajo la sonrisa cósmica del gran sol de oro, dos jóvenes almas vestidas con armadura cabalgan un corcel blanco entre girasoles sagrados y pirámides ancestrales. Plenitud radiante, claridad absoluta y victoria luminosa de la conciencia.",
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

  /* ---------------- Palo de Agua · Copas (14 cartas · 18 láminas) · 100% Completo ---------------- */
  "copas-A": {
    cardId: "copas-A",
    customName: "As de Agua",
    subtitle: "Manantial primordial",
    imageUrl: "/assets/aistudio/7684337088902478765_d57feaad.webp",
    framing: "square-wide",
    customDescription:
      "Del fondo del templo sumergido emerge un cáliz de oro vivo coronado por una paloma blanca. Es el nacimiento puro de una emoción verdadera que desborda y renueva el alma.",
    source: "author-gemini",
  },
  "copas-II": {
    cardId: "copas-II",
    customName: "Dos de Agua",
    subtitle: "I · Alianza bajo el mar",
    imageUrl: "/assets/aistudio/1123084464354047224_e1450a7d.webp",
    framing: "square-wide",
    alternateImageUrl: "/assets/aistudio/copas_dos_de_aguas_alt.webp",
    alternateFraming: "full-bleed",
    alternateSubtitle: "II · Templo sumergido del caduceo",
    primaryVariantLabel: "I · Manantial",
    alternateVariantLabel: "II · Templo Sagrado",
    customDescription:
      "Dos guardianas marinas alzan sus cálices frente a frente bajo haces de sol submarino, entrelazando un caduceo luminoso. Habla de reciprocidad, pacto sincero y reconocimiento mutuo.",
    source: "author-gemini",
  },
  "copas-III": {
    cardId: "copas-III",
    customName: "Tres de Agua",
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
    customName: "Cuatro de Agua",
    subtitle: "Reflexión abisal",
    imageUrl: "/assets/aistudio/4198430120068167493_2d0d7d23.webp",
    framing: "square-tall",
    customDescription:
      "En la quietud azul del arrecife, la mirada se recoge hacia dentro antes de aceptar una nueva copa. Invita a escuchar el silencio interior sin cerrarse a los dones que llegan.",
    source: "author-gemini",
  },
  "copas-V": {
    cardId: "copas-V",
    customName: "Cinco de Agua",
    subtitle: "Tránsito sagrado",
    imageUrl: "/assets/aistudio/8575584081081095063_76526c89.webp",
    framing: "square-sheet",
    customDescription:
      "Arrodillada con su tridente junto a dos copas derramadas, la guerrera aún conserva dos cálices intactos iluminados en lo alto y un pórtico abierto al fondo. Honra el duelo y recuerda lo que permanece vivo.",
    source: "author-gemini",
  },
  "copas-VI": {
    cardId: "copas-VI",
    customName: "Seis de Agua",
    subtitle: "Inocencia y memoria",
    imageUrl: "/assets/aistudio/6556300383647654816_92c13809.webp",
    framing: "square-compact",
    customDescription:
      "El regalo sencillo que brota de las raíces emocionales más tiernas. Reencuentro con la dulzura original, la infancia luminosa y la bondad sin cálculo.",
    source: "author-gemini",
  },
  "copas-VII": {
    cardId: "copas-VII",
    customName: "Siete de Agua",
    subtitle: "Espejismos y opciones",
    imageUrl: "/assets/aistudio/13532341135202049485_82735e06.webp",
    framing: "square-compact",
    customDescription:
      "Siete visiones flotan en las corrientes del deseo. Pide discernir con el corazón despierto qué sueño tiene raíz real y cuál es solo espuma brillante.",
    source: "author-gemini",
  },
  "copas-VIII": {
    cardId: "copas-VIII",
    customName: "Ocho de Agua",
    subtitle: "Búsqueda interior",
    imageUrl: "/assets/aistudio/17892111693855096469_114f6653.webp",
    framing: "square-compact",
    customDescription:
      "Dejar atrás lo conocido cuando ya cumplió su marea para ascender hacia aguas más verdaderas. Valentía serena de quien escucha una llamada mayor.",
    source: "author-gemini",
  },
  "copas-IX": {
    cardId: "copas-IX",
    customName: "Nueve de Agua",
    subtitle: "I · Santuario de satisfacción",
    imageUrl: "/assets/aistudio/13060720824166423393_0db9737a.webp",
    framing: "square-inset",
    alternateImageUrl: "/assets/aistudio/copas_nueve_de_aguas_alt.webp",
    alternateFraming: "full-bleed",
    alternateSubtitle: "II · Soberana del trono coralino",
    primaryVariantLabel: "I · Santuario",
    alternateVariantLabel: "II · Trono Coralino",
    customDescription:
      "Plenitud emocional conquistada desde dentro. En su trono sagrado rodeada por el arco de cálices dorados y seres marinos benévolos, encarna la calma profunda y el gozo de habitar tu propia abundancia.",
    source: "author-gemini",
  },
  "copas-X": {
    cardId: "copas-X",
    customName: "Diez de Agua",
    subtitle: "Arcoíris del hogar sagrado",
    imageUrl: "/assets/aistudio/copas_diez_de_aguas.webp",
    framing: "square-inset",
    customDescription:
      "Bajo el arcoíris celestial donde resplandecen diez copas de oro, la familia de sirenas y tritones se abraza en armonía perfecta rodeada por peces y caballitos de mar. Bendición de plenitud afectiva, dicha compartida y comunión emocional total.",
    source: "author-gemini",
  },
  "copas-S": {
    cardId: "copas-S",
    customName: "Guardián de Agua",
    subtitle: "I · Mareas sutiles",
    imageUrl: "/assets/aistudio/17955452236215566985_6188666e.webp",
    framing: "square-compact",
    alternateImageUrl: "/assets/aistudio/copas_guardian_de_aguas_alt.webp",
    alternateFraming: "full-bleed",
    alternateSubtitle: "II · Mensajero del cáliz radiante",
    primaryVariantLabel: "I · Mareas",
    alternateVariantLabel: "II · Templo Abisal",
    customDescription:
      "El joven custodio de las aguas profundas sostiene el cáliz áureo bendecido por medusas celestes y peces de luz. Trae noticias de sincero afecto, despertar intuitivo e inspiración artística pura.",
    source: "author-gemini",
  },
  "copas-C": {
    cardId: "copas-C",
    customName: "Exploradora de Agua",
    subtitle: "Caballero de las mareas",
    imageUrl: "/assets/aistudio/3181001604174704585_0af55841.webp",
    framing: "square-sheet",
    customDescription:
      "Cabalgando un hipocampo acorazado entre columnas sumergidas, alza un cáliz llameante bajo el océano. Es el impulso romántico, creativo y valiente que avanza guiado por la intuición.",
    source: "author-gemini",
  },
  "copas-Q": {
    cardId: "copas-Q",
    customName: "Reina de Agua",
    subtitle: "Soberana del corazón sereno",
    imageUrl: "/assets/aistudio/copas_reina_de_aguas.webp",
    framing: "full-bleed",
    customDescription:
      "Entronizada en el lecho marino entre corales vivos y escoltada por caballitos de mar y un delfín sagrado, la reina de cabellos celestes sostiene el cáliz primordial de la empatía. Intuición suprema, sabiduría emocional y amor incondicional.",
    source: "author-gemini",
  },
  "copas-K": {
    cardId: "copas-K",
    customName: "Rey de Agua",
    subtitle: "Soberano de las mareas profundas",
    imageUrl: "/assets/aistudio/copas_rey_de_aguas.webp",
    framing: "full-bleed",
    customDescription:
      "El monarca de las profundidades marinas reposa en su trono de piedra ancestral coronado y empuñando el tridente sagrado, mientras alza el cáliz de la compasión templada escoltado por delfines y peces de oro. Dominio emocional supremo, madurez afectiva y calma protectora.",
    source: "author-gemini",
  },

  /* ---------------- Palo de Fuego · Bastos (14 cartas · 14 láminas) · 100% Completo ---------------- */
  "bastos-A": {
    cardId: "bastos-A",
    customName: "As de Fuego",
    subtitle: "Chispa primordial del volcán",
    imageUrl: "/assets/aistudio/bastos_as_de_fuegos.webp",
    framing: "full-bleed",
    customDescription:
      "Un brazo acorazado empuña con fuerza soberana el báculo de roca volcánica del que brotan lenguas de fuego inextinguible sobre un valle de lava y volcanes en erupción. Encarna el impulso vital puro, la pasión creadora, la fuerza de voluntad y el arranque indómito que enciende todo nuevo proyecto.",
    source: "author-gemini",
  },
  "bastos-II": {
    cardId: "bastos-II",
    customName: "Dos de Fuego",
    subtitle: "Visión desde el risco ardiente",
    imageUrl: "/assets/aistudio/bastos_dos_de_fuegos.webp",
    framing: "full-bleed",
    customDescription:
      "Desde la cima rocosa que domina el territorio volcánico y los cauces de lava, el sabio encapuchado sostiene el báculo llameante junto a una antorcha gemela, oteando el horizonte hacia nuevas conquistas. Simboliza la planificación audaz, la visión de futuro, el coraje para expandir tus dominios y el dominio sobre tu propio poder.",
    source: "author-gemini",
  },
  "bastos-III": {
    cardId: "bastos-III",
    customName: "Tres de Fuego",
    subtitle: "Los barcos de fuego en camino",
    imageUrl: "/assets/aistudio/bastos_tres_de_fuegos.webp",
    framing: "full-bleed",
    customDescription:
      "De espaldas sobre el promontorio y envuelto en su capa escarlata, el explorador contempla los tres báculos coronados por llamas vivas mientras observa a lo lejos los tres picos volcánicos. Representa el avance firme, la recompensa de los primeros pasos que comienzan a manifestarse y la confianza en que tus empresas darán fruto glorioso.",
    source: "author-gemini",
  },
  "bastos-IV": {
    cardId: "bastos-IV",
    customName: "Cuatro de Fuego",
    subtitle: "Alianza y celebración del fuego sagrado",
    imageUrl: "/assets/aistudio/bastos_cuatro_de_fuegos.webp",
    framing: "full-bleed",
    customDescription:
      "Un pueblo reunido celebra con júbilo alzando antorchas y brazos abiertos bajo un colosal arco triunfal tejido con llamas vivas y cuatro columnas de piedra volcánica. Es la carta de la armonía, la celebración comunitaria, el hogar bendecido por el fuego, la victoria compartida y la alegría plena tras el esfuerzo cumplido.",
    source: "author-gemini",
  },
  "bastos-V": {
    cardId: "bastos-V",
    customName: "Cinco de Fuego",
    subtitle: "Danza de los guerreros de magma",
    imageUrl: "/assets/aistudio/bastos_cinco_de_fuegos.webp",
    framing: "full-bleed",
    customDescription:
      "Cinco guerreros de obsidiana viva y venas de magma colisionan en un combate sagrado empuñando báculos ígneos entre humo volcánico y chispas ardientes. Simboliza la competencia constructiva, los desafíos que despiertan tu fuerza interior, la fricción creadora y la prueba de fuego que templa el espíritu.",
    source: "author-gemini",
  },
  "bastos-VI": {
    cardId: "bastos-VI",
    customName: "Seis de Fuego",
    subtitle: "La procesión del león ardiente",
    imageUrl: "/assets/aistudio/bastos_seis_de_fuegos.webp",
    framing: "full-bleed",
    customDescription:
      "Un caballero acorazado avanza montado sobre un imponente león de roca volcánica y melena de fuego, alzando victorioso un báculo coronado por la corona de laurel en llamas ante el júbilo de su pueblo. Representa el triunfo merecido, el reconocimiento público, el orgullo noble y el liderazgo victorioso.",
    source: "author-gemini",
  },
  "bastos-VII": {
    cardId: "bastos-VII",
    customName: "Siete de Fuego",
    subtitle: "Defensa del bastión elevado",
    imageUrl: "/assets/aistudio/bastos_siete_de_fuegos.webp",
    framing: "full-bleed",
    customDescription:
      "Desde la cima de un risco que domina los ríos de lava y volcanes en erupción, un valiente guerrero empuña su lanza llameante manteniendo su posición frente a seis antorchas rivales que intentan alcanzar la cumbre. Encarna la firmeza inquebrantable, la defensa valerosa de tus convicciones, la ventaja moral y el coraje frente a la adversidad.",
    source: "author-gemini",
  },
  "bastos-VIII": {
    cardId: "bastos-VIII",
    customName: "Ocho de Fuego",
    subtitle: "Flechas de fuego en el cielo",
    imageUrl: "/assets/aistudio/bastos_ocho_de_fuegos.webp",
    framing: "full-bleed",
    customDescription:
      "Ocho báculos ardientes surcan el cielo volcánico a gran velocidad como meteoros encendidos sobre el cauce de lava dorada hacia su destino inminente. Anuncia noticias fulgurantes, aceleración de los acontecimientos, viajes rápidos, claridad repentina y proyectos que toman un impulso imparable.",
    source: "author-gemini",
  },
  "bastos-IX": {
    cardId: "bastos-IX",
    customName: "Nueve de Fuego",
    subtitle: "Resistencia en las cenizas ardientes",
    imageUrl: "/assets/aistudio/bastos_nueve_de_fuegos.webp",
    framing: "full-bleed",
    customDescription:
      "Con su armadura agrietada por el magma y el rostro curtido por mil batallas, el guardián empuña con firmeza su báculo encendido entre ocho antorchas alzadas bajo el cielo humeante. Encarna la resiliencia inquebrantable, el último esfuerzo antes del triunfo, la vigilancia sabia y la fortaleza que nace de haber sobrevivido al fuego.",
    source: "author-gemini",
  },
  "bastos-X": {
    cardId: "bastos-X",
    customName: "Diez de Fuego",
    subtitle: "La carga hacia la cumbre volcánica",
    imageUrl: "/assets/aistudio/bastos_diez_de_fuegos.webp",
    framing: "full-bleed",
    customDescription:
      "Descalzo sobre la roca ardiente, el caminante carga a su espalda diez pesados báculos en llamas mientras asciende por el sendero empinado hacia la fortaleza en lo alto. Simboliza la responsabilidad asumida en exceso, el peso del deber que exige saber soltar o delegar antes de alcanzar la meta.",
    source: "author-gemini",
  },
  "bastos-S": {
    cardId: "bastos-S",
    customName: "Paje de Fuego",
    subtitle: "Chispa indómita del volcán",
    imageUrl: "/assets/aistudio/bastos_paje_de_fuegos.webp",
    framing: "full-bleed",
    customDescription:
      "De cabellos encendidos como brasas vivas y armadura surcada de vetas incandescentes, el joven mensajero alza su varita llameante frente a las cascadas de lava y la ciudadela volcánica. Anuncia entusiasmo puro, ideas audaces, espíritu aventurero y noticias apasionantes que encienden un nuevo comienzo.",
    source: "author-gemini",
  },
  "bastos-C": {
    cardId: "bastos-C",
    customName: "Caballero de Fuego",
    subtitle: "Carga del corcel de obsidiana",
    imageUrl: "/assets/aistudio/bastos_caballero_de_fuegos.webp",
    framing: "full-bleed",
    customDescription:
      "Cubierto por su yelmo y capa desgarrada por el viento cálido, el caballero blande en alto su báculo ardiente mientras galopa sobre un corcel de roca negra con crines de fuego vivo por los ríos de magma. Representa el ímpetu imparable, la valentía arrolladora, la pasión en movimiento y la acción decidida.",
    source: "author-gemini",
  },
  "bastos-Q": {
    cardId: "bastos-Q",
    customName: "Reina de Fuego",
    subtitle: "Soberana de la llama magnética",
    imageUrl: "/assets/aistudio/bastos_reina_de_fuegos.webp",
    framing: "full-bleed",
    customDescription:
      "Entronizada entre volcanes humeantes con armadura de obsidiana surcada de brasas, cabellos encendidos y una pantera negra serena a sus pies, la reina sostiene el báculo ardiente y un girasol dorado. Irradia magnetismo auténtico, creatividad fértil, coraje cálido y confianza soberana.",
    source: "author-gemini",
  },
  "bastos-K": {
    cardId: "bastos-K",
    customName: "Rey de Fuego",
    subtitle: "Señor de la voluntad volcánica",
    imageUrl: "/assets/aistudio/bastos_rey_de_fuegos.webp",
    framing: "full-bleed",
    customDescription:
      "Con corona de llamas vivas sobre su trono tallado con leones y salamandras doradas ante la cumbre volcánica en erupción, el monarca empuña el báculo encendido con autoridad serena. Representa liderazgo visionario, audacia madura, pasión canalizada y poder creador sin vacilaciones.",
    source: "author-gemini",
  },

  /* ---------------- Palo de Tierra · Oros (14 cartas · 15 láminas) ---------------- */
  "oros-A": {
    cardId: "oros-A",
    customName: "As de Tierra",
    subtitle: "Semilla solar primigenia",
    imageUrl: "/assets/aistudio/oros_as_de_luces.webp",
    framing: "full-bleed",
    customDescription:
      "El disco solar sagrado envuelto en filigrana de oro y sellos del sol y el Anj resplandece sobre las arenas del Nilo. Simboliza el despertar de la luz divina, la claridad mental y la chispa inicial de toda prosperidad duradera.",
    source: "author-gemini",
  },
  "oros-II": {
    cardId: "oros-II",
    customName: "Dos de Tierra",
    subtitle: "Danza de polaridades áureas",
    imageUrl: "/assets/aistudio/oros_dos_de_luces.webp",
    framing: "square-sheet",
    customDescription:
      "Dos discos de oro grabados con el Ojo de Horus y el Anj de la vida eterna giran en equilibrio infinito al atardecer frente al templo. Invita a armonizar recursos, flujo y ritmo en proyectos compartidos.",
    source: "author-gemini",
  },
  "oros-III": {
    cardId: "oros-III",
    customName: "Tres de Tierra",
    subtitle: "I · Alianza de los tres sabios",
    imageUrl: "/assets/aistudio/oros_tres_de_luces.webp",
    framing: "full-bleed",
    alternateImageUrl: "/assets/aistudio/oros_tres_de_luces_alt.webp",
    alternateFraming: "full-bleed",
    alternateSubtitle: "II · Tríada de sellos solares",
    primaryVariantLabel: "I · Templo Solar",
    alternateVariantLabel: "II · Arco de Luz",
    customDescription:
      "Tres maestros de la sabiduría ancestral examinan el papiro de planos sagrados frente al obelisco, iluminados por la constelación de tres sellos de luz. Maestría colaborativa, arquitectura del alma y obra perfecta.",
    source: "author-gemini",
  },
  "oros-IV": {
    cardId: "oros-IV",
    customName: "Cuatro de Tierra",
    subtitle: "Guardián del tesoro solar",
    imageUrl: "/assets/aistudio/oros_cuatro_de_luces.webp",
    framing: "full-bleed",
    customDescription:
      "El faraón acorazado en oro sostiene dos discos radiantes contra su pecho, con el tercero coronando su nemes y el cuarto a sus pies ante la gran pirámide. Seguridad material, dominio territorial y equilibrio entre guardar y compartir.",
    source: "author-gemini",
  },
  "oros-V": {
    cardId: "oros-V",
    customName: "Cinco de Tierra",
    subtitle: "El templo en la penumbra",
    imageUrl: "/assets/aistudio/oros_cinco_de_luces.webp",
    framing: "full-bleed",
    customDescription:
      "Dos peregrinos exhaustos caminan en la noche del desierto sin advertir que a sus espaldas el templo sagrado tiene sus puertas abiertas y cinco orbes de luz radiante aguardan para darles cobijo y auxilio.",
    source: "author-gemini",
  },
  "oros-VI": {
    cardId: "oros-VI",
    customName: "Seis de Tierra",
    subtitle: "Dádiva del sol justo",
    imageUrl: "/assets/aistudio/oros_seis_de_luces.webp",
    framing: "full-bleed",
    customDescription:
      "El dignatario real reparte discos dorados de luz a quienes acuden con humildad ante el pórtico del templo. Generosidad recíproca, equilibrio kármico entre quien da con honra y quien recibe con dignidad.",
    source: "author-gemini",
  },
  "oros-VII": {
    cardId: "oros-VII",
    customName: "Siete de Tierra",
    subtitle: "Vigilia de la cosecha áurea",
    imageUrl: "/assets/aistudio/oros_siete_de_luces.webp",
    framing: "full-bleed",
    customDescription:
      "El agricultor contemplativo observa los siete orbes de luz que maduran sobre las ramas áureas del vergel al atardecer. Paciencia fértil, evaluación del fruto y confianza en los tiempos divinos.",
    source: "author-gemini",
  },
  "oros-VIII": {
    cardId: "oros-VIII",
    customName: "Ocho de Tierra",
    subtitle: "Cincel del orfebre sagrado",
    imageUrl: "/assets/aistudio/oros_ocho_de_luces.webp",
    framing: "square-tall",
    customDescription:
      "El maestro artesano graba con pulso firme y concentración absoluta los ocho medallones solares alineados en el taller. Vocación minuciosa, maestría que se pule con cada jornada y devoción al detalle.",
    source: "author-gemini",
  },
  "oros-IX": {
    cardId: "oros-IX",
    customName: "Nueve de Tierra",
    subtitle: "Jardín de la plenitud solar",
    imageUrl: "/assets/aistudio/oros_nueve_de_luces.webp",
    framing: "full-bleed",
    customDescription:
      "La noble dama pasea entre nueve luminarias doradas que resplandecen en su jardín privado junto a la fauna sagrada. Autosuficiencia, elegancia espiritual, gracia y recompensa por el trabajo perseverante.",
    source: "author-gemini",
  },
  "oros-X": {
    cardId: "oros-X",
    customName: "Diez de Tierra",
    subtitle: "Linaje del sol inmortal",
    imageUrl: "/assets/aistudio/oros_diez_de_luces.webp",
    framing: "square-sheet",
    customDescription:
      "Tres generaciones unidas en el patio del palacio bajo el pórtico donde diez discos de oro forman el árbol sagrado de la vida. Legado familiar, riqueza espiritual y material que perdura y florece.",
    source: "author-gemini",
  },
  "oros-S": {
    cardId: "oros-S",
    customName: "Paje de Tierra",
    subtitle: "Emisario del disco naciente",
    imageUrl: "/assets/aistudio/oros_paje_de_luces.webp",
    framing: "square-sheet",
    customDescription:
      "El joven acólito contempla reverente el disco de luz solar que levita sobre la palma de sus manos en el desierto. Curiosidad despierta, estudio diligente y buenas noticias en el plano material o laboral.",
    source: "author-gemini",
  },
  "oros-C": {
    cardId: "oros-C",
    customName: "Caballero de Tierra",
    subtitle: "Avance del corcel solar",
    imageUrl: "/assets/aistudio/oros_caballero_de_luces.webp",
    framing: "full-bleed",
    customDescription:
      "Sobre un caballo negro de arneses dorados que avanza con paso firme y seguro por el valle sagrado, el caballero acorazado alza el escudo de oro reluciente. Determinación pragmática, lealtad y método infalible.",
    source: "author-gemini",
  },
  "oros-Q": {
    cardId: "oros-Q",
    customName: "Reina de Tierra",
    subtitle: "Soberana del sol nutricio",
    imageUrl: "/assets/aistudio/oros_reina_de_luces.webp",
    framing: "square-compact",
    customDescription:
      "Entronizada entre flores de loto y esfinges aladas, la reina sostiene el sello solar en su regazo mientras irradia calidez y prosperidad. Nutrición sabia, abundancia cotidiana y sentido práctico bendecido por el sol.",
    source: "author-gemini",
  },
  "oros-K": {
    cardId: "oros-K",
    customName: "Rey de Tierra",
    subtitle: "Faraón de la gloria solar",
    imageUrl: "/assets/aistudio/oros_rey_de_luces.webp",
    framing: "full-bleed",
    customDescription:
      "El rey solar coronado con la cobra y el cayado reposa en su trono de piedra dorada, sosteniendo el orbe cósmico de luz sobre una corte floreciente. Éxito consumado, liderazgo magnánimo y estabilidad inquebrantable.",
    source: "author-gemini",
  },

  /* ---------------- Palo de Viento · Espadas (14 cartas · 14 láminas) · 100% Completo ---------------- */
  "espadas-A": {
    cardId: "espadas-A",
    customName: "As de Viento",
    subtitle: "Espada de claridad suprema",
    imageUrl: "/assets/aistudio/espadas_as_de_vientos.webp",
    framing: "full-bleed",
    customDescription:
      "Entre corrientes doradas del viento celeste, una mano acorazada empuña la espada cristalina que atraviesa la corona y el laurel de la victoria. Simboliza lucidez repentina, verdad cortante que despeja toda niebla mental y un nuevo comienzo sostenido por la determinación.",
    source: "author-gemini",
  },
  "espadas-II": {
    cardId: "espadas-II",
    customName: "Dos de Viento",
    subtitle: "Tregua en el umbral lunar",
    imageUrl: "/assets/aistudio/espadas_dos_de_vientos.webp",
    framing: "full-bleed",
    customDescription:
      "Con los ojos cubiertos por un velo blanco bajo la luna creciente y las nubes serenas del anochecer, la guardiana sostiene dos espadas cruzadas en equilibrio perfecto. Pide pausar el ruido externo para escuchar con honestidad una decisión pendiente.",
    source: "author-gemini",
  },
  "espadas-III": {
    cardId: "espadas-III",
    customName: "Tres de Viento",
    subtitle: "La verdad que desgarra y limpia",
    imageUrl: "/assets/aistudio/espadas_tres_de_vientos.webp",
    framing: "full-bleed",
    customDescription:
      "Suspendido entre nubarrones de lluvia plateada y rayos dorados sobre ruinas flotantes, el corazón es atravesado por tres espadas de cristal celeste. Aunque duele mirar de frente lo que se quiebra, la tormenta purifica el aire y devuelve autenticidad al sentimiento.",
    source: "author-gemini",
  },
  "espadas-IV": {
    cardId: "espadas-IV",
    customName: "Cuatro de Viento",
    subtitle: "Santuario de reposo celeste",
    imageUrl: "/assets/aistudio/espadas_cuatro_de_vientos.webp",
    framing: "full-bleed",
    customDescription:
      "Dentro del templo elevado donde la luz dorada atraviesa los vitrales, el caballero reposa en serena quietud bajo tres espadas suspendidas y una cuarta tallada en la piedra. Invita a detener la batalla mental, descansar y reparar fuerzas antes de volver a actuar.",
    source: "author-gemini",
  },
  "espadas-V": {
    cardId: "espadas-V",
    customName: "Cinco de Viento",
    subtitle: "El filo de las victorias vacías",
    imageUrl: "/assets/aistudio/espadas_cinco_de_vientos.webp",
    framing: "full-bleed",
    customDescription:
      "Sobre el risco barrido por vientos celestes, el guerrero alado recoge las espadas mientras otros se alejan por la senda de nubes. Recuerda discernir cuándo ganar una discusión o imponer la razón cuesta más paz interior de la que aporta.",
    source: "author-gemini",
  },
  "espadas-VI": {
    cardId: "espadas-VI",
    customName: "Seis de Viento",
    subtitle: "Travesía hacia cielos calmos",
    imageUrl: "/assets/aistudio/espadas_seis_de_vientos.webp",
    framing: "full-bleed",
    customDescription:
      "Un barquero alado guía su nave de proa dorada con seis espadas firmes, dejando atrás las nubes grises de tormenta rumbo al amanecer cálido y las islas flotantes. Marca una transición necesaria, alivio paulatino y cambio de perspectiva.",
    source: "author-gemini",
  },
  "espadas-VII": {
    cardId: "espadas-VII",
    customName: "Siete de Viento",
    subtitle: "Sigilo y estrategia en la brisa",
    imageUrl: "/assets/aistudio/espadas_siete_de_vientos.webp",
    framing: "full-bleed",
    customDescription:
      "El viajero encapuchado se desliza con agilidad fuera de la ciudadela aérea llevando cinco espadas entre sus manos mientras deja dos clavadas en la piedra. Habla de ingenio táctico, discreción o verdades que exigen transparencia contigo mismo.",
    source: "author-gemini",
  },
  "espadas-VIII": {
    cardId: "espadas-VIII",
    customName: "Ocho de Viento",
    subtitle: "El cerco que solo ata la mirada",
    imageUrl: "/assets/aistudio/espadas_ocho_de_vientos.webp",
    framing: "full-bleed",
    customDescription:
      "De pie sobre el mirador de nubes rodeada por ocho espadas clavadas y cintas ligeras, la caminante descubre que el camino frente a sus pies está despejado hacia la luz. Señala bloqueos mentales autoimpuestos y el instante previo a soltar la venda.",
    source: "author-gemini",
  },
  "espadas-IX": {
    cardId: "espadas-IX",
    customName: "Nueve de Viento",
    subtitle: "Vigilia antes del primer rayo",
    imageUrl: "/assets/aistudio/espadas_nueve_de_vientos.webp",
    framing: "full-bleed",
    customDescription:
      "En la cámara nocturna bajo nueve espadas luminosas suspendidas en fila, el durmiente cubre su rostro ante pensamientos que se agrandan en la oscuridad, mientras la aurora empieza a teñir la ventana. Recuerda que los miedos nocturnos pierden fuerza al nombrarlos a plena luz.",
    source: "author-gemini",
  },
  "espadas-X": {
    cardId: "espadas-X",
    customName: "Diez de Viento",
    subtitle: "Final definitivo y alba dorada",
    imageUrl: "/assets/aistudio/espadas_diez_de_vientos.webp",
    framing: "full-bleed",
    customDescription:
      "Tendido en lo alto del acantilado con su manto carmesí tras el paso de las diez espadas, el caballero yace quieto justo cuando un sol radiante corona el horizonte de nubes serenas. Lo que agotó su ciclo concluye por completo: desde aquí solo queda renacer hacia la luz.",
    source: "author-gemini",
  },
  "espadas-S": {
    cardId: "espadas-S",
    customName: "Paje de Viento",
    subtitle: "Vigilante de las brisas nuevas",
    imageUrl: "/assets/aistudio/espadas_paje_de_vientos.webp",
    framing: "full-bleed",
    customDescription:
      "En lo alto del promontorio rodeado de golondrinas y ráfagas luminosas, el joven mensajero de armadura plateada alza su espada celeste con mirada despierta. Trae noticias ágiles, curiosidad intelectual, ideas frescas y valentía para preguntar sin rodeos.",
    source: "author-gemini",
  },
  "espadas-C": {
    cardId: "espadas-C",
    customName: "Caballero de Viento",
    subtitle: "Galope en el ojo del huracán",
    imageUrl: "/assets/aistudio/espadas_caballero_de_vientos.webp",
    framing: "full-bleed",
    customDescription:
      "Con alas desplegadas y yelmo emplumado sobre su corcel blanco alado, el caballero corta las nubes doradas con su espada celeste tendida hacia delante. Encarna resolución veloz, mente afilada, impulso imparable y defensa directa de una convicción.",
    source: "author-gemini",
  },
  "espadas-Q": {
    cardId: "espadas-Q",
    customName: "Reina de Viento",
    subtitle: "Soberana de la mente despejada",
    imageUrl: "/assets/aistudio/espadas_reina_de_vientos.webp",
    framing: "full-bleed",
    customDescription:
      "Sentada de perfil en su trono tallado con vientos y mariposas bajo un haz solar celeste, la reina alada sostiene erguida la espada de la verdad y abre su mano izquierda a la brisa. Lucidez sin dureza, fronteras sanas, elocuencia e independencia serena.",
    source: "author-gemini",
  },
  "espadas-K": {
    cardId: "espadas-K",
    customName: "Rey de Viento",
    subtitle: "Soberano de la justicia celeste",
    imageUrl: "/assets/aistudio/espadas_rey_de_vientos.webp",
    framing: "full-bleed",
    customDescription:
      "Entronizado en las alturas celestes con alas desplegadas, el rey alza la espada resplandeciente de la verdad en su diestra y un orbe de luz pura en su mano izquierda. Mente lúcida, discernimiento impecable y dominio ético del pensamiento.",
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
