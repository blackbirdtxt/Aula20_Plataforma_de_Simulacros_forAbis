"use client";

import { ArrowLeft, Send } from "lucide-react";
import { TutorAvatar } from "@/components/shared/TutorAvatar";

interface BlankCheckModalProps {
  isOpen: boolean;
  blancosCount: number;
  isSubmitting: boolean;
  onReturnToFirstBlank: () => void;
  onConfirmSubmit: () => void;
}

export function BlankCheckModal({
  isOpen,
  blancosCount,
  isSubmitting,
  onReturnToFirstBlank,
  onConfirmSubmit,
}: BlankCheckModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="blank-check-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 px-4 py-6"
    >
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xl">
        <div className="flex justify-center">
          <TutorAvatar estado="duda" size="md" />
        </div>

        <h2
          id="blank-check-title"
          className="mt-4 text-lg font-bold text-slate-900 break-words"
        >
          Preguntas sin responder
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-slate-700 break-words">
          ¡Atención! Tienes{" "}
          <strong className="text-sky-700">
            {blancosCount}{" "}
            {blancosCount === 1 ? "pregunta" : "preguntas"}
          </strong>{" "}
          sin responder. ¿Deseas regresar a completarlas o entregar tu examen
          así?
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onReturnToFirstBlank}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-900 hover:bg-slate-100 disabled:opacity-50"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Regresar a revisar</span>
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onConfirmSubmit}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-bold text-white hover:bg-brand-hover disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            <span>
              {isSubmitting ? "Enviando examen..." : "Entregar definitivamente"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
