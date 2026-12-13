"use client";

import { useEffect, useState } from "react";
import { BeeMark } from "@/components/ui/BeeMark";

export const DEFAULT_BEE_LOADER_PHRASES = [
  "Cargando información...",
  "Cargando experiencia personalizada...",
  "Preparando tu espacio de trabajo...",
] as const;

interface BeeLoaderProps {
  fullScreen?: boolean;
  subtitle?: string;
  phrases?: readonly string[];
  rotationMs?: number;
  className?: string;
}

/**
 * Loader ultra liviano con mascota abejita. Solo usa animaciones CSS
 * aceleradas por GPU (transform/opacity); sin JS de animación por frame.
 */
export function BeeLoader({
  fullScreen = false,
  subtitle,
  phrases = DEFAULT_BEE_LOADER_PHRASES,
  rotationMs = 900,
  className = "",
}: BeeLoaderProps) {
  const [phraseIndex, setPhraseIndex] = useState(0);

  useEffect(() => {
    if (phrases.length <= 1) return;
    const timer = window.setInterval(() => {
      setPhraseIndex((prev) => (prev + 1) % phrases.length);
    }, rotationMs);
    return () => window.clearInterval(timer);
  }, [phrases.length, rotationMs]);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex w-full flex-col items-center justify-center px-6 text-center text-app-text ${
        fullScreen ? "min-h-[100dvh]" : "min-h-[55vh] py-12"
      } ${className}`}
    >
      <div className="gpu-smooth relative flex h-28 w-28 items-center justify-center">
        {/* Doble aro girando en sentidos opuestos (animación GPU explícita) */}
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
          className="absolute inset-3 rounded-full border border-amber-200/70 bg-gradient-to-br from-amber-50 to-violet-50 dark:border-amber-500/20 dark:from-amber-500/10 dark:to-violet-500/10"
        />
        <div className="abibee-bee-float relative flex items-center justify-center">
          <BeeMark className="h-16 w-16" animatedWings />
        </div>
      </div>

      <div
        className="relative mt-5 h-7 w-full max-w-xs overflow-hidden"
        aria-hidden="true"
      >
        {phrases.map((phrase, index) => (
          <p
            key={`${index}-${phrase}`}
            className={`bee-loader-phrase absolute inset-0 flex items-center justify-center text-sm font-bold text-app-text sm:text-base ${
              index === phraseIndex
                ? "translate-y-0 opacity-100"
                : "translate-y-1 opacity-0"
            }`}
          >
            {phrase}
          </p>
        ))}
      </div>

      <span className="sr-only">{phrases[phraseIndex] ?? phrases[0]}</span>

      {subtitle ? (
        <p className="mt-2 text-xs font-medium text-slate-500">{subtitle}</p>
      ) : null}
    </div>
  );
}
