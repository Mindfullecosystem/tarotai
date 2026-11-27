import { useEffect, useMemo, useRef, useState } from "react";
import { DECK, type Suit } from "../data/tarot";
import {
  AUTHOR_CARD_IDS,
  AUTHOR_GEMINI_CARDS,
  TOTAL_AUTHOR_ILLUSTRATIONS,
  type CardFraming,
} from "../data/customCards";
import { useCustomDeck } from "../context/CustomDeckContext";
import { useWorkspace } from "../context/WorkspaceContext";
import {
  listDriveFiles,
  readDriveImageAsDataUrl,
  type DriveFileItem,
} from "../lib/workspaceApi";
import CardFace from "./CardFace";
import Reveal, { GoldRule } from "./Reveal";

type StudioTab = "collection" | "forge";
type StylePreset = "celtic-arcana" | "midnight-gold" | "free";

async function imageUrlToBase64(url: string): Promise<{ base64: string; mimeType: string }> {
  if (url.startsWith("data:")) {
    const match = url.match(/^data:([^;]+);base64,(.+)$/);
    if (match) {
      return { mimeType: match[1], base64: match[2] };
    }
  }
  const res = await fetch(url);
  const blob = await res.blob();
  const mimeType = blob.type || "image/png";
  const arrayBuf = await blob.arrayBuffer();
  const bytes = new Uint8Array(arrayBuf);
  let binary = "";
  const chunk = 8192;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return { base64: btoa(binary), mimeType };
}

function optimizeUploadedCardDataUrl(
  rawDataUrl: string,
  maxDim = 1024
): Promise<{ dataUrl: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const srcW = Math.max(1, img.naturalWidth || img.width);
      const srcH = Math.max(1, img.naturalHeight || img.height);
      const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
      const dstW = Math.max(1, Math.round(srcW * scale));
      const dstH = Math.max(1, Math.round(srcH * scale));
      try {
        const canvas = document.createElement("canvas");
        canvas.width = dstW;
        canvas.height = dstH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve({ dataUrl: rawDataUrl, width: srcW, height: srcH });
          return;
        }
        ctx.drawImage(img, 0, 0, dstW, dstH);
        const webpUrl = canvas.toDataURL("image/webp", 0.86);
        const chosen =
          webpUrl.startsWith("data:image/webp") && webpUrl.length < rawDataUrl.length
            ? webpUrl
            : scale < 1
            ? canvas.toDataURL("image/jpeg", 0.88)
            : rawDataUrl;
        resolve({ dataUrl: chosen, width: dstW, height: dstH });
      } catch {
        resolve({ dataUrl: rawDataUrl, width: srcW, height: srcH });
      }
    };
    img.onerror = () => reject(new Error("Invalid image"));
    img.src = rawDataUrl;
  });
}

