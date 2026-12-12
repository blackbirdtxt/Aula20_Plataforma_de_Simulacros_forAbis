import { ChevronLeft, ChevronRight, Send } from "lucide-react";
import type { ExamViewTab } from "./examShared";

type ExamFooterProps = {
  activeView: ExamViewTab;
  preguntaActualIndex: number;
  preguntasCount: number;
  onPrev: () => void;
  onNext: () => void;
  isSubmitting: boolean;
  onFinish: () => void;
};

export function ExamFooter({
  activeView,
  preguntaActualIndex,
  preguntasCount,
  onPrev,
  onNext,
  isSubmitting,
  onFinish,
}: ExamFooterProps) {
  return (
    <footer className="sticky bottom-0 z-20 border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto w-full max-w-5xl px-3 py-2.5 sm:px-6 sm:py-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          {activeView === "preguntas" ? (
            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
              <button
                type="button"
                onClick={onPrev}
                disabled={preguntaActualIndex === 0}
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Anterior</span>
              </button>
              <button
                type="button"
                onClick={onNext}
                disabled={preguntaActualIndex >= preguntasCount - 1}
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <span>Siguiente</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div />
          )}

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onFinish}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60 sm:w-auto"
          >
            <Send className="h-4 w-4" />
            <span>
              {isSubmitting ? "Registrando examen..." : "Finalizar Examen"}
            </span>
          </button>
        </div>
      </div>
    </footer>
  );
}
