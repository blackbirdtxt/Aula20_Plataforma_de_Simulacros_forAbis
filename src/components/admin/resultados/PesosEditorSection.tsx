import type { Dispatch, SetStateAction } from "react";
import { Calculator, RefreshCw, SlidersHorizontal } from "lucide-react";
import { calculateUnacPenalty } from "@/lib/scoreCalculator";
import type { EditableBlockWeights } from "./types";

type PesosEditorSectionProps = {
  bloquesCount: number;
  editableWeights: EditableBlockWeights[];
  onChangeWeights: Dispatch<SetStateAction<EditableBlockWeights[]>>;
  showWeightEditor: boolean;
  onToggleEditor: () => void;
  isLoading: boolean;
  isRecalculating: boolean;
  onReload: () => void;
  onSaveAndRecalculate: () => void;
};

export function PesosEditorSection({
  bloquesCount,
  editableWeights,
  onChangeWeights,
  showWeightEditor,
  onToggleEditor,
  isLoading,
  isRecalculating,
  onReload,
  onSaveAndRecalculate,
}: PesosEditorSectionProps) {
  if (bloquesCount === 0) return null;

  return (
    <section className="animate-stagger-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Reglas de Puntaje Vigentes
          </h2>
          <p className="text-xs text-slate-600 break-words">
            Ajusta los pesos por bloque si necesitas recalcular todas las notas
            retroactivamente.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onToggleEditor}
            className="btn-tactile inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>
              {showWeightEditor
                ? "Ocultar editor de pesos"
                : "Ajustar pesos y recalcular"}
            </span>
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={onReload}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
            />
            <span>Actualizar</span>
          </button>
        </div>
      </div>

      {showWeightEditor ? (
        <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
          {editableWeights.map((item) => (
            <div
              key={item.id}
              className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 sm:items-end">
                <div>
                  <p className="text-xs font-bold text-slate-800 break-words">
                    {item.nombre}
                  </p>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-emerald-800">
                    A favor
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={item.puntos_favor}
                    onChange={(event) => {
                      const parsed = Number.parseFloat(event.target.value);
                      const nextFavor = Number.isFinite(parsed) ? parsed : 0;
                      onChangeWeights((prev) =>
                        prev.map((w) =>
                          w.id === item.id
                            ? {
                                ...w,
                                puntos_favor: nextFavor,
                                puntos_contra: w.penalidad_unac
                                  ? calculateUnacPenalty(nextFavor)
                                  : w.puntos_contra,
                              }
                            : w
                        )
                      );
                    }}
                    className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-red-800">
                    En contra
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={item.puntos_contra}
                    onChange={(event) => {
                      const parsed = Number.parseFloat(event.target.value);
                      onChangeWeights((prev) =>
                        prev.map((w) =>
                          w.id === item.id
                            ? {
                                ...w,
                                puntos_contra: Number.isFinite(parsed)
                                  ? parsed
                                  : 0,
                                penalidad_unac: false,
                              }
                            : w
                        )
                      );
                    }}
                    className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    En blanco
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={item.puntos_blanco}
                    onChange={(event) => {
                      const parsed = Number.parseFloat(event.target.value);
                      onChangeWeights((prev) =>
                        prev.map((w) =>
                          w.id === item.id
                            ? {
                                ...w,
                                puntos_blanco: Number.isFinite(parsed)
                                  ? parsed
                                  : 0,
                              }
                            : w
                        )
                      );
                    }}
                    className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100">
                  <input
                    type="checkbox"
                    checked={item.penalidad_unac}
                    onChange={(event) => {
                      const checked = event.target.checked;
                      onChangeWeights((prev) =>
                        prev.map((w) =>
                          w.id === item.id
                            ? {
                                ...w,
                                penalidad_unac: checked,
                                puntos_contra: checked
                                  ? calculateUnacPenalty(w.puntos_favor)
                                  : w.puntos_contra,
                              }
                            : w
                        )
                      );
                    }}
                    className="h-4 w-4 accent-brand"
                  />
                  <span>Penalidad UNAC (-25% del peso)</span>
                </label>
              </div>
            </div>
          ))}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={isRecalculating}
              onClick={onSaveAndRecalculate}
              className="btn-tactile inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-bold text-white hover:bg-brand-hover disabled:opacity-50"
            >
              <Calculator className="h-4 w-4" />
              <span>
                {isRecalculating
                  ? "Aplicando y recalculando..."
                  : "Guardar Pesos y Recalcular Notas"}
              </span>
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
