"use client";

import { useEffect, useState } from "react";
import { BeeLoader } from "@/components/ui/BeeLoader";

/**
 * Hook que garantiza una duración mínima acotada (máx. 2400 ms) para
 * evitar parpadeos bruscos en pantallas de carga principales.
 */
export function useMinimumLoading(isLoading: boolean, minDurationMs = 1400): boolean {
  const cappedDurationMs = Math.min(minDurationMs, 2400);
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
  return <BeeLoader fullScreen={fullScreen} subtitle={subtitle} />;
}
