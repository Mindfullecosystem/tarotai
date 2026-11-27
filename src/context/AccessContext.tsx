import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  applyCompletedSpread,
  applyEmailUnlock,
  applyOracleWrittenTurnUsed,
  applyPassActivation,
  applyVoiceSecondsUsed,
  createInitialAccessQuotaState,
  evaluateSpreadAccess,
  evaluateVoiceOracleAccess,
  formatPassExpiry,
  getCatalogPlanById,
  isPassActive,
  isValidEmail,
  mergeServerPassStatus,
  sanitizeAccessQuotaState,
  type AccessQuotaState,
  type CatalogPlan,
  type SpreadAccessEvaluation,
  type VoiceOracleAccessEvaluation,
} from "../lib/accessQuota";

const ACCESS_STORAGE_KEY = "arcana_access_quota_v1";

function loadInitialAccessState(): AccessQuotaState {
  if (typeof window === "undefined") {
    return createInitialAccessQuotaState();
  }
  try {
    const raw = window.localStorage.getItem(ACCESS_STORAGE_KEY);
    if (!raw) return createInitialAccessQuotaState();
    return sanitizeAccessQuotaState(JSON.parse(raw));
  } catch {
    return createInitialAccessQuotaState();
  }
}

export interface LeadCapturePayload {
  email: string;
  name?: string;
  source: string;
  planId?: string;
  modality?: string;
  schedule?: string;
  topic?: string;
  shippingAddress?: string;
}

