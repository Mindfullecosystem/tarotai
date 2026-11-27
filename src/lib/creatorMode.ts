const CREATOR_MODE_KEY = "arcana_creator_mode_v1";

export function resolveInitialCreatorMode(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const params = new URLSearchParams(window.location.search);
    const paramVal = params.get("creador");
    if (paramVal === "1" || paramVal === "true") {
      window.sessionStorage.setItem(CREATOR_MODE_KEY, "1");
      return true;
    }
    if (paramVal === "0" || paramVal === "false") {
      window.sessionStorage.removeItem(CREATOR_MODE_KEY);
      return false;
    }
    return window.sessionStorage.getItem(CREATOR_MODE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setCreatorModeEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (enabled) {
      window.sessionStorage.setItem(CREATOR_MODE_KEY, "1");
    } else {
      window.sessionStorage.removeItem(CREATOR_MODE_KEY);
    }
    window.dispatchEvent(
      new CustomEvent("arcana:creator-mode-change", { detail: { enabled } })
    );
  } catch {
    // ignore storage errors
  }
}

export function formatMicrophoneError(err: unknown): string {
  const name = err instanceof Error ? err.name : "";
  const msg = err instanceof Error ? err.message : String(err ?? "");

  if (
    name === "NotAllowedError" ||
    name === "PermissionDeniedError" ||
    /permission/i.test(msg)
  ) {
    return "Permite el acceso al micrófono en tu navegador para hablar en vivo, o consulta al Oráculo por escrito aquí debajo.";
  }

  if (
    name === "NotFoundError" ||
    name === "DevicesNotFoundError" ||
    /device not found/i.test(msg) ||
    /not found/i.test(msg) ||
    /mediaDevices/i.test(msg)
  ) {
    return "No detectamos ningún micrófono conectado en este dispositivo. Puedes escribir tu consulta aquí debajo y pulsar «Escuchar» en cada respuesta del Oráculo.";
  }

  if (name === "NotReadableError" || name === "TrackStartError") {
    return "Tu micrófono está siendo utilizado por otra aplicación en este momento. Puedes escribir tu consulta aquí debajo mientras tanto.";
  }

  return "El micrófono no está disponible en este navegador ahora mismo. Escribe tu consulta debajo y pulsa «Escuchar» para oír al Oráculo.";
}
