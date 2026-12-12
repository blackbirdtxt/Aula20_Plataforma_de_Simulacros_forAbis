"use client";

import { useEffect, useRef, useState } from "react";
import { BeeMark } from "@/components/ui/BeeMark";

const PHASE_1_MS = 1100;
const PHASE_2_MS = 1200;

type SaveModalPhase = "saving" | "success" | "closing";

interface SaveSuccessModalProps {
  open: boolean;
  /** Mensaje de la fase de éxito. Ej.: "¡Cambios guardados con éxito!" */
  message?: string;
  /** Texto de la fase de guardado. */
  savingLabel?: string;
  /** Duración de la fase "Guardando cambios..." (ms). */
  savingMs?: number;
  /** Duración de la fase de éxito antes de cerrar (ms). */
  successMs?: number;
  onFinished?: () => void;
}

/**
 * Pop-up animado de guardado y confirmación.
 * Fase 1 (0 – 1100 ms): abejita dentro de un aro dorado con 3 giros suaves
 * (rotate 1080°, GPU) y texto "Guardando cambios...".
 * Fase 2 (1100 – 2300 ms): transición spring a un check verde esmeralda
 * animado con el título de éxito; luego se cierra suavemente.
 */
export function SaveSuccessModal({
  open,
  message = "¡Cambios guardados con éxito!",
  savingLabel = "Guardando cambios...",
  savingMs = PHASE_1_MS,
  successMs = PHASE_2_MS,
  onFinished,
}: SaveSuccessModalProps) {
  const [phase, setPhase] = useState<SaveModalPhase>("saving");
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    if (!open) return;
    const timers = timersRef.current;

    // Diferido un tick para evitar renders en cascada sincronizados.
    const kickoff = window.setTimeout(() => {
      setPhase("saving");
      const t1 = window.setTimeout(() => setPhase("success"), savingMs);
      const t2 = window.setTimeout(
        () => setPhase("closing"),
        savingMs + successMs
      );
      const t3 = window.setTimeout(
        () => onFinished?.(),
        savingMs + successMs + 280
      );
      timers.push(t1, t2, t3);
    }, 0);
    timers.push(kickoff);

    return () => {
      for (const id of timers.splice(0)) {
        window.clearTimeout(id);
      }
    };
  }, [open, savingMs, successMs, onFinished]);

  if (!open) return null;

  const isSaving = phase === "saving";
  const cardAnimation =
    phase === "closing" ? "save-modal-out" : "animate-modal-pop";

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={isSaving ? savingLabel : message}
      className="fixed inset-0 z-[115] flex items-center justify-center p-4"
    >
      {/* Backdrop difuminado ligero */}
      <div className="animate-backdrop-fade absolute inset-0 bg-slate-950/35 backdrop-blur-[3px]" />

      <div
        className={`${cardAnimation} relative w-full max-w-sm rounded-2xl border border-slate-200 bg-white px-6 py-7 text-center shadow-2xl dark:border-slate-700 dark:bg-slate-900`}
      >
        <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
          {isSaving ? (
            <>
              {/* Aro dorado con 3 giros suaves (1080°) acelerados por GPU */}
              <span
                aria-hidden="true"
                className="save-spin-ring absolute inset-0 rounded-full border-[3px] border-amber-200 dark:border-amber-500/25"
                style={{
                  borderTopColor: "#F59E0B",
                  borderRightColor: "#D97706",
                }}
              />
              <span
                aria-hidden="true"
                className="absolute inset-2 rounded-full bg-gradient-to-br from-amber-50 to-violet-50 dark:from-amber-500/10 dark:to-violet-500/10"
              />
              <span className="bee-loader-float relative flex items-center justify-center">
                <BeeMark className="h-13 w-13" animatedWings />
              </span>
            </>
          ) : (
            <div className="save-phase-swap relative flex h-20 w-20 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg shadow-emerald-600/30">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="h-10 w-10"
                aria-hidden="true"
              >
                <path
                  className="save-check-path"
                  d="M5 12.5 L10 17.5 L19 7.5"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          )}
        </div>

        <p
          className={`mt-5 text-base leading-snug font-extrabold transition-colors ${
            isSaving
              ? "text-slate-700 dark:text-slate-200"
              : "text-emerald-800 dark:text-emerald-300"
          }`}
        >
          {isSaving ? savingLabel : message}
        </p>

        <p className="mt-1.5 text-[11px] font-semibold tracking-wide text-slate-400 uppercase dark:text-slate-500">
          AbiBee Studios
        </p>
      </div>
    </div>
  );
}
