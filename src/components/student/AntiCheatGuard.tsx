"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";

interface AntiCheatGuardProps {
  active: boolean;
  onResetExam: () => void;
}

const DEBOUNCE_MS = 150;
const OVERLAY_DURATION_MS = 2500;

export function AntiCheatGuard({ active, onResetExam }: AntiCheatGuardProps) {
  const [isResettingOverlay, setIsResettingOverlay] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);

  const onResetRef = useRef(onResetExam);

  useEffect(() => {
    onResetRef.current = onResetExam;
  }, [onResetExam]);

  const isTriggerLockedRef = useRef(false);
  const debounceTimerRef = useRef<number | null>(null);
  const overlayTimerRef = useRef<number | null>(null);
  const progressIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (!active) {
      isTriggerLockedRef.current = false;
      const resetTimer = window.setTimeout(() => {
        setIsResettingOverlay(false);
        setProgressPercent(0);
      }, 0);
      return () => window.clearTimeout(resetTimer);
    }

    function clearDebounce() {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    }

    function clearOverlayTimers() {
      if (overlayTimerRef.current !== null) {
        window.clearTimeout(overlayTimerRef.current);
        overlayTimerRef.current = null;
      }
      if (progressIntervalRef.current !== null) {
        window.clearInterval(progressIntervalRef.current);
        progressIntervalRef.current = null;
      }
    }

    function executeViolationReset() {
      if (isTriggerLockedRef.current) return;
      isTriggerLockedRef.current = true;

      onResetRef.current();
      setIsResettingOverlay(true);
      setProgressPercent(0);

      const startedAt = Date.now();
      clearOverlayTimers();

      progressIntervalRef.current = window.setInterval(() => {
        const elapsed = Date.now() - startedAt;
        const pct = Math.min(100, Math.round((elapsed / OVERLAY_DURATION_MS) * 100));
        setProgressPercent(pct);
      }, 50);

      overlayTimerRef.current = window.setTimeout(() => {
        clearOverlayTimers();
        setIsResettingOverlay(false);
        setProgressPercent(0);
        isTriggerLockedRef.current = false;
      }, OVERLAY_DURATION_MS);
    }

    function scheduleCheck(forceIfHidden: boolean) {
      if (!active || isTriggerLockedRef.current) return;
      clearDebounce();

      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = null;
        if (forceIfHidden || document.hidden || !document.hasFocus()) {
          executeViolationReset();
        }
      }, DEBOUNCE_MS);
    }

    function handleVisibilityChange() {
      if (document.hidden) {
        scheduleCheck(true);
      }
    }

    function handleWindowBlur() {
      scheduleCheck(false);
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleWindowBlur);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleWindowBlur);
      clearDebounce();
      clearOverlayTimers();
    };
  }, [active]);

  if (!active || !isResettingOverlay) {
    return null;
  }

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-live="assertive"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-red-700 px-6 text-center text-white"
    >
      <div className="w-full max-w-sm rounded-2xl border-2 border-red-300 bg-red-800/90 p-6 shadow-2xl">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white text-red-700">
          <AlertTriangle className="h-9 w-9" />
        </div>

        <h2 className="mt-4 text-lg font-extrabold tracking-tight uppercase break-words">
          ⚠️ SE HA DETECTADO QUE SALISTE DE LA PLATAFORMA. REINICIANDO EXAMEN...
        </h2>

        <p className="mt-2 text-sm text-red-100 break-words">
          Todas tus respuestas fueron borradas y volverás a la Pregunta 1. El
          reloj global continúa corriendo.
        </p>

        <div className="mt-5 h-3 w-full overflow-hidden rounded-full bg-red-950">
          <div
            className="h-full bg-white transition-[width] duration-75 ease-linear"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <p className="mt-2 text-xs font-semibold text-red-100">
          Reiniciando... {progressPercent}%
        </p>
      </div>
    </div>
  );
}
