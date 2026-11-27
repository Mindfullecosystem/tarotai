import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { DECK, type DrawnCard, type Suit, type TarotCardData } from "../data/tarot";
import {
  AUTHOR_GEMINI_CARDS,
  buildMergedCustomOverrides,
  type CardArtVariant,
  type CardFraming,
  type CustomCardOverride,
} from "../data/customCards";
import {
  clearAllStoredCardOverrides,
  loadStoredCardOverrides,
  removeStoredCardOverride,
  saveStoredCardOverride,
} from "../lib/customDeckStorage";

import type { VoiceTranscriptSession } from "../lib/voiceTranscriptHistory";

export type DeckVisualMode = "custom" | "classic";

export interface VoiceOracleLaunchPayload {
  title?: string;
  question?: string;
  drawnCards?: DrawnCard[];
  singleCard?: TarotCardData;
  extraNotes?: string;
  resumeSession?: VoiceTranscriptSession;
}

const VARIANTS_STORAGE_KEY = "arcana_card_variants_v1";

function loadInitialCardVariants(): Record<string, CardArtVariant> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(VARIANTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Record<string, CardArtVariant> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v === "primary" || v === "alt") {
        clean[k] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

interface CustomDeckContextValue {
  deckMode: DeckVisualMode;
  setDeckMode: (mode: DeckVisualMode) => void;
  activeVariants: Record<string, CardArtVariant>;
  getCardVariant: (cardId: string) => CardArtVariant;
  setCardVariant: (cardId: string, variant: CardArtVariant) => void;
  toggleCardVariant: (cardId: string) => void;
  hasAlternateArt: (cardId: string) => boolean;
  useAltTresDeAguas: boolean;
  setUseAltTresDeAguas: (alt: boolean) => void;
  resolvedDeck: TarotCardData[];
  suitLabels: Record<Suit, string>;
  customOverrides: Record<string, CustomCardOverride>;
  userOverrides: Record<string, CustomCardOverride>;
  customizedCount: number;
  getCardArt: (cardId: string) => CustomCardOverride | undefined;
  resolveCard: (card: TarotCardData) => TarotCardData;
  saveCustomCard: (params: {
    cardId: string;
    imageUrl: string;
    framing: CardFraming;
    customName?: string;
    subtitle?: string;
    customDescription?: string;
    source: CustomCardOverride["source"];
  }) => Promise<void>;
  restoreDefaultCard: (cardId: string) => Promise<void>;
  resetAllUserCards: () => Promise<void>;
  // UI global launchers (Juego 3D, Voz del Oráculo, Taller de Cartas)
  isGameOpen: boolean;
  openGame: () => void;
  closeGame: () => void;
  isVoiceOracleOpen: boolean;
  voiceOraclePayload: VoiceOracleLaunchPayload | null;
  openVoiceOracle: (payload?: VoiceOracleLaunchPayload) => void;
  closeVoiceOracle: () => void;
  studioSelectedCardId: string;
  isStudioOpen: boolean;
  openStudio: () => void;
  closeStudio: () => void;
  focusCardInStudio: (cardId: string) => void;
  codexSelectedCardId: string | null;
  setCodexSelectedCardId: (cardId: string | null) => void;
  focusCardInCodex: (cardId: string) => void;
}

const CustomDeckContext = createContext<CustomDeckContextValue | null>(null);

export function CustomDeckProvider({ children }: { children: ReactNode }) {
  const [deckMode, setDeckMode] = useState<DeckVisualMode>("custom");
  const [activeVariants, setActiveVariants] = useState<
    Record<string, CardArtVariant>
  >(loadInitialCardVariants);
  const [userOverrides, setUserOverrides] = useState<
    Record<string, CustomCardOverride>
  >({});

  const [isGameOpen, setIsGameOpen] = useState(() => {
    if (typeof window === "undefined") return false;
    const params = new URLSearchParams(window.location.search);
    return params.get("autostart") === "1" || params.get("sanctuary") === "1";
  });
  const [isVoiceOracleOpen, setIsVoiceOracleOpen] = useState(false);
  const [voiceOraclePayload, setVoiceOraclePayload] =
    useState<VoiceOracleLaunchPayload | null>(null);
  const [studioSelectedCardId, setStudioSelectedCardId] =
    useState<string>("major-0");
  const [isStudioOpen, setIsStudioOpen] = useState(false);
  const [codexSelectedCardId, setCodexSelectedCardId] = useState<string | null>(
    null
  );

  useEffect(() => {
    loadStoredCardOverrides().then((stored) => {
      setUserOverrides(stored);
    });
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        VARIANTS_STORAGE_KEY,
        JSON.stringify(activeVariants)
      );
    } catch {
      // ignore storage quota errors
    }
  }, [activeVariants]);

  const getCardVariant = useCallback(
    (cardId: string): CardArtVariant =>
      activeVariants[cardId] === "alt" ? "alt" : "primary",
    [activeVariants]
  );

  const setCardVariant = useCallback(
    (cardId: string, variant: CardArtVariant) => {
      setActiveVariants((prev) => ({
        ...prev,
        [cardId]: variant,
      }));
    },
    []
  );

  const toggleCardVariant = useCallback((cardId: string) => {
    setActiveVariants((prev) => ({
      ...prev,
      [cardId]: prev[cardId] === "alt" ? "primary" : "alt",
    }));
  }, []);

  const hasAlternateArt = useCallback(
    (cardId: string) =>
      Boolean(AUTHOR_GEMINI_CARDS[cardId]?.alternateImageUrl) &&
      !userOverrides[cardId],
    [userOverrides]
  );

  const useAltTresDeAguas = activeVariants["copas-III"] === "alt";
  const setUseAltTresDeAguas = useCallback(
    (alt: boolean) => setCardVariant("copas-III", alt ? "alt" : "primary"),
    [setCardVariant]
  );

  const customOverrides = useMemo<Record<string, CustomCardOverride>>(
    () => buildMergedCustomOverrides(activeVariants, userOverrides),
    [activeVariants, userOverrides]
  );

  const getCardArt = useCallback(
    (cardId: string): CustomCardOverride | undefined => {
      if (deckMode === "classic") return undefined;
      return customOverrides[cardId];
    },
    [customOverrides, deckMode]
  );

  const resolveCard = useCallback(
    (card: TarotCardData): TarotCardData => {
      if (deckMode === "classic") return card;
      const ov = customOverrides[card.id];
      if (!ov) {
        if (card.suit === "copas") {
          return {
            ...card,
            name: card.name.replace("de Copas", "de Agua"),
          };
        }
        if (card.suit === "oros") {
          return {
            ...card,
            name: card.name.replace("de Oros", "de Tierra"),
          };
        }
        if (card.suit === "bastos") {
          return {
            ...card,
            name: card.name.replace("de Bastos", "de Fuego"),
          };
        }
        if (card.suit === "espadas") {
          return {
            ...card,
            name: card.name
              .replace("de Espadas", "de Viento")
              .replace(/^Sota /, "Paje ")
              .replace(/^Caballo /, "Caballero "),
          };
        }
        return card;
      }
      return {
        ...card,
        name: ov.customName?.trim() || card.name,
        description: ov.customDescription?.trim() || card.description,
      };
    },
    [customOverrides, deckMode]
  );

  const resolvedDeck = useMemo(
    () => DECK.map((c) => resolveCard(c)),
    [resolveCard]
  );

  const suitLabels = useMemo<Record<Suit, string>>(
    () =>
      deckMode === "custom"
        ? {
            major: "Arcanos Mayores",
            copas: "Agua · Copas",
            espadas: "Viento · Espadas",
            bastos: "Fuego · Bastos",
            oros: "Tierra · Oros",
          }
        : {
            major: "Arcanos Mayores",
            copas: "Copas · Agua",
            espadas: "Espadas · Aire",
            bastos: "Bastos · Fuego",
            oros: "Oros · Tierra",
          },
    [deckMode]
  );

  const saveCustomCard = useCallback(
    async (params: {
      cardId: string;
      imageUrl: string;
      framing: CardFraming;
      customName?: string;
      subtitle?: string;
      customDescription?: string;
      source: CustomCardOverride["source"];
    }) => {
      const next: CustomCardOverride = {
        cardId: params.cardId,
        imageUrl: params.imageUrl,
        framing: params.framing,
        customName: params.customName,
        subtitle: params.subtitle,
        customDescription: params.customDescription,
        source: params.source,
        updatedAt: new Date().toISOString(),
      };
      setUserOverrides((prev) => ({ ...prev, [params.cardId]: next }));
      setDeckMode("custom");
      await saveStoredCardOverride(next);
    },
    []
  );

  const restoreDefaultCard = useCallback(async (cardId: string) => {
    setUserOverrides((prev) => {
      const copy = { ...prev };
      delete copy[cardId];
      return copy;
    });
    await removeStoredCardOverride(cardId);
  }, []);

  const resetAllUserCards = useCallback(async () => {
    setUserOverrides({});
    await clearAllStoredCardOverrides();
  }, []);

  const openGame = useCallback(() => setIsGameOpen(true), []);
  const closeGame = useCallback(() => setIsGameOpen(false), []);

  const openVoiceOracle = useCallback((payload?: VoiceOracleLaunchPayload) => {
    setVoiceOraclePayload(payload ?? null);
    setIsVoiceOracleOpen(true);
  }, []);

  const closeVoiceOracle = useCallback(() => {
    setIsVoiceOracleOpen(false);
  }, []);

  const openStudio = useCallback(() => {
    setIsStudioOpen(true);
    window.setTimeout(() => {
      document.getElementById("taller")?.scrollIntoView({ behavior: "smooth" });
    }, 60);
  }, []);

  const closeStudio = useCallback(() => {
    setIsStudioOpen(false);
  }, []);

  const focusCardInStudio = useCallback((cardId: string) => {
    setStudioSelectedCardId(cardId);
    setIsStudioOpen(true);
    window.setTimeout(() => {
      document.getElementById("taller")?.scrollIntoView({ behavior: "smooth" });
    }, 60);
  }, []);

  const focusCardInCodex = useCallback((cardId: string) => {
    setCodexSelectedCardId(cardId);
  }, []);

  const value = useMemo<CustomDeckContextValue>(
    () => ({
      deckMode,
      setDeckMode,
      activeVariants,
      getCardVariant,
      setCardVariant,
      toggleCardVariant,
      hasAlternateArt,
      useAltTresDeAguas,
      setUseAltTresDeAguas,
      resolvedDeck,
      suitLabels,
      customOverrides,
      userOverrides,
      customizedCount: Object.keys(customOverrides).length,
      getCardArt,
      resolveCard,
      saveCustomCard,
      restoreDefaultCard,
      resetAllUserCards,
      isGameOpen,
      openGame,
      closeGame,
      isVoiceOracleOpen,
      voiceOraclePayload,
      openVoiceOracle,
      closeVoiceOracle,
      studioSelectedCardId,
      isStudioOpen,
      openStudio,
      closeStudio,
      focusCardInStudio,
      codexSelectedCardId,
      setCodexSelectedCardId,
      focusCardInCodex,
    }),
    [
      activeVariants,
      closeGame,
      closeStudio,
      closeVoiceOracle,
      codexSelectedCardId,
      customOverrides,
      deckMode,
      focusCardInCodex,
      focusCardInStudio,
      getCardArt,
      getCardVariant,
      hasAlternateArt,
      isGameOpen,
      isStudioOpen,
      isVoiceOracleOpen,
      openGame,
      openStudio,
      openVoiceOracle,
      resetAllUserCards,
      resolveCard,
      resolvedDeck,
      restoreDefaultCard,
      saveCustomCard,
      setCardVariant,
      setUseAltTresDeAguas,
      studioSelectedCardId,
      suitLabels,
      toggleCardVariant,
      useAltTresDeAguas,
      userOverrides,
      voiceOraclePayload,
    ]
  );

  return (
    <CustomDeckContext.Provider value={value}>
      {children}
    </CustomDeckContext.Provider>
  );
}

export function useCustomDeck() {
  const ctx = useContext(CustomDeckContext);
  if (!ctx) {
    throw new Error("useCustomDeck debe usarse dentro de CustomDeckProvider");
  }
  return ctx;
}
