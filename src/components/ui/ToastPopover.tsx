"use client";

import { useEffect } from "react";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { BeeMark } from "@/components/ui/BeeMark";

export type ToastTone = "success" | "error" | "info";

export interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastPopoverProps {
  toast: ToastItem;
  onDismiss: (id: number) => void;
  durationMs?: number;
}

const TONE_STYLES: Record<
  ToastTone,
  { border: string; iconColor: string; icon: typeof CheckCircle2 }
> = {
  success: {
    border: "border-emerald-300 bg-emerald-50 dark:border-emerald-700 dark:bg-emerald-950/80",
    iconColor: "text-emerald-600 dark:text-emerald-400",
    icon: CheckCircle2,
  },
  error: {
    border: "border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950/80",
    iconColor: "text-red-600 dark:text-red-400",
    icon: AlertCircle,
  },
  info: {
    border: "border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950/80",
    iconColor: "text-amber-600 dark:text-amber-400",
    icon: Info,
  },
};

function ToastPopover({ toast, onDismiss, durationMs = 2600 }: ToastPopoverProps) {
  useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(toast.id), durationMs);
    return () => window.clearTimeout(timer);
  }, [toast.id, onDismiss, durationMs]);

  const tone = TONE_STYLES[toast.tone] ?? TONE_STYLES.info;
  const Icon = tone.icon;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`toast-popover pointer-events-auto flex w-full max-w-sm items-start gap-2.5 rounded-2xl border px-4 py-3 shadow-lg ${tone.border}`}
    >
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/80 dark:bg-slate-900/70">
        <BeeMark className="h-5 w-5" />
      </span>
      <div className="flex min-w-0 flex-1 items-start gap-2">
        <Icon className={`mt-0.5 h-4.5 w-4.5 shrink-0 ${tone.iconColor}`} />
        <p className="text-sm leading-snug font-semibold text-slate-800 break-words dark:text-slate-100">
          {toast.message}
        </p>
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Cerrar aviso"
        className="shrink-0 rounded-lg px-1 text-slate-400 transition-colors hover:text-slate-700 dark:hover:text-slate-200"
      >
        ✕
      </button>
    </div>
  );
}

interface ToastStackProps {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}

/** Pila de notificaciones ligeras y uniformes para acciones rápidas. */
export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[125] flex flex-col items-center gap-2 px-4 sm:bottom-6">
      {toasts.map((toast) => (
        <ToastPopover key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
