import { useEffect } from "react";
import { createPortal } from "react-dom";
import { acquireScrollLock } from "../lib/scrollLock";

export interface ConfirmWorkspaceAction {
  title: string;
  description: string;
  details?: string[];
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => Promise<void> | void;
}

export default function ConfirmWorkspaceModal({
  action,
  busy = false,
  onClose,
}: {
  action: ConfirmWorkspaceAction;
  busy?: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    const releaseScroll = acquireScrollLock();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      releaseScroll();
    };
  }, [busy, onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={action.title}
    >
      <button
        type="button"
        className="backdrop-in absolute inset-0 bg-night-950/88 backdrop-blur-sm"
        onClick={() => !busy && onClose()}
        aria-label="Cancelar"
      />
      <div className="modal-in relative w-full max-w-md overflow-hidden rounded-xl border border-gold-600/50 bg-night-800 shadow-[0_40px_90px_rgba(0,0,0,0.8)]">
        <div
          className={`h-1 w-full bg-gradient-to-r ${
            action.destructive
              ? "from-rose-400/60 via-rose-400 to-rose-400/60"
              : "from-gold-700 via-gold-300 to-gold-700"
          }`}
        />
        <div className="p-6 md:p-7">
          <p className="font-display text-[11px] font-semibold uppercase tracking-[0.35em] text-gold-400">
            Confirmación de Google Workspace
          </p>
          <h3 className="mt-2 font-display text-2xl font-bold text-ivory">
            {action.title}
          </h3>
          <p className="mt-3 text-lg italic leading-relaxed text-parch">
            {action.description}
          </p>

          {action.details && action.details.length > 0 && (
            <ul className="mt-4 space-y-1.5 rounded-lg border border-gold-700/40 bg-night-900/70 p-3.5 text-[15px] text-ivory">
              {action.details.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-gold-400">✳</span>
                  <span className="break-words">{item}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-6 flex flex-col-reverse justify-end gap-2.5 sm:flex-row sm:gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full border border-gold-600/50 px-5 py-2.5 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-plum-300 transition-colors hover:border-gold-400 hover:text-ivory disabled:opacity-50 sm:w-auto"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={action.onConfirm}
              className={`inline-flex min-h-[44px] w-full items-center justify-center rounded-full px-6 py-2.5 font-display text-[11px] font-bold uppercase tracking-[0.2em] transition-all disabled:cursor-wait disabled:opacity-70 sm:w-auto ${
                action.destructive
                  ? "bg-rose-400 text-night-950 hover:brightness-110"
                  : "bg-gold-500 text-night-950 hover:brightness-110"
              }`}
            >
              {busy ? "Procesando…" : action.confirmLabel ?? "Confirmar"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