export default function CustomDeckStudio() {
  const {
    deckMode,
    setDeckMode,
    getCardVariant,
    setCardVariant,
    hasAlternateArt,
    suitLabels,
    customOverrides,
    userOverrides,
    customizedCount,
    studioSelectedCardId,
    closeStudio,
    focusCardInStudio,
    resolveCard,
    saveCustomCard,
    restoreDefaultCard,
    openVoiceOracle,
  } = useCustomDeck();

  const {
    isConnected,
    handleLogin,
    requestUploadCardImageToDrive,
  } = useWorkspace();

  const [tab, setTab] = useState<StudioTab>("collection");
  const [selectedCardId, setSelectedCardId] = useState<string>(studioSelectedCardId);
  const [suitFilter, setSuitFilter] = useState<Suit | "custom" | "missing">("custom");
  const [showPendingGuide, setShowPendingGuide] = useState(false);

  // Formulario de subida / edición de metadatos
  const [draftName, setDraftName] = useState("");
  const [draftDescription, setDraftDescription] = useState("");
  const [draftFraming, setDraftFraming] = useState<CardFraming>("square-sheet");
  const [draftImageUrl, setDraftImageUrl] = useState<string>("");
  const [statusMsg, setStatusMsg] = useState<{ tone: "gold" | "rose"; text: string } | null>(null);

  // Importador de imágenes desde Google Drive
  const [drivePickerOpen, setDrivePickerOpen] = useState(false);
  const [driveImages, setDriveImages] = useState<DriveFileItem[]>([]);
  const [loadingDriveImages, setLoadingDriveImages] = useState(false);
  const [importingFileId, setImportingFileId] = useState<string | null>(null);

  // Forja / Edición con Gemini (gemini-nano-banana-2.1)
  const [forgeMode, setForgeMode] = useState<"create" | "edit">("create");
  const [stylePreset, setStylePreset] = useState<StylePreset>("celtic-arcana");
  const [forgePrompt, setForgePrompt] = useState("");
  const [forging, setForging] = useState(false);
  const [forgedPreviewUrl, setForgedPreviewUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const [stripReady, setStripReady] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (stripReady) return;
    const node = sectionRef.current;
    if (!node) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setStripReady(true);
          io.disconnect();
        }
      },
      { rootMargin: "420px 0px" }
    );
    io.observe(node);
    return () => io.disconnect();
  }, [stripReady]);

  useEffect(() => {
    setSelectedCardId(studioSelectedCardId);
  }, [studioSelectedCardId]);

  const baseCard = useMemo(
    () => DECK.find((c) => c.id === selectedCardId) ?? DECK[0],
    [selectedCardId]
  );

  const activeOverride = customOverrides[baseCard.id];
  const resolvedCard = resolveCard(baseCard);

  const prevCardIdRef = useRef<string | null>(null);
  const prevOverrideUpdatedAtRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    const ov = customOverrides[baseCard.id];
    const cardChanged = prevCardIdRef.current !== baseCard.id;
    const overrideChanged = prevOverrideUpdatedAtRef.current !== ov?.updatedAt;
    if (!cardChanged && !overrideChanged) return;

    prevCardIdRef.current = baseCard.id;
    prevOverrideUpdatedAtRef.current = ov?.updatedAt;

    setDraftName(ov?.customName ?? resolvedCard.name);
    setDraftDescription(ov?.customDescription ?? resolvedCard.description);
    setDraftFraming(ov?.framing ?? "full-bleed");
    setDraftImageUrl(ov?.imageUrl ?? "");
    setForgedPreviewUrl(null);
    if (cardChanged) {
      setStatusMsg(null);
    }
  }, [baseCard.id, customOverrides, resolvedCard.description, resolvedCard.name]);

  const missingCards = useMemo(
    () => DECK.filter((c) => !customOverrides[c.id]),
    [customOverrides]
  );

  const suitStats = useMemo(() => {
    const suits: Array<{ key: Suit; label: string; icon: string }> = [
      { key: "copas", label: "Agua (Copas)", icon: "🌊" },
      { key: "oros", label: "Tierra (Oros)", icon: "🌿" },
      { key: "bastos", label: "Fuego (Bastos)", icon: "🔥" },
      { key: "major", label: "Arcanos Mayores", icon: "🔮" },
      { key: "espadas", label: "Viento (Espadas)", icon: "⚔️" },
    ];
    return suits.map((s) => {
      const allInSuit = DECK.filter((c) => c.suit === s.key);
      const done = allInSuit.filter((c) => Boolean(customOverrides[c.id])).length;
      const total = allInSuit.length;
      return {
        ...s,
        total,
        done,
        percent: Math.round((done / total) * 100),
        isComplete: done === total,
        pending: total - done,
      };
    });
  }, [customOverrides]);

  const filteredCards = useMemo(() => {
    if (suitFilter === "custom") {
      return DECK.filter((c) => Boolean(customOverrides[c.id]));
    }
    if (suitFilter === "missing") {
      return DECK.filter((c) => !customOverrides[c.id]);
    }
    return DECK.filter((c) => c.suit === suitFilter);
  }, [customOverrides, suitFilter]);

  const handleLocalFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setStatusMsg({ tone: "rose", text: "Selecciona un archivo de imagen válido (PNG, JPG o WebP)." });
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const rawDataUrl = String(reader.result || "");
        const { dataUrl, width, height } = await optimizeUploadedCardDataUrl(rawDataUrl);
        const ratio = width / Math.max(1, height);
        const inferredFraming: CardFraming =
          Math.abs(ratio - 1) < 0.12 ? "square-sheet" : "full-bleed";
        setDraftImageUrl(dataUrl);
        setDraftFraming(inferredFraming);
        await saveCustomCard({
          cardId: baseCard.id,
          imageUrl: dataUrl,
          framing: inferredFraming,
          customName: draftName.trim() || resolvedCard.name,
          customDescription: draftDescription.trim() || resolvedCard.description,
          source: "upload",
        });
        setStatusMsg({
          tone: "gold",
          text: `«${draftName.trim() || resolvedCard.name}» actualizada en tu mazo personal.`,
        });
      } catch {
        setStatusMsg({
          tone: "rose",
          text: "No se pudo procesar el archivo de imagen seleccionado.",
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleSaveMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftImageUrl) {
      setStatusMsg({
        tone: "rose",
        text: "Sube una ilustración o fórjala con Gemini antes de guardar.",
      });
      return;
    }
    await saveCustomCard({
      cardId: baseCard.id,
      imageUrl: draftImageUrl,
      framing: draftFraming,
      customName: draftName.trim() || resolvedCard.name,
      customDescription: draftDescription.trim() || resolvedCard.description,
      source: userOverrides[baseCard.id]?.source ?? "upload",
    });
    setStatusMsg({
      tone: "gold",
      text: "Cambios guardados en tu mazo interactivo.",
    });
  };

  const handleOpenDriveImages = async () => {
    if (!isConnected) {
      const ok = await handleLogin();
      if (!ok) return;
    }
    setDrivePickerOpen(true);
    setLoadingDriveImages(true);
    try {
      const imgs = await listDriveFiles({ filter: "images", pageSize: 24 });
      setDriveImages(imgs);
    } catch {
      setStatusMsg({
        tone: "rose",
        text: "No se pudieron listar las imágenes de Google Drive.",
      });
    } finally {
      setLoadingDriveImages(false);
    }
  };

  const handleImportDriveImage = async (file: DriveFileItem) => {
    setImportingFileId(file.id);
    try {
      const rawDataUrl = await readDriveImageAsDataUrl(file);
      const { dataUrl, width, height } = await optimizeUploadedCardDataUrl(rawDataUrl);
      const ratio = width / Math.max(1, height);
      const inferredFraming: CardFraming =
        Math.abs(ratio - 1) < 0.12 ? "square-sheet" : "full-bleed";
      setDraftImageUrl(dataUrl);
      setDraftFraming(inferredFraming);
      await saveCustomCard({
        cardId: baseCard.id,
        imageUrl: dataUrl,
        framing: inferredFraming,
        customName: draftName.trim() || resolvedCard.name,
        customDescription: draftDescription.trim() || resolvedCard.description,
        source: "drive",
      });
      setDrivePickerOpen(false);
      setStatusMsg({
        tone: "gold",
        text: `Imagen «${file.name}» importada desde Google Drive para ${resolvedCard.name}.`,
      });
    } catch {
      setStatusMsg({
        tone: "rose",
        text: "No se pudo importar esa imagen desde Google Drive.",
      });
    } finally {
      setImportingFileId(null);
    }
  };

  const handleForgeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgePrompt.trim()) {
      setStatusMsg({
        tone: "rose",
        text: "Describe la escena o los cambios que deseas en tu carta.",
      });
      return;
    }

    setForging(true);
    setStatusMsg(null);
    try {
      let baseImageBase64: string | undefined;
      let baseImageMimeType: string | undefined;

      if (forgeMode === "edit") {
        const sourceUrl = forgedPreviewUrl || draftImageUrl || activeOverride?.imageUrl;
        if (!sourceUrl) {
          setStatusMsg({
            tone: "rose",
            text: "Esta carta aún no tiene una ilustración base para editar. Usa «Crear nueva lámina» o sube una imagen primero.",
          });
          setForging(false);
          return;
        }
        const extracted = await imageUrlToBase64(sourceUrl);
        baseImageBase64 = extracted.base64;
        baseImageMimeType = extracted.mimeType;
      }

      const response = await fetch("/api/cards/forge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: forgePrompt.trim(),
          cardName: draftName.trim() || resolvedCard.name,
          suitLabel: suitLabels[baseCard.suit],
          numeral: baseCard.numeral,
          stylePreset,
          aspectRatio: "3:4",
          baseImageBase64,
          baseImageMimeType,
        }),
      });

      const data = (await response.json()) as {
        imageDataUrl?: string;
        error?: string;
      };

      if (!response.ok || !data.imageDataUrl) {
        throw new Error(
          data.error || "No se pudo generar la ilustración de la carta."
        );
      }

      setForgedPreviewUrl(data.imageDataUrl);
      setStatusMsg({
        tone: "gold",
        text: "Lámina forjada con éxito. Pulsa «Aplicar al mazo» para consagrarla.",
      });
    } catch (err) {
      setStatusMsg({
        tone: "rose",
        text:
          err instanceof Error
            ? err.message
            : "Error al conectar con el taller alquímico de Gemini.",
      });
    } finally {
      setForging(false);
    }
  };

  const handleApplyForgedCard = async () => {
    if (!forgedPreviewUrl) return;
    setDraftImageUrl(forgedPreviewUrl);
    setDraftFraming("full-bleed");
    await saveCustomCard({
      cardId: baseCard.id,
      imageUrl: forgedPreviewUrl,
      framing: "full-bleed",
      customName: draftName.trim() || resolvedCard.name,
      customDescription: draftDescription.trim() || resolvedCard.description,
      source: "forged",
    });
    setForgedPreviewUrl(null);
    setStatusMsg({
      tone: "gold",
      text: `«${draftName.trim() || resolvedCard.name}» consagrada en tu mazo y en el Santuario 3D.`,
    });
  };

  const previewOverride = forgedPreviewUrl
    ? { imageUrl: forgedPreviewUrl, framing: "full-bleed" as CardFraming }
    : draftImageUrl
    ? { imageUrl: draftImageUrl, framing: draftFraming }
    : null;

  return (
    <section
      id="taller"
      ref={sectionRef}
      className="relative scroll-mt-20 border-y border-gold-700/25 bg-night-900/60 py-16 sm:py-24 md:py-28"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(217,179,108,0.08),transparent_60%)]" />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 md:px-8">
        <Reveal>
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="font-display text-[11px] font-semibold uppercase tracking-[0.38em] text-gold-400">
                Alquimia Visual · Tu Mazo Personal
              </p>
              <h2 className="mt-2.5 font-display text-3xl font-bold text-ivory sm:text-4xl md:text-5xl">
                Taller de Cartas · Tu Mazo Ilustrado
              </h2>
              <p className="mt-3 max-w-2xl text-lg italic leading-relaxed text-parch sm:text-xl">
                Tus{" "}
                <strong className="not-italic text-gold-300">
                  {AUTHOR_CARD_IDS.length} cartas personalizadas
                </strong>{" "}
                ({TOTAL_AUTHOR_ILLUSTRATIONS} láminas contando variantes de{" "}
                <em>Arcanos Mayores</em>, <em>Agua</em>, <em>Fuego</em>,{" "}
                <em>Tierra</em> y <em>Viento</em>) ya
                habitan el oráculo. Sube nuevas cartas desde tu dispositivo o
                Google Drive, o forja y edita ilustraciones en vivo.
              </p>
            </div>

            {/* Conmutador de estilo visual del mazo */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div
                className="inline-flex rounded-xl border border-gold-600/45 bg-night-800/90 p-1"
                role="group"
                aria-label="Estilo visual del mazo"
              >
                <button
                  type="button"
                  onClick={() => setDeckMode("custom")}
                  aria-pressed={deckMode === "custom"}
                  className={`min-h-[44px] rounded-lg px-3.5 py-2 font-display text-[11px] font-bold uppercase tracking-[0.16em] transition-all ${
                    deckMode === "custom"
                      ? "bg-gold-500 text-night-950"
                      : "text-plum-300 hover:text-gold-300"
                  }`}
                >
                  Mazo Personal ({customizedCount})
                </button>
                <button
                  type="button"
                  onClick={() => setDeckMode("classic")}
                  aria-pressed={deckMode === "classic"}
                  className={`min-h-[44px] rounded-lg px-3.5 py-2 font-display text-[11px] font-bold uppercase tracking-[0.16em] transition-all ${
                    deckMode === "classic"
                      ? "bg-gold-500 text-night-950"
                      : "text-plum-300 hover:text-gold-300"
                  }`}
                >
                  Grabado Clásico
                </button>
              </div>
              <button
                type="button"
                onClick={closeStudio}
                className="min-h-[44px] whitespace-nowrap rounded-xl border border-gold-700/45 bg-night-850/80 px-4 py-2 font-display text-[11px] font-semibold uppercase tracking-[0.16em] text-plum-300 transition-colors hover:border-gold-400 hover:text-gold-300"
              >
                Ocultar taller
              </button>
            </div>
          </div>
        </Reveal>

        {/* Panel de progreso de la baraja y cartas pendientes */}
        <Reveal delay={60} className="mt-6">
          <div className="rounded-2xl border border-gold-600/35 bg-night-850/90 p-4 sm:p-5 shadow-lg backdrop-blur-md">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
                  <p className="font-display text-[11px] font-bold uppercase tracking-[0.22em] text-gold-300">
                    Progreso de la Baraja de Autor · {customizedCount} de 78 cartas ({Math.round((customizedCount / 78) * 100)}%)
                  </p>
                </div>
                <p className="mt-1 text-sm italic text-parch/90">
                  {missingCards.length === 0
                    ? "¡La baraja completa de 78 cartas está ilustrada con tu arte original!"
                    : `Quedan ${missingCards.length} cartas por ilustrar para completar el mazo sagrado al 100%.`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-expanded={showPendingGuide}
                  onClick={() => {
                    setSuitFilter("missing");
                    setShowPendingGuide((v) => !v);
                  }}
                  className={`min-h-[44px] rounded-xl border px-3.5 py-2 font-display text-[11px] font-bold uppercase tracking-[0.14em] transition-all ${
                    suitFilter === "missing" || showPendingGuide
                      ? "border-amber-400 bg-amber-400/20 text-amber-200"
                      : "border-gold-700/50 bg-night-900/80 text-gold-300 hover:border-gold-400"
                  }`}
                >
                  {showPendingGuide ? "Ocultar lista de pendientes" : `Ver ${missingCards.length} cartas pendientes`}
                </button>
              </div>
            </div>

            {/* Barra de progreso global */}
            <div className="mt-3.5 h-2 w-full overflow-hidden rounded-full bg-night-950/80 border border-gold-700/30">
              <div
                className="h-full bg-gradient-to-r from-amber-500 via-gold-400 to-emerald-400 transition-all duration-500"
                style={{ width: `${Math.min(100, (customizedCount / 78) * 100)}%` }}
              />
            </div>

            {/* Desglose por palos */}
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
              {suitStats.map((stat) => (
                <button
                  key={stat.key}
                  type="button"
                  aria-pressed={suitFilter === stat.key}
                  onClick={() => setSuitFilter(stat.key)}
                  className={`flex min-h-[76px] flex-col rounded-xl border p-2.5 text-left transition-all ${
                    suitFilter === stat.key
                      ? "border-gold-400 bg-gold-500/20"
                      : "border-gold-700/30 bg-night-900/60 hover:border-gold-600/50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-base">{stat.icon}</span>
                    <span
                      className={`text-[11px] font-bold tabular-nums ${
                        stat.isComplete ? "text-emerald-400" : "text-amber-300"
                      }`}
                    >
                      {stat.done}/{stat.total}
                    </span>
                  </div>
                  <span className="mt-1 truncate font-display text-[11px] font-semibold text-ivory">
                    {stat.label.split(" ")[0]}
                  </span>
                  <span className="text-[11px] text-plum-300">
                    {stat.isComplete ? "Completado ✓" : `Faltan ${stat.pending}`}
                  </span>
                </button>
              ))}
            </div>

            {/* Guía desplegable de cartas pendientes con clic directo para seleccionar */}
            {showPendingGuide && missingCards.length > 0 && (
              <div className="mt-4 rounded-xl border border-amber-500/40 bg-night-900/95 p-3.5 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-display text-[11px] font-bold uppercase tracking-[0.18em] text-amber-300">
                    Cartas pendientes ({missingCards.length}) · Pulsa cualquiera para cargarla en el taller
                  </p>
                  <span className="text-xs italic text-parch/80">
                    Haz clic para seleccionarla y subir su arte
                  </span>
                </div>
                <div className="mt-3 flex max-h-56 flex-wrap gap-2 overflow-y-auto pr-1">
                  {missingCards.map((c) => {
                    const r = resolveCard(c);
                    const isCurrent = c.id === baseCard.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        aria-pressed={isCurrent}
                        onClick={() => {
                          setSelectedCardId(c.id);
                          focusCardInStudio(c.id);
                        }}
                        className={`group inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition-all ${
                          isCurrent
                            ? "border-amber-400 bg-amber-400/25 text-amber-200 ring-1 ring-amber-400"
                            : "border-gold-700/40 bg-night-800/80 text-parch hover:border-gold-400 hover:text-gold-200"
                        }`}
                      >
                        <span className="font-display text-[11px] font-bold text-gold-400">
                          {c.numeral}
                        </span>
                        <span className="font-medium">{r.name}</span>
                        {isCurrent && <span className="text-[11px] text-amber-300">● activa</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </Reveal>

        {/* Carrusel táctil de cartas para elegir rápidamente en móvil y escritorio */}
        <Reveal delay={100} className="mt-6">
          <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
            {(
              [
                ["custom", `Personalizadas (${customizedCount})`],
                ["missing", `Por ilustrar (${missingCards.length})`],
                ["major", "Arcanos Mayores"],
                ["copas", "Agua · Copas"],
                ["bastos", "Fuego · Bastos"],
                ["oros", "Tierra · Oros"],
                ["espadas", "Viento · Espadas"],
              ] as const
            ).map(([key, label]) => {
              const active = suitFilter === key;
              const isMissingTab = key === "missing";
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSuitFilter(key)}
                  className={`min-h-[44px] shrink-0 rounded-xl border px-4 py-2 font-display text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors ${
                    active
                      ? isMissingTab
                        ? "border-amber-400 bg-amber-400/20 text-amber-200"
                        : "border-gold-400 bg-gold-500/20 text-gold-200"
                      : "border-gold-700/40 bg-night-800/60 text-plum-300 hover:border-gold-500/60 hover:text-gold-300"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex gap-3 overflow-x-auto pb-3 pt-1 no-scrollbar">
            {filteredCards.length === 0 ? (
              <div className="flex w-full items-center justify-center rounded-xl border border-gold-700/30 bg-night-900/60 p-6 text-center">
                <p className="text-sm italic text-parch/80">
                  {suitFilter === "missing"
                    ? "¡Enhorabuena! Has completado todas las cartas de esta categoría."
                    : "No hay cartas que coincidan con este filtro."}
                </p>
              </div>
            ) : (
              filteredCards.map((c) => {
                const resolved = resolveCard(c);
                const isSelected = c.id === baseCard.id;
                const hasArt = Boolean(customOverrides[c.id]);
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setSelectedCardId(c.id);
                      focusCardInStudio(c.id);
                    }}
                    className={`group relative flex w-24 shrink-0 flex-col items-center rounded-xl p-1.5 transition-all sm:w-28 ${
                      isSelected
                        ? "bg-gold-500/20 ring-2 ring-gold-400"
                        : "bg-night-800/50 hover:bg-night-800"
                    }`}
                  >
                    <div className="relative aspect-[2/3] w-full overflow-hidden rounded-lg">
                      {stripReady ? (
                        <CardFace card={c} className="h-full w-full rounded-lg" />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center rounded-lg border border-gold-700/40 bg-night-900/90 p-2 text-center">
                          <span className="font-display text-xs font-bold text-gold-400">
                            {c.numeral}
                          </span>
                          <span className="mt-1 line-clamp-2 font-display text-[11px] uppercase tracking-wider text-parch/80">
                            {resolved.name}
                          </span>
                        </div>
                      )}
                    </div>
                    <span className="mt-1.5 w-full truncate text-center font-display text-[11px] font-semibold uppercase tracking-[0.08em] text-ivory">
                      {hasArt && suitFilter !== "custom" ? `✦ ${resolved.name}` : resolved.name}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </Reveal>

        {/* Mesa principal del Taller */}
        <div className="mt-8 grid grid-cols-1 gap-6 rounded-2xl border border-gold-600/40 bg-night-800/80 p-4 shadow-[0_24px_70px_rgba(0,0,0,0.5)] sm:p-6 lg:grid-cols-[320px_1fr] lg:gap-8 lg:p-8">
          {/* Columna izquierda: Vista previa de la lámina activa */}
          <div className="flex min-w-0 flex-col items-center">
            <div className="relative aspect-[2/3] w-52 sm:w-60 lg:w-64">
              <CardFace
                card={{
                  ...baseCard,
                  name: draftName.trim() || resolvedCard.name,
                  description: draftDescription.trim() || resolvedCard.description,
                }}
                artOverride={previewOverride}
                className="h-full w-full rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.65)]"
              />
              {forgedPreviewUrl && (
                <span className="absolute left-2.5 top-2.5 rounded-md border border-gold-300/70 bg-night-950/90 px-2.5 py-1 font-display text-[11px] font-bold uppercase tracking-[0.16em] text-gold-300">
                  Vista previa
                </span>
              )}
            </div>

            <p className="mt-4 text-center font-display text-lg font-bold text-gold-300">
              {draftName.trim() || resolvedCard.name}
            </p>
            <p className="text-center font-display text-[11px] uppercase tracking-[0.22em] text-plum-300">
              {suitLabels[baseCard.suit]} · Arcano {baseCard.numeral}
            </p>

            {/* Selector de variante incluida para cartas con 2 láminas de autor */}
            {hasAlternateArt(baseCard.id) && AUTHOR_GEMINI_CARDS[baseCard.id] && (
              <div className="mt-3 w-full">
                <p className="mb-1.5 text-center font-display text-[11px] font-bold uppercase tracking-[0.18em] text-gold-400">
                  Dos láminas incluidas en tu colección
                </p>
                <div
                  className="grid grid-cols-2 gap-1.5 rounded-xl border border-gold-500/45 bg-night-900/85 p-1"
                  role="group"
                  aria-label={`Variantes de ${resolvedCard.name}`}
                >
                  <button
                    type="button"
                    onClick={() => setCardVariant(baseCard.id, "primary")}
                    aria-pressed={getCardVariant(baseCard.id) === "primary"}
                    className={`min-h-[44px] rounded-lg px-2.5 py-1.5 font-display text-[11px] font-bold uppercase tracking-[0.12em] transition-colors ${
                      getCardVariant(baseCard.id) === "primary"
                        ? "bg-gold-500 text-night-950"
                        : "text-plum-300 hover:text-gold-300"
                    }`}
                  >
                    {AUTHOR_GEMINI_CARDS[baseCard.id].primaryVariantLabel ?? "Variante I"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCardVariant(baseCard.id, "alt")}
                    aria-pressed={getCardVariant(baseCard.id) === "alt"}
                    className={`min-h-[44px] rounded-lg px-2.5 py-1.5 font-display text-[11px] font-bold uppercase tracking-[0.12em] transition-colors ${
                      getCardVariant(baseCard.id) === "alt"
                        ? "bg-gold-500 text-night-950"
                        : "text-plum-300 hover:text-gold-300"
                    }`}
                  >
                    {AUTHOR_GEMINI_CARDS[baseCard.id].alternateVariantLabel ?? "Variante II"}
                  </button>
                </div>
              </div>
            )}

            <div className="mt-4 flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  openVoiceOracle({
                    title: `Diálogo sobre ${draftName.trim() || resolvedCard.name}`,
                    singleCard: {
                      ...resolvedCard,
                      name: draftName.trim() || resolvedCard.name,
                      description: draftDescription.trim() || resolvedCard.description,
                    },
                  })
                }
                className="min-h-[44px] w-full rounded-xl bg-gold-500 px-4 py-2 font-display text-[11px] font-bold uppercase tracking-[0.16em] text-night-950 shadow-md shadow-gold-500/15 transition-all hover:bg-gold-400 active:scale-[0.98]"
              >
                Hablar con el Oráculo sobre esta carta
              </button>

              {(forgedPreviewUrl || draftImageUrl) && (
                <button
                  type="button"
                  onClick={() =>
                    requestUploadCardImageToDrive({
                      name: `Carta Arcana - ${draftName.trim() || resolvedCard.name}`,
                      dataUrl: forgedPreviewUrl || draftImageUrl,
                    })
                  }
                  className="inline-flex min-h-[44px] items-center px-3 py-1 text-center font-display text-[11px] font-medium uppercase tracking-[0.14em] text-gold-400/90 transition-colors hover:text-gold-200"
                >
                  Respaldar lámina en Google Drive →
                </button>
              )}
            </div>
          </div>

          {/* Columna derecha: Pestañas de Subida/Edición vs Forja con Gemini */}
          <div className="flex min-w-0 flex-col">
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-gold-700/45 bg-night-900/80 p-1" role="tablist" aria-label="Herramientas del Taller de Láminas">
              <button
                type="button"
                role="tab"
                aria-selected={tab === "collection"}
                onClick={() => setTab("collection")}
                className={`min-h-[44px] rounded-lg px-3 py-2 font-display text-[11px] font-bold uppercase tracking-[0.15em] transition-all ${
                  tab === "collection"
                    ? "bg-gold-500 text-night-950"
                    : "text-plum-300 hover:text-gold-300"
                }`}
              >
                Subir / Personalizar
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "forge"}
                onClick={() => setTab("forge")}
                className={`min-h-[44px] rounded-lg px-3 py-2 font-display text-[11px] font-bold uppercase tracking-[0.15em] transition-all ${
                  tab === "forge"
                    ? "bg-gold-500 text-night-950"
                    : "text-plum-300 hover:text-gold-300"
                }`}
              >
                Forjar o Editar Arte
              </button>
            </div>

            {statusMsg && (
              <div
                role="status"
                className={`mt-4 rounded-xl border px-4 py-3 text-base italic ${
                  statusMsg.tone === "rose"
                    ? "border-rose-400/50 bg-rose-400/10 text-rose-400"
                    : "border-gold-500/50 bg-gold-500/10 text-gold-200"
                }`}
              >
                {statusMsg.text}
              </div>
            )}

            {tab === "collection" ? (
              <form onSubmit={handleSaveMetadata} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="studio-card-select"
                    className="font-display text-[11px] font-bold uppercase tracking-[0.22em] text-plum-300"
                  >
                    Arcano del mazo (78 cartas)
                  </label>
                  <select
                    id="studio-card-select"
                    value={baseCard.id}
                    onChange={(e) => setSelectedCardId(e.target.value)}
                    className="mt-1.5 min-h-[46px] w-full rounded-xl border border-gold-700/50 bg-night-900/90 px-4 py-2.5 text-base text-ivory focus:border-gold-400 focus:outline-none"
                  >
                    {DECK.map((c) => {
                      const r = resolveCard(c);
                      const badge = customOverrides[c.id] ? " ★" : "";
                      return (
                        <option key={c.id} value={c.id}>
                          {r.name} ({suitLabels[c.suit]}){badge}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* Acción de subida: 1 botón principal y enlace discreto para Google Drive */}
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleLocalFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-gold-500 px-5 py-2.5 font-display text-[11px] font-bold uppercase tracking-[0.18em] text-night-950 shadow-md shadow-gold-500/15 transition-all hover:bg-gold-400 active:scale-[0.98]"
                  >
                    Subir lámina desde tu dispositivo
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenDriveImages}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 px-3 py-2 text-center font-display text-[11px] font-medium uppercase tracking-[0.14em] text-gold-400/90 transition-colors hover:text-gold-200"
                  >
                    <span>o desde Google Drive →</span>
                  </button>
                </div>

                {/* Selector de imágenes de Google Drive */}
                {drivePickerOpen && (
                  <div className="rounded-xl border border-gold-600/45 bg-night-950/90 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-display text-[11px] font-bold uppercase tracking-[0.2em] text-gold-400">
                        Elige una imagen de tu Google Drive
                      </p>
                      <button
                        type="button"
                        onClick={() => setDrivePickerOpen(false)}
                        className="min-h-[44px] px-3 font-display text-xs text-plum-300 hover:text-ivory"
                      >
                        Cerrar ✕
                      </button>
                    </div>
                    {loadingDriveImages ? (
                      <p className="py-4 text-base italic text-plum-300">
                        Buscando ilustraciones en tu Google Drive…
                      </p>
                    ) : driveImages.length === 0 ? (
                      <p className="py-4 text-base italic text-plum-300">
                        No se encontraron imágenes recientes en tu Google Drive.
                      </p>
                    ) : (
                      <div className="mt-3 max-h-48 space-y-2 overflow-y-auto pr-1">
                        {driveImages.map((img) => (
                          <div
                            key={img.id}
                            className="flex items-center justify-between gap-3 rounded-lg border border-gold-700/35 bg-night-900/80 px-3.5 py-2.5"
                          >
                            <span className="truncate text-base text-ivory">
                              {img.name}
                            </span>
                            <button
                              type="button"
                              disabled={importingFileId === img.id}
                              onClick={() => handleImportDriveImage(img)}
                              className="min-h-[44px] shrink-0 rounded-lg bg-gold-500 px-3.5 py-2 font-display text-[11px] font-bold uppercase tracking-[0.14em] text-night-950 disabled:opacity-50"
                            >
                              {importingFileId === img.id ? "Importando…" : "Usar carta"}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="card-custom-name"
                      className="font-display text-[11px] font-bold uppercase tracking-[0.22em] text-plum-300"
                    >
                      Nombre personalizado
                    </label>
                    <input
                      id="card-custom-name"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      className="mt-1.5 min-h-[46px] w-full rounded-xl border border-gold-700/50 bg-night-900/90 px-4 py-2.5 text-base text-ivory focus:border-gold-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="card-framing"
                      className="font-display text-[11px] font-bold uppercase tracking-[0.22em] text-plum-300"
                    >
                      Encuadre de lámina
                    </label>
                    <select
                      id="card-framing"
                      value={draftFraming}
                      onChange={(e) => setDraftFraming(e.target.value as CardFraming)}
                      className="mt-1.5 min-h-[46px] w-full rounded-xl border border-gold-700/50 bg-night-900/90 px-4 py-2.5 text-base text-ivory focus:border-gold-400 focus:outline-none"
                    >
                      <option value="square-wide">
                        Lámina 1:1 ancha (marco amplio)
                      </option>
                      <option value="square-sheet">
                        Lámina 1:1 estándar (recorta márgenes laterales)
                      </option>
                      <option value="square-inset">
                        Lámina 1:1 con margen perimetral
                      </option>
                      <option value="square-tall">
                        Lámina 1:1 esbelta alta
                      </option>
                      <option value="square-compact">
                        Lámina 1:1 compacta (recorte ajustado)
                      </option>
                      <option value="full-bleed">
                        Arte vertical completo (2:3 / 3:4)
                      </option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="card-custom-desc"
                    className="font-display text-[11px] font-bold uppercase tracking-[0.22em] text-plum-300"
                  >
                    Significado e intuición personal
                  </label>
                  <textarea
                    id="card-custom-desc"
                    rows={3}
                    value={draftDescription}
                    onChange={(e) => setDraftDescription(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-gold-700/50 bg-night-900/90 px-4 py-2.5 text-base text-ivory focus:border-gold-400 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="submit"
                    className="min-h-[46px] rounded-xl bg-gold-500 px-6 py-2.5 font-display text-[11px] font-bold uppercase tracking-[0.18em] text-night-950 transition-all hover:brightness-110"
                  >
                    Guardar cambios en la carta
                  </button>
                  {userOverrides[baseCard.id] && (
                    <button
                      type="button"
                      onClick={() => restoreDefaultCard(baseCard.id)}
                      className="min-h-[46px] rounded-xl border border-rose-400/50 px-4 py-2.5 font-display text-[11px] font-semibold uppercase tracking-[0.16em] text-rose-400 hover:bg-rose-400/10"
                    >
                      Restaurar lámina original
                    </button>
                  )}
                </div>
              </form>
            ) : (
              <form onSubmit={handleForgeSubmit} className="mt-5 space-y-4">
                <div className="grid grid-cols-2 gap-2" role="group" aria-label="Modo de forja">
                  <button
                    type="button"
                    aria-pressed={forgeMode === "create"}
                    onClick={() => setForgeMode("create")}
                    className={`min-h-[44px] rounded-xl border px-3 py-2 font-display text-[11px] font-semibold uppercase tracking-[0.15em] transition-colors ${
                      forgeMode === "create"
                        ? "border-gold-400 bg-gold-500/20 text-gold-200"
                        : "border-gold-700/45 text-plum-300 hover:text-gold-300"
                    }`}
                  >
                    Crear nueva lámina
                  </button>
                  <button
                    type="button"
                    aria-pressed={forgeMode === "edit"}
                    onClick={() => setForgeMode("edit")}
                    className={`min-h-[44px] rounded-xl border px-3 py-2 font-display text-[11px] font-semibold uppercase tracking-[0.15em] transition-colors ${
                      forgeMode === "edit"
                        ? "border-gold-400 bg-gold-500/20 text-gold-200"
                        : "border-gold-700/45 text-plum-300 hover:text-gold-300"
                    }`}
                  >
                    Editar carta actual
                  </button>
                </div>

                <div>
                  <span className="font-display text-[11px] font-bold uppercase tracking-[0.22em] text-plum-300">
                    Estilo artístico del mazo
                  </span>
                  <div className="mt-1.5 grid gap-2 sm:grid-cols-3" role="group" aria-label="Estilo artístico del mazo">
                    {(
                      [
                        ["celtic-arcana", "Celta · Autor"],
                        ["midnight-gold", "Oro y Medianoche"],
                        ["free", "Estilo libre"],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={stylePreset === key}
                        onClick={() => setStylePreset(key)}
                        className={`min-h-[44px] rounded-xl border px-3 py-2 font-display text-[11px] font-bold uppercase tracking-[0.13em] transition-colors ${
                          stylePreset === key
                            ? "border-gold-400 bg-gold-500 text-night-950"
                            : "border-gold-700/45 bg-night-900/60 text-plum-300 hover:text-gold-300"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="forge-prompt"
                    className="font-display text-[11px] font-bold uppercase tracking-[0.22em] text-plum-300"
                  >
                    {forgeMode === "edit"
                      ? `Instrucción para transformar «${draftName || resolvedCard.name}»`
                      : `Visión simbólica para «${draftName || resolvedCard.name}»`}
                  </label>
                  <textarea
                    id="forge-prompt"
                    rows={4}
                    value={forgePrompt}
                    onChange={(e) => setForgePrompt(e.target.value)}
                    placeholder={
                      forgeMode === "edit"
                        ? "Ej. Añade auroras doradas sobre el agua, luciérnagas místicas y una luna creciente en lo alto…"
                        : "Ej. Una sacerdotisa submarina rodeada de corales luminosos sosteniendo una llave de oro celta…"
                    }
                    className="mt-1.5 w-full rounded-xl border border-gold-700/50 bg-night-900/90 px-4 py-3 text-base text-ivory placeholder:italic placeholder:text-plum-400 focus:border-gold-400 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={forging}
                    className="min-h-[48px] rounded-xl bg-gold-500 px-6 py-3 font-display text-[11px] font-bold uppercase tracking-[0.18em] text-night-950 transition-all hover:brightness-110 disabled:cursor-wait disabled:opacity-60"
                  >
                    {forging
                      ? "Forjando nueva lámina…"
                      : forgeMode === "edit"
                      ? "Transformar ilustración"
                      : "Forjar nueva ilustración"}
                  </button>

                  {forgedPreviewUrl && (
                    <>
                      <button
                        type="button"
                        onClick={handleApplyForgedCard}
                        className="min-h-[48px] rounded-xl border-2 border-gold-300 bg-gold-500/20 px-5 py-3 font-display text-[11px] font-bold uppercase tracking-[0.18em] text-gold-200 transition-colors hover:bg-gold-500 hover:text-night-950"
                      >
                        ✓ Aplicar al mazo
                      </button>
                      <button
                        type="button"
                        onClick={() => setForgedPreviewUrl(null)}
                        className="min-h-[48px] rounded-xl border border-gold-700/50 px-4 py-3 font-display text-[11px] uppercase tracking-[0.16em] text-plum-300 hover:text-ivory"
                      >
                        Descartar
                      </button>
                    </>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>

        <Reveal className="mt-14">
          <GoldRule />
        </Reveal>
      </div>
    </section>
  );
}
