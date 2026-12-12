"use client";

import { useEffect, useState } from "react";
import { BeeMark } from "@/components/ui/BeeMark";

export const DEFAULT_LOGIN_PHRASES = [
  "Verificando credenciales...",
  "Cargando tu espacio en AbiBee Studios...",
] as const;

interface LoginOverlayProps {
  open: boolean;
  phrases?: readonly string[];
  stepMs?: number;
  label?: string;
}

/**
 * Overlay de carga al iniciar sesión: abejita en aro dorado con mensajes
 * progresivos. Solo animaciones CSS GPU (transform/opacity).
 */
export function LoginOverlay({
  open,
  phrases = DEFAULT_LOGIN_PHRASES,
  stepMs = 1100,
  label = "Iniciando sesión",
}: LoginOverlayProps) {
  const [phraseIndex, setPhraseIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    const resetTimer = window.setTimeout(() => setPhraseIndex(0), 0);
    const timer = window.setInterval(
      () => setPhraseIndex((prev) => Math.min(prev + 1, phrases.length - 1)),
      stepMs
    );
    return () => {
      window.clearTimeout(resetTimer);
      window.clearInterval(timer);
    };
  }, [open, phrases.length, stepMs]);

  if (!open) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className="fixed inset-0 z-[120] flex flex-col items-center justify-center gap-6 px-6 text-center text-app-text animate-page-enter"
      style={{ backgroundColor: "var(--app-bg)" }}
    >
      <div className="relative flex h-28 w-28 items-center justify-center">
        <span
          aria-hidden="true"
          className="bee-loader-ring absolute inset-0 rounded-full"
        />
        <span
          aria-hidden="true"
          className="absolute inset-2 rounded-full bg-gradient-to-br from-amber-50 to-violet-50 dark:from-amber-500/10 dark:to-violet-500/10"
        />
        <div className="bee-loader-float relative flex items-center justify-center">
          <BeeMark className="h-16 w-16" animatedWings />
        </div>
      </div>

      <div className="relative h-8 w-full max-w-sm overflow-hidden">
        {phrases.map((phrase, index) => (
          <p
            key={`${index}-${phrase}`}
            className={`absolute inset-0 flex items-center justify-center text-base font-bold transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              index === phraseIndex
                ? "translate-y-0 opacity-100"
                : "translate-y-2 opacity-0"
            }`}
          >
            {phrase}
          </p>
        ))}
      </div>

      <div className="flex items-center gap-2" aria-hidden="true">
        {phrases.map((phrase, index) => (
          <span
            key={`dot-${index}-${phrase}`}
            className={`h-2 rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              phraseIndex >= index
                ? "w-6 bg-brand"
                : "w-2 bg-slate-300 dark:bg-slate-700"
            }`}
          />
        ))}
      </div>

      <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
        AbiBee Studios
      </p>
    </div>
  );
}
