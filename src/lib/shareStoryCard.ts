/**
 * Generador de ficha visual para Instagram Stories / WhatsApp y creador de enlaces de difusión.
 * Formato vertical 1080x1920 (9:16) optimizado para compartir en redes y mensajería.
 */

import type { DrawnCard } from "../data/tarot";

export interface TarotStoryParams {
  spreadName: string;
  question?: string;
  drawnCards: DrawnCard[];
  headline: string;
  synthesis: string;
  actionAdvice?: string;
  dateStr?: string;
}

export interface WhatsAppShareParams {
  spreadName: string;
  question?: string;
  drawnCards: DrawnCard[];
  headline: string;
  synthesis: string;
  actionAdvice?: string;
  originUrl?: string;
}

export function generateWhatsAppShareText(params: WhatsAppShareParams): string {
  const cardsList = params.drawnCards
    .map(
      (d, i) =>
        `${i + 1}. *${d.card.name}*${d.reversed ? " _(Invertida)_" : ""}`
    )
    .join(" · ");

  const lines = [
    `✨ *Mi lectura en Arcana* · _${params.spreadName}_`,
    params.question ? `🔮 *Pregunta:* «${params.question}»` : null,
    cardsList ? `🃏 *Cartas:* ${cardsList}` : null,
    ``,
    `✦ *Síntesis:* "${params.headline}"`,
    `${params.synthesis.slice(0, 260)}${params.synthesis.length > 260 ? "…" : ""}`,
    params.actionAdvice ? `\n🌿 *Consejo:* ${params.actionAdvice}` : null,
    ``,
    `👉 Haz tu tirada gratuita de Tarot aquí: ${
      params.originUrl || (typeof window !== "undefined" ? window.location.origin : "https://arcana-tarot.app")
    }/#tirada`,
  ];

  return lines.filter((l) => l !== null).join("\n");
}

