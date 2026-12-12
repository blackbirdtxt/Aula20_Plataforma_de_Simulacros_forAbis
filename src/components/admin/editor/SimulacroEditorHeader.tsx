import Link from "next/link";
import { ArrowLeft, Calculator } from "lucide-react";

type SimulacroEditorHeaderProps = {
  isEditMode: boolean;
  showRecalculate: boolean;
  existingEntregasCount: number;
  isSaving: boolean;
  isRecalculating: boolean;
  onRecalculate: () => void;
};

export function SimulacroEditorHeader({
  isEditMode,
  showRecalculate,
  existingEntregasCount,
  isSaving,
  isRecalculating,
  onRecalculate,
}: SimulacroEditorHeaderProps) {
  return (
    <header className="static mb-5 border-b border-slate-200 bg-app-surface dark:border-slate-800">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            href="/admin"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 transition-opacity hover:opacity-85 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Panel</span>
          </Link>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-app-text">
              {isEditMode
                ? "Editar Simulacro Existente"
                : "Crear / Combinar Simulacro"}
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Configura horario, pesos por bloque, preguntas, claves y padrón
            </p>
          </div>
        </div>

        {showRecalculate ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
              {existingEntregasCount} intento(s) registrado(s)
            </span>
            <button
              type="button"
              disabled={isSaving || isRecalculating}
              onClick={onRecalculate}
              className="btn-tactile inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-brand-border bg-brand-soft px-4 text-sm font-bold text-brand-soft-text hover:opacity-90 disabled:opacity-50"
            >
              <Calculator className="h-4 w-4" />
              <span>
                {isRecalculating ? "Recalculando..." : "Recalcular puntajes"}
              </span>
            </button>
          </div>
        ) : null}
      </div>
    </header>
  );
}
