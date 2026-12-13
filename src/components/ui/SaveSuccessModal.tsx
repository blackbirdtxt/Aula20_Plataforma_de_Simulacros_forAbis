"use client";

import { useEffect, useRef, useState } from "react";
import { BeeMark } from "@/components/ui/BeeMark";

const PHASE_1_MS = 1400;
const PHASE_2_MS = 1700;

const SPARK_ANGLES = [0, 60, 120, 180, 240, 300] as const;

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
 * Pop-up animado de guardado y confirmación (imposible de pasar por alto).
 * Fase 1: doble aro dorado/ámbar girando en sentidos opuestos alrededor del
 * isotipo BeeMark flotando, texto "Guardando cambios..." y micro-barra de
 * progreso animada.
 * Fase 2: emblema verde esmeralda con entrada elástica (pop-spring), onda
 * expansiva (shockwave), 6 destellos radiales dorados/esmeralda y un check
 * blanco que se dibuja en vivo (stroke-dashoffset), seguido del título de
 * éxito; luego se cierra suavemente.
 * Todas las animaciones son CSS puro acelerado por GPU (transform/opacity/
 * stroke-dashoffset) definidas en globals.css (@keyframes abibee-*).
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
    phase === "closing" ? "save-modal-out" : "save-modal-in";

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
        <div className="relative mx-auto flex h-28 w-28 items-center justify-center">
          {isSaving ? (
            <>
              {/* Fase 1: doble aro dorado/ámbar girando en sentidos opuestos */}
              <span
                aria-hidden="true"
                className="abibee-orbit-ring absolute inset-0 rounded-full border-[3px] border-transparent"
                style={{
                  borderTopColor: "#F59E0B",
                  borderRightColor: "rgba(217, 119, 6, 0.55)",
                  borderBottomColor: "rgba(245, 158, 11, 0.22)",
                }}
              />
              <span
                aria-hidden="true"
                className="abibee-orbit-ring abibee-orbit-ring-reverse absolute inset-2 rounded-full border-2 border-transparent"
                style={{
                  borderTopColor: "#D97706",
                  borderBottomColor: "rgba(245, 158, 11, 0.35)",
                }}
              />
              <span
                aria-hidden="true"
                className="absolute inset-3 rounded-full bg-gradient-to-br from-amber-50 to-violet-50 dark:from-amber-500/10 dark:to-violet-500/10"
              />
              <span className="abibee-bee-float relative flex items-center justify-center">
                <BeeMark className="h-13 w-13" animatedWings />
              </span>
            </>
          ) : (
            <>
              {/* Fase 2: onda expansiva esmeralda */}
              <span
                aria-hidden="true"
                className="abibee-shockwave absolute inset-0 rounded-full border-[3px] border-emerald-400"
              />
              {/* 6 destellos radiales sutiles (dorado / esmeralda) */}
              {SPARK_ANGLES.map((angle, index) => (
                <span
                  key={angle}
                  aria-hidden="true"
                  className="absolute inset-0"
                  style={{ transform: `rotate(${angle}deg)` }}
                >
                  <span
                    className="abibee-spark absolute top-1/2 left-1/2 h-1.5 w-1.5 rounded-full"
                    style={{
                      marginLeft: -3,
                      marginTop: -3,
                      backgroundColor: index % 2 === 0 ? "#F59E0B" : "#10B981",
                      boxShadow:
                        index % 2 === 0
                          ? "0 0 8px rgba(245, 158, 11, 0.85)"
                          : "0 0 8px rgba(16, 185, 129, 0.85)",
                      animationDelay: `${index * 45}ms`,
                    }}
                  />
                </span>
              ))}
              {/* Emblema esmeralda con entrada elástica + check dibujado en vivo */}
              <div className="abibee-pop-spring relative flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-700 shadow-[0_12px_40px_rgba(16,185,129,0.45)] ring-4 ring-emerald-400/30">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  className="h-11 w-11"
                  aria-hidden="true"
                >
                  <path
                    d="M5 13l4 4L19 7"
                    pathLength={1}
                    stroke="#FFFFFF"
                    strokeWidth={3.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{
                      strokeDasharray: 1,
                      strokeDashoffset: 1,
                      animation:
                        "abibee-check-draw 420ms cubic-bezier(0.22, 1, 0.36, 1) forwards",
                    }}
                  />
                </svg>
              </div>
            </>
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

        {isSaving ? (
          /* Micro-barra de progreso animada (indeterminada, GPU) */
          <div
            className="mx-auto mt-4 h-1.5 w-36 overflow-hidden rounded-full bg-amber-100 dark:bg-amber-500/15"
            aria-hidden="true"
          >
            <div className="abibee-progress-fill h-full w-1/3 rounded-full bg-gradient-to-r from-amber-400 to-amber-600" />
          </div>
        ) : (
          <p className="mt-1.5 text-[11px] font-semibold tracking-wide text-slate-400 uppercase dark:text-slate-500">
            AbiBee Studios
          </p>
        )}
      </div>
    </div>
  );
}