export function generateWhatsAppShareUrl(params: WhatsAppShareParams): string {
  const text = generateWhatsAppShareText(params);
  return `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
}

/**
 * Función auxiliar para dividir texto en líneas ajustadas al ancho en Canvas.
 */
function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let currentLine = "";

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) {
    lines.push(currentLine);
  }
  return lines;
}

/**
 * Renderiza la ficha gráfica 1080x1920 en un Canvas offscreen y devuelve un Blob PNG.
 */
export async function generateTarotStoryImage(
  params: TarotStoryParams
): Promise<Blob> {
  const width = 1080;
  const height = 1920;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("No se pudo inicializar el contexto 2D del Canvas");
  }

  // 1. Fondo degradado místico profundo
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, "#08060f");
  bgGrad.addColorStop(0.35, "#140e26");
  bgGrad.addColorStop(0.7, "#1a1233");
  bgGrad.addColorStop(1, "#0a0714");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Resplandor radial áureo central
  const radialGlow = ctx.createRadialGradient(
    width / 2,
    720,
    80,
    width / 2,
    720,
    580
  );
  radialGlow.addColorStop(0, "rgba(217, 179, 108, 0.14)");
  radialGlow.addColorStop(0.5, "rgba(184, 147, 79, 0.05)");
  radialGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = radialGlow;
  ctx.fillRect(0, 0, width, height);

  // 3. Estrellas y polvo celestial sutil
  ctx.fillStyle = "rgba(243, 228, 190, 0.45)";
  const starCoords = [
    [120, 180, 2],
    [240, 280, 1.5],
    [890, 220, 2.5],
    [980, 420, 1.5],
    [160, 680, 2],
    [940, 920, 2],
    [110, 1340, 1.5],
    [960, 1420, 2],
    [220, 1680, 1.5],
    [860, 1720, 2],
    [520, 140, 3],
  ];
  for (const [sx, sy, sr] of starCoords) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Marco exterior ornamental dorado doble
  ctx.strokeStyle = "rgba(217, 179, 108, 0.65)";
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, width - 96, height - 96);

  ctx.strokeStyle = "rgba(217, 179, 108, 0.28)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(62, 62, width - 124, height - 124);

  // Esquineros dorados
  ctx.fillStyle = "#d9b36c";
  const corners = [
    [55, 55],
    [width - 55, 55],
    [55, height - 55],
    [width - 55, height - 55],
  ];
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Cabecera y Marca
  ctx.textAlign = "center";
  ctx.fillStyle = "#d9b36c";
  ctx.font = "bold 28px serif";
  ctx.letterSpacing = "6px";
  ctx.fillText("A R C A N A", width / 2, 140);

  ctx.fillStyle = "#efe6d4";
  ctx.font = "italic 22px serif";
  ctx.letterSpacing = "2px";
  ctx.fillText("El Oráculo de los Cuatro Elementos · Lectura de Tarot", width / 2, 185);

  // Línea divisoria superior
  ctx.strokeStyle = "rgba(217, 179, 108, 0.4)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(340, 220);
  ctx.lineTo(740, 220);
  ctx.stroke();

  // 6. Título de la Tirada y Pregunta
  ctx.fillStyle = "#d9b36c";
  ctx.font = "bold 44px serif";
  ctx.letterSpacing = "1px";
  ctx.fillText(params.spreadName.toUpperCase(), width / 2, 285);

  let currentY = 345;
  if (params.question) {
    ctx.fillStyle = "#fbf8f0";
    ctx.font = "italic 28px serif";
    const qLines = wrapCanvasText(ctx, `«${params.question}»`, 860);
    for (const ql of qLines.slice(0, 2)) {
      ctx.fillText(ql, width / 2, currentY);
      currentY += 40;
    }
  } else {
    currentY += 10;
  }

  // 7. Renderizado de las Cartas Extraídas
  const cardCount = params.drawnCards.length;
  currentY += 30;

  if (cardCount === 1) {
    // 1 carta centrada
    const d = params.drawnCards[0];
    const cardW = 340;
    const cardH = 510;
    const cardX = (width - cardW) / 2;
    const cardY = currentY;

    // Sombra y tarjeta
    ctx.fillStyle = "rgba(10, 7, 20, 0.9)";
    ctx.fillRect(cardX, cardY, cardW, cardH);
    ctx.strokeStyle = "#d9b36c";
    ctx.lineWidth = 3;
    ctx.strokeRect(cardX, cardY, cardW, cardH);

    ctx.fillStyle = "#d9b36c";
    ctx.font = "bold 32px serif";
    ctx.fillText(d.card.name, width / 2, cardY + cardH / 2 - 20);

    ctx.fillStyle = d.reversed ? "#f87171" : "#efe6d4";
    ctx.font = "italic 24px serif";
    ctx.fillText(d.reversed ? "Carta Invertida" : "Carta al Derecho", width / 2, cardY + cardH / 2 + 25);

    currentY = cardY + cardH + 70;
  } else {
    // 3 cartas distribuidas horizontalmente
    const cardW = 270;
    const cardH = 410;
    const gap = 34;
    const totalW = cardCount * cardW + (cardCount - 1) * gap;
    const startX = (width - totalW) / 2;
    const cardY = currentY;

    params.drawnCards.forEach((d, i) => {
      const cx = startX + i * (cardW + gap);

      // Fondo tarjeta
      ctx.fillStyle = "rgba(15, 11, 28, 0.92)";
      ctx.fillRect(cx, cardY, cardW, cardH);

      // Borde dorado
      ctx.strokeStyle = "rgba(217, 179, 108, 0.75)";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(cx, cardY, cardW, cardH);

      // Marco interior fino
      ctx.strokeStyle = "rgba(217, 179, 108, 0.25)";
      ctx.lineWidth = 1;
      ctx.strokeRect(cx + 8, cardY + 8, cardW - 16, cardH - 16);

      // Número o indicador
      ctx.fillStyle = "#d9b36c";
      ctx.font = "bold 20px serif";
      ctx.fillText(`CARTA ${i + 1}`, cx + cardW / 2, cardY + 45);

      // Nombre de la carta
      ctx.fillStyle = "#fbf8f0";
      ctx.font = "bold 24px serif";
      const nameLines = wrapCanvasText(ctx, d.card.name, cardW - 32);
      let ny = cardY + 160;
      for (const nl of nameLines.slice(0, 2)) {
        ctx.fillText(nl, cx + cardW / 2, ny);
        ny += 30;
      }

      // Estado al derecho o invertida
      ctx.fillStyle = d.reversed ? "#f87171" : "#d9b36c";
      ctx.font = "italic 19px serif";
      ctx.fillText(d.reversed ? "Invertida" : "Al derecho", cx + cardW / 2, cardY + cardH - 45);
    });

    currentY = cardY + cardH + 75;
  }

  // 8. Síntesis y Mensaje del Oráculo
  // Caja de texto con borde elegante
  const boxW = 920;
  const boxX = (width - boxW) / 2;
  const boxY = currentY;
  const boxH = 500;

  ctx.fillStyle = "rgba(18, 13, 33, 0.75)";
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeStyle = "rgba(217, 179, 108, 0.4)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(boxX, boxY, boxW, boxH);

  // Titular de la síntesis
  ctx.fillStyle = "#f3e4be";
  ctx.font = "bold 34px serif";
  const hlLines = wrapCanvasText(ctx, params.headline, boxW - 80);
  let ty = boxY + 60;
  for (const hl of hlLines.slice(0, 2)) {
    ctx.fillText(hl, width / 2, ty);
    ty += 42;
  }

  // Texto de la síntesis
  ctx.fillStyle = "#efe6d4";
  ctx.font = "26px serif";
  const synLines = wrapCanvasText(ctx, params.synthesis, boxW - 80);
  ty += 15;
  for (const sl of synLines.slice(0, 5)) {
    ctx.fillText(sl, width / 2, ty);
    ty += 36;
  }

  // Consejo o acción
  if (params.actionAdvice) {
    ty += 25;
    ctx.fillStyle = "#d9b36c";
    ctx.font = "italic bold 24px serif";
    ctx.fillText("✦ CONSEJO DEL SENDERO ✦", width / 2, ty);
    ty += 36;

    ctx.fillStyle = "#fbf8f0";
    ctx.font = "italic 24px serif";
    const advLines = wrapCanvasText(ctx, params.actionAdvice, boxW - 100);
    for (const al of advLines.slice(0, 2)) {
      ctx.fillText(al, width / 2, ty);
      ty += 34;
    }
  }

  // 9. Pie de Ficha / Sello de Autor
  ctx.fillStyle = "rgba(217, 179, 108, 0.75)";
  ctx.font = "bold 20px serif";
  ctx.letterSpacing = "3px";
  ctx.fillText("✦ ARCANA · AGUAS, FUEGOS, LUCES Y VIENTOS ✦", width / 2, height - 100);

  ctx.fillStyle = "#cfc3df";
  ctx.font = "italic 18px serif";
  ctx.letterSpacing = "1px";
  ctx.fillText("Haz tu tirada de Tarot personalizada y gratuita", width / 2, height - 70);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("No se pudo exportar la imagen a PNG"));
      }
    }, "image/png");
  });
}

/**
 * Comparte la imagen mediante la Web Share API (móvil) o la descarga en el equipo.
 */
export async function shareOrDownloadStoryImage(
  params: TarotStoryParams
): Promise<{ shared: boolean; downloaded: boolean }> {
  const blob = await generateTarotStoryImage(params);
  const fileName = `tirada-arcana-${new Date().toISOString().slice(0, 10)}.png`;
  const file = new File([blob], fileName, { type: "image/png" });

  if (
    typeof navigator !== "undefined" &&
    navigator.canShare &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        files: [file],
        title: `Mi tirada de Tarot en Arcana · ${params.spreadName}`,
        text: `Mira la lectura de Tarot que me ha salido en Arcana: "${params.headline}"`,
      });
      return { shared: true, downloaded: false };
    } catch {
      // Si el usuario cancela o da error, procedemos a descarga de fallback
    }
  }

  // Fallback de descarga directa en el navegador
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);

  return { shared: false, downloaded: true };
}
