import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  Copy,
  Mic,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import {
  calculateTarotBirthProfile,
  type TarotBirthProfile,
} from "../lib/birthCard";
import { useCustomDeck } from "../context/CustomDeckContext";
import { useWorkspace } from "../context/WorkspaceContext";
import { buildCustomNoteReading } from "../services/readingSheetExportService";
import CardFace from "./CardFace";

interface BirthCardModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const STORAGE_KEY = "arcana_birth_date_v1";

export default function BirthCardModal({
  isOpen,
  onClose,
}: BirthCardModalProps) {
  const { resolveCard, openVoiceOracle } = useCustomDeck();
  const { upsertSessionReading } = useWorkspace();

  const [birthDate, setBirthDate] = useState<string>(() => {
    if (typeof window === "undefined") return "1994-06-21";
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved && /^\d{4}-\d{2}-\d{2}$/.test(saved)) return saved;
    } catch {
      // ignore
    }
    return "1994-06-21";
  });

  const [copied, setCopied] = useState(false);
  const [savedToJournal, setSavedToJournal] = useState(false);

  const profile = useMemo<TarotBirthProfile | null>(() => {
    if (!birthDate) return null;
    const parts = birthDate.split("-");
    if (parts.length !== 3) return null;
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10);
    const day = parseInt(parts[2], 10);
    if (isNaN(year) || isNaN(month) || isNaN(day)) return null;
    return calculateTarotBirthProfile(day, month, year);
  }, [birthDate]);

  const handleDateChange = (newDate: string) => {
    setBirthDate(newDate);
    setSavedToJournal(false);
    try {
      window.localStorage.setItem(STORAGE_KEY, newDate);
    } catch {
      // ignore
    }
  };

  const resolvedPrimary = useMemo(
    () => (profile ? resolveCard(profile.primaryCard) : null),
    [profile, resolveCard]
  );

  const resolvedSoul = useMemo(
    () =>
      profile?.soulCard ? resolveCard(profile.soulCard) : null,
    [profile, resolveCard]
  );

  const handleCopy = async () => {
    if (!profile || !resolvedPrimary) return;
    const text = [
      `🌟 Mi Arcano Natal en Arcana · ${profile.dateIso}`,
      `Arcano de Vida: ${resolvedPrimary.name} (${profile.primaryNumeral})`,
      profile.soulNumeral && resolvedSoul
        ? `Arcano del Alma: ${resolvedSoul.name} (${profile.soulNumeral})`
        : null,
      `Signo Solar: ${profile.zodiacSign.name} (${profile.zodiacSign.element} · ${profile.zodiacSign.planet})`,
      `Misión de Vida: ${profile.lifeGift}`,
      `Desafío Álmico: ${profile.soulChallenge}`,
      `Mantra de Anclaje: ${profile.anchorMantra}`,
      `https://ais-dev-ydk6jktnf2gljx7qun2cr3-245491840265.europe-west2.run.app`,
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // ignore
    }
  };

  const handleSaveToJournal = () => {
    if (!profile || !resolvedPrimary) return;
    const reading = buildCustomNoteReading({
      question: `Mi Arcano Natal: ${resolvedPrimary.name} (${profile.primaryNumeral})`,
      cardsText: resolvedSoul
        ? `${resolvedPrimary.name} + ${resolvedSoul.name}`
        : resolvedPrimary.name,
      notes: [
        `Fecha natal: ${profile.dateIso}`,
        `Signo: ${profile.zodiacSign.name} (${profile.zodiacSign.element} · ${profile.zodiacSign.planet})`,
        `Don de vida: ${profile.lifeGift}`,
        `Desafío: ${profile.soulChallenge}`,
        `Mantra: ${profile.anchorMantra}`,
      ].join(" · "),
    });

    upsertSessionReading({
      ...reading,
      spreadLabel: "Arcano Natal & Sendero de Vida",
    });
    setSavedToJournal(true);
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[85] flex items-end justify-center p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Calculadora de Arcano Natal y Sendero de Vida"
    >
      <button
        type="button"
        className="backdrop-in absolute inset-0 bg-night-950/94"
        onClick={onClose}
        aria-label="Cerrar modal"
      />

      <div className="modal-in relative max-h-[92dvh] w-full max-w-4xl overflow-y-auto overscroll-contain rounded-t-2xl border border-gold-600/50 bg-night-900 shadow-[0_40px_90px_rgba(0,0,0,0.85)] sm:rounded-2xl">
        {/* Header decorativo */}
        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-gold-700/35 bg-night-950/90 px-6 py-4 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-gold-600/40 bg-gold-500/10 text-gold-300">
              <Star className="h-4 w-4" />
            </span>
            <div>
              <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-gold-400">
                Astrología & Numerología Hermética
              </p>
              <h3 className="font-display text-lg font-bold text-ivory sm:text-xl">
                Tu Arcano Natal & Sendero de Vida
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-gold-600/40 bg-night-900 text-gold-300 transition-colors hover:bg-gold-500 hover:text-night-950"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Formulario de fecha de nacimiento */}
        <div className="border-b border-gold-700/20 bg-night-950/60 px-6 py-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-md">
              <label
                htmlFor="birth-date-picker"
                className="block font-display text-xs font-semibold uppercase tracking-[0.16em] text-gold-300"
              >
                Introduce tu fecha de nacimiento
              </label>
              <p className="mt-1 text-sm italic text-plum-300">
                Calcula la reducción teosófica sagrada (1–22) según la tradición
                hermética de Mary K. Greer.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="relative">
                <input
                  id="birth-date-picker"
                  type="date"
                  value={birthDate}
                  min="1910-01-01"
                  max="2035-12-31"
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="rounded-xl border border-gold-600/50 bg-night-900 px-4 py-2 font-display text-sm font-semibold text-gold-200 shadow-inner focus:border-gold-400 focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Contenido revelado del Arcano Natal */}
        {profile && resolvedPrimary && (
          <div className="p-6 sm:p-8">
            <div className="grid grid-cols-1 items-start gap-8 md:grid-cols-[240px_1fr]">
              {/* Carta ilustrada principal */}
              <div className="flex flex-col items-center">
                <div className="w-44 sm:w-52">
                  <CardFace
                    card={resolvedPrimary}
                    className="pulse-glow aspect-[2/3] w-full rounded-xl shadow-2xl"
                  />
                </div>
                <div className="mt-3 text-center">
                  <p className="font-display text-xs font-bold uppercase tracking-[0.18em] text-gold-400">
                    Arcano Mayor {profile.primaryNumeral}
                  </p>
                  <p className="font-display text-lg font-bold text-ivory">
                    {resolvedPrimary.name}
                  </p>
                </div>

                {resolvedSoul && (
                  <div className="mt-4 flex w-full items-center gap-3 rounded-xl border border-gold-700/30 bg-night-950/70 p-2.5">
                    <div className="w-10 shrink-0">
                      <CardFace
                        card={resolvedSoul}
                        className="aspect-[2/3] w-full rounded"
                      />
                    </div>
                    <div className="min-w-0 flex-1 text-left">
                      <p className="font-display text-[10px] font-bold uppercase tracking-wider text-gold-400">
                        Arcano del Alma ({profile.soulNumeral})
                      </p>
                      <p className="truncate font-display text-xs font-bold text-gold-200">
                        {resolvedSoul.name}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Revelación interpretativa */}
              <div className="space-y-5">
                {/* Cabecera de afinidad astrológica */}
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-gold-700/30 bg-night-950/60 p-3.5 text-xs">
                  <span className="font-display font-bold uppercase tracking-wider text-gold-400">
                    Astro-vínculo:
                  </span>
                  <span className="text-ivory">
                    Sol en {profile.zodiacSign.name} ({profile.zodiacSign.dates})
                  </span>
                  <span aria-hidden="true" className="text-gold-600">·</span>
                  <span className="text-gold-200">
                    Elemento {profile.zodiacSign.element}
                  </span>
                  <span aria-hidden="true" className="text-gold-600">·</span>
                  <span className="text-parch">
                    Regente: {profile.zodiacSign.planet}
                  </span>
                </div>

                <div>
                  <h4 className="font-display text-2xl font-bold text-ivory">
                    {profile.esotericSummary}
                  </h4>
                  <p className="mt-2 text-base italic leading-relaxed text-parch sm:text-lg">
                    {resolvedPrimary.description}
                  </p>
                </div>

                <div className="grid gap-4 border-t border-gold-700/25 pt-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-gold-700/25 bg-night-950/50 p-4">
                    <p className="font-display text-xs font-bold tracking-[0.16em] text-gold-400">
                      Tu Don Natural (Misión de Vida)
                    </p>
                    <p className="mt-2 text-sm italic leading-relaxed text-parch">
                      {profile.lifeGift}
                    </p>
                  </div>
                  <div className="rounded-xl border border-gold-700/25 bg-night-950/50 p-4">
                    <p className="font-display text-xs font-bold tracking-[0.16em] text-rose-400">
                      Tu Desafío Álmico (Sombra a Integrar)
                    </p>
                    <p className="mt-2 text-sm italic leading-relaxed text-parch">
                      {profile.soulChallenge}
                    </p>
                  </div>
                </div>

                {/* Mantra de Anclaje */}
                <div className="rounded-xl border border-gold-600/40 bg-gold-500/10 p-4">
                  <p className="font-display text-xs font-bold uppercase tracking-[0.18em] text-gold-300">
                    Mantra de Anclaje Personal
                  </p>
                  <p className="mt-1 font-display text-base font-bold italic text-ivory sm:text-lg">
                    {profile.anchorMantra}
                  </p>
                </div>

                {/* Botones de acción */}
                <div className="flex flex-wrap items-center gap-3 border-t border-gold-700/25 pt-5">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gold-500 px-4 py-2 font-display text-xs font-bold tracking-wider text-night-950 transition-colors hover:bg-gold-400"
                  >
                    {copied ? (
                      <>
                        <Check className="h-4 w-4" />
                        ¡Copiado al portapapeles!
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        Copiar mi Carta Natal
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveToJournal}
                    disabled={savedToJournal}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-gold-600/50 bg-night-950/80 px-4 py-2 font-display text-xs font-semibold tracking-wider text-gold-200 transition-colors hover:border-gold-400 hover:text-gold-100 disabled:opacity-60"
                  >
                    {savedToJournal ? (
                      <>
                        <Check className="h-4 w-4 text-gold-400" />
                        Guardado en Mi Diario
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4 text-gold-400" />
                        Guardar en Mi Diario Lunar
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      openVoiceOracle({
                        title: `Consulta de Sendero · ${resolvedPrimary.name}`,
                        question: `¿Cómo encarno la misión de mi Arcano Natal (${resolvedPrimary.name}) en este momento de mi vida?`,
                        singleCard: resolvedPrimary,
                        extraNotes: `Arcano Natal: ${resolvedPrimary.name} (${profile.primaryNumeral})\nSigno: ${profile.zodiacSign.name}\nDon: ${profile.lifeGift}\nDesafío: ${profile.soulChallenge}`,
                      });
                    }}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-gold-700/40 bg-night-950/60 px-4 py-2 font-display text-xs font-semibold tracking-wider text-plum-300 transition-colors hover:text-gold-300"
                  >
                    <Mic className="h-4 w-4" />
                    Preguntar al Oráculo de Voz
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