interface AccessContextValue {
  quotaState: AccessQuotaState;
  hasActivePass: boolean;
  passExpiryLabel: string | null;
  checkSpreadAccess: (cardCount: number) => SpreadAccessEvaluation;
  recordCompletedSpread: (cardCount: number) => void;
  unlockWithEmail: (
    email: string,
    name?: string,
    source?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  activateDigitalPass: (params?: { email?: string; name?: string }) => void;
  restorePassByEmail: (
    email: string
  ) => Promise<{ ok: boolean; active: boolean; message: string }>;
  submitLeadRecord: (payload: LeadCapturePayload) => Promise<void>;
  voiceAccess: VoiceOracleAccessEvaluation;
  recordVoiceSeconds: (seconds?: number) => void;
  recordOracleWrittenTurn: () => void;
  checkoutPlan: CatalogPlan | null;
  checkoutTopicPrefill: string | null;
  openCheckout: (
    planOrId: CatalogPlan | string,
    opts?: { prefillTopic?: string }
  ) => void;
  closeCheckout: () => void;
}

const AccessContext = createContext<AccessContextValue | null>(null);

export function AccessProvider({ children }: { children: ReactNode }) {
  const [quotaState, setQuotaState] = useState<AccessQuotaState>(
    loadInitialAccessState
  );
  const [checkoutPlan, setCheckoutPlan] = useState<CatalogPlan | null>(null);
  const [checkoutTopicPrefill, setCheckoutTopicPrefill] = useState<string | null>(
    null
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        ACCESS_STORAGE_KEY,
        JSON.stringify(quotaState)
      );
    } catch {
      // ignore storage errors
    }
  }, [quotaState]);

  const submitLeadRecord = useCallback(async (payload: LeadCapturePayload) => {
    try {
      await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch {
      // El estado local ya protege la experiencia de quien consulta
    }
  }, []);

  const checkSpreadAccess = useCallback(
    (cardCount: number): SpreadAccessEvaluation =>
      evaluateSpreadAccess(quotaState, cardCount),
    [quotaState]
  );

  const recordCompletedSpread = useCallback((cardCount: number) => {
    setQuotaState((prev) => applyCompletedSpread(prev, cardCount));
  }, []);

  const unlockWithEmail = useCallback(
    async (
      email: string,
      name: string = "",
      source: string = "reading-second-spread"
    ): Promise<{ ok: boolean; error?: string }> => {
      const cleanEmail = email.trim().toLowerCase();
      if (!isValidEmail(cleanEmail)) {
        return {
          ok: false,
          error:
            "Escribe un correo electrónico válido para desbloquear tu lectura gratuita.",
        };
      }
      setQuotaState((prev) => applyEmailUnlock(prev, cleanEmail, name));
      void submitLeadRecord({
        email: cleanEmail,
        name: name.trim(),
        source,
      });
      return { ok: true };
    },
    [submitLeadRecord]
  );

  const activateDigitalPass = useCallback(
    (params?: { email?: string; name?: string }) => {
      setQuotaState((prev) => applyPassActivation(prev, params));
      const cleanEmail = params?.email?.trim().toLowerCase() ?? "";
      if (isValidEmail(cleanEmail)) {
        void fetch("/api/pass/activate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: cleanEmail,
            name: params?.name?.trim() || "",
          }),
        }).catch(() => {
          // El pase queda activado localmente aunque falle la red
        });
      }
    },
    []
  );

  const restorePassByEmail = useCallback(
    async (
      email: string
    ): Promise<{ ok: boolean; active: boolean; message: string }> => {
      const cleanEmail = email.trim().toLowerCase();
      if (!isValidEmail(cleanEmail)) {
        return {
          ok: false,
          active: false,
          message: "Introduce un correo electrónico válido para buscar tu Pase.",
        };
      }

      if (
        quotaState.memberEmail.toLowerCase() === cleanEmail &&
        isPassActive(quotaState)
      ) {
        const exp = formatPassExpiry(quotaState);
        return {
          ok: true,
          active: true,
          message: exp
            ? `Tu Pase «Círculo Lunar» ya está activo hasta el ${exp}.`
            : "Tu Pase «Círculo Lunar» ya está activo en este dispositivo.",
        };
      }

      try {
        const res = await fetch(
          `/api/pass/status?email=${encodeURIComponent(cleanEmail)}`
        );
        const data = (await res.json()) as {
          active?: boolean;
          email?: string;
          name?: string;
          expiresAtIso?: string;
          error?: string;
        };
        if (!res.ok) {
          return {
            ok: false,
            active: false,
            message:
              data.error ||
              "No pudimos consultar el estado de tu Pase en este momento.",
          };
        }

        if (data.active && data.expiresAtIso) {
          const nextState = mergeServerPassStatus(quotaState, {
            email: data.email || cleanEmail,
            name: data.name,
            expiresAtIso: data.expiresAtIso,
          });
          setQuotaState(nextState);
          const exp = formatPassExpiry(nextState);
          return {
            ok: true,
            active: true,
            message: exp
              ? `¡Pase recuperado! Tu acceso ilimitado está activo hasta el ${exp}.`
              : "¡Pase recuperado y activo por 30 días!",
          };
        }

        return {
          ok: true,
          active: false,
          message: `No encontramos un Pase activo vinculado a ${cleanEmail}. Si acabas de abonarlo, usa «Ya he abonado en SumUp» en la ventana del Pase.`,
        };
      } catch {
        return {
          ok: false,
          active: false,
          message:
            "Error de conexión al buscar tu Pase. Inténtalo de nuevo en unos segundos.",
        };
      }
    },
    [quotaState]
  );

  const recordVoiceSeconds = useCallback((seconds: number = 1) => {
    setQuotaState((prev) => applyVoiceSecondsUsed(prev, seconds));
  }, []);

  const recordOracleWrittenTurn = useCallback(() => {
    setQuotaState((prev) => applyOracleWrittenTurnUsed(prev));
  }, []);

  const openCheckout = useCallback(
    (planOrId: CatalogPlan | string, opts?: { prefillTopic?: string }) => {
      if (typeof planOrId === "string") {
        setCheckoutPlan(getCatalogPlanById(planOrId));
      } else {
        setCheckoutPlan(planOrId);
      }
      setCheckoutTopicPrefill(opts?.prefillTopic?.trim() || null);
    },
    []
  );

  const closeCheckout = useCallback(() => {
    setCheckoutPlan(null);
    setCheckoutTopicPrefill(null);
  }, []);

  const hasActivePass = useMemo(() => isPassActive(quotaState), [quotaState]);
  const passExpiryLabel = useMemo(
    () => formatPassExpiry(quotaState),
    [quotaState]
  );
  const voiceAccess = useMemo(
    () => evaluateVoiceOracleAccess(quotaState),
    [quotaState]
  );

  const value = useMemo<AccessContextValue>(
    () => ({
      quotaState,
      hasActivePass,
      passExpiryLabel,
      checkSpreadAccess,
      recordCompletedSpread,
      unlockWithEmail,
      activateDigitalPass,
      restorePassByEmail,
      submitLeadRecord,
      voiceAccess,
      recordVoiceSeconds,
      recordOracleWrittenTurn,
      checkoutPlan,
      checkoutTopicPrefill,
      openCheckout,
      closeCheckout,
    }),
    [
      activateDigitalPass,
      checkSpreadAccess,
      checkoutPlan,
      checkoutTopicPrefill,
      closeCheckout,
      hasActivePass,
      openCheckout,
      passExpiryLabel,
      quotaState,
      recordCompletedSpread,
      recordOracleWrittenTurn,
      recordVoiceSeconds,
      restorePassByEmail,
      submitLeadRecord,
      unlockWithEmail,
      voiceAccess,
    ]
  );

  return (
    <AccessContext.Provider value={value}>{children}</AccessContext.Provider>
  );
}

export function useAccess() {
  const ctx = useContext(AccessContext);
  if (!ctx) {
    throw new Error("useAccess debe usarse dentro de AccessProvider");
  }
  return ctx;
}
