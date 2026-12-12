import { Calculator, Save } from "lucide-react";

type SimulacroEditorFooterProps = {
  isEditMode: boolean;
  isSaving: boolean;
  isRecalculating: boolean;
  bloquesCount: number;
  questionsCount: number;
  padronCount: number;
  onSaveAndRecalculate: () => void;
};

export function SimulacroEditorFooter({
  isEditMode,
  isSaving,
  isRecalculating,
  bloquesCount,
  questionsCount,
  padronCount,
  onSaveAndRecalculate,
}: SimulacroEditorFooterProps) {
  return (
    <div className="flex flex-col-reverse gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-slate-600 break-words">
        Resumen: <strong>{bloquesCount}</strong> bloque(s) ·{" "}
        <strong>{questionsCount}</strong> pregunta(s) ·{" "}
        <strong>{padronCount}</strong> alumno(s) en padrón.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {isEditMode ? (
          <button
            type="button"
            disabled={isSaving || isRecalculating}
            onClick={onSaveAndRecalculate}
            className="btn-tactile inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-brand-border bg-brand-soft px-5 py-3 text-sm font-bold text-brand-soft-text hover:opacity-90 disabled:opacity-60"
          >
            <Calculator className="h-4 w-4" />
            <span>
              {isRecalculating
                ? "Recalculando..."
                : "Guardar y Recalcular puntajes"}
            </span>
          </button>
        ) : null}
        <button
          type="submit"
          disabled={isSaving || isRecalculating}
          className="btn-tactile inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-brand px-6 py-3 text-base font-bold text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Save className="h-5 w-5" />
          <span>
            {isSaving
              ? "Guardando simulacro..."
              : isEditMode
                ? "Guardar Cambios"
                : "Publicar Simulacro"}
          </span>
        </button>
      </div>
    </div>
  );
}
