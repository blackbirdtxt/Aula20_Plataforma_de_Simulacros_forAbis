"use client";

import { useEffect, useState } from "react";
import { GraduationCap } from "lucide-react";
import { usePlatformConfig } from "@/components/shared/PlatformConfigProvider";

const LOADING_PHRASE = "Cargando experiencia personalizada...";

/**
 * Hook que garantiza una duración máxima acotada (por defecto 850 ms)
 * para evitar bloqueos prolongados en pantallas de carga.
 */
export function useMinimumLoading(isLoading: boolean, minDurationMs = 850): boolean {
  const cappedDurationMs = Math.min(minDurationMs, 850);
  const [minElapsed, setMinElapsed] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setMinElapsed(true);
    }, cappedDurationMs);
    return () => window.clearTimeout(timer);
  }, [cappedDurationMs]);

  return isLoading && !minElapsed;
}

export function LoadingExperience({
  subtitle,
  fullScreen = false,
}: {
  subtitle?: string;
  fullScreen?: boolean;
}) {
  const { config } = usePlatformConfig();

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center px-6 text-center bg-app-bg text-app-text ${
        fullScreen ? "min-h-[100dvh] w-full" : "min-h-[55vh] w-full rounded-2xl py-14"
      }`}
    >
      <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-brand text-white shadow-lg">
        <GraduationCap className="h-8 w-8" />
        <span
          aria-hidden="true"
          className="absolute -inset-1.5 rounded-3xl border-2 border-brand/30 animate-ping"
          style={{ animationDuration: "2s" }}
        />
      </div>

      <p className="mt-5 text-sm font-bold tracking-wide text-slate-500 uppercase">
        {config.nombre_marca}
      </p>

      <div
        className="mt-2 flex flex-wrap items-center justify-center text-base font-extrabold text-app-text sm:text-lg"
        aria-label={LOADING_PHRASE}
      >
        {Array.from(LOADING_PHRASE).map((char, index) => (
          <span
            key={`${index}-${char}`}
            aria-hidden="true"
            className="loading-wave-char"
            style={{
              animationDelay: `${index * 45}ms`,
            }}
          >
            {char === " " ? "\u00A0" : char}
          </span>
        ))}
      </div>

      <div className="mt-5 h-1.5 w-52 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <div className="loading-pulse-bar h-full w-1/2 rounded-full bg-brand" />
      </div>

      {subtitle ? (
        <p className="mt-3 text-xs text-slate-500">{subtitle}</p>
      ) : null}
    </div>
  );
}
