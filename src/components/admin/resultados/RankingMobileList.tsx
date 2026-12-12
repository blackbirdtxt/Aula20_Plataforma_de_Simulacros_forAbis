import { Activity, Eye, Lock, Trash2 } from "lucide-react";
import type { RankedEntrega } from "@/lib/exportUtils";
import type { UnacMultiBloqueScores } from "@/lib/scoreCalculator";
import type { EntregaAlumno } from "@/types/database";

type RankingMobileListProps = {
  items: RankedEntrega[];
  isMultiBloque: boolean;
  unacScoresById: Map<string, UnacMultiBloqueScores>;
  isBasico: boolean;
  confirmDeleteEntregaId: string | null;
  deletingEntregaId: string | null;
  onSelectEntrega: (id: string) => void;
  onOpenDiagnosis: (id: string) => void;
  onRequestDelete: (id: string) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (entrega: EntregaAlumno) => void;
};

export function RankingMobileList({
  items,
  isMultiBloque,
  unacScoresById,
  isBasico,
  confirmDeleteEntregaId,
  deletingEntregaId,
  onSelectEntrega,
  onOpenDiagnosis,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: RankingMobileListProps) {
  return (
    <div className="render-isolate mt-4 space-y-3 md:hidden">
      {items.map(({ puesto, entrega }) => {
        const multiScores = isMultiBloque
          ? unacScoresById.get(entrega.id)
          : undefined;
        return (
          <div
            key={entrega.id}
            className="list-virtual-auto rounded-xl border border-slate-200 bg-slate-50 p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="inline-flex rounded-lg bg-brand px-2 py-0.5 text-xs font-extrabold text-white">
                  #{puesto}
                </span>
                <p className="mt-1 font-bold text-slate-900 break-words">
                  {entrega.nombre_completo}
                </p>
                {entrega.ingreso_tardio ? (
                  <span className="mt-1 inline-flex items-center rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                    A deshora (+{entrega.minutos_retraso ?? 0} min)
                  </span>
                ) : null}
                <p className="text-xs text-slate-600 break-words">
                  {entrega.dni_codigo} · {entrega.aula_turno}
                </p>
              </div>
              {!isMultiBloque ? (
                <span className="shrink-0 font-mono text-lg font-extrabold text-brand">
                  {Number(entrega.puntaje_total).toFixed(3)}
                </span>
              ) : null}
            </div>

            {multiScores ? (
              <div className="mt-3 grid grid-cols-3 gap-2">
                {[
                  {
                    label: "Bloque I",
                    sub: "Ing./Cienc.",
                    val: multiScores.puntaje_bloque_1,
                  },
                  {
                    label: "Bloque II",
                    sub: "Empresariales",
                    val: multiScores.puntaje_bloque_2,
                  },
                  {
                    label: "Bloque III",
                    sub: "Salud/Educ.",
                    val: multiScores.puntaje_bloque_3,
                  },
                ].map((b) => {
                  const reached = b.val >= 50;
                  return (
                    <div
                      key={b.label}
                      className={`rounded-lg border p-2 text-center ${
                        reached
                          ? "border-emerald-300 bg-emerald-100 text-emerald-900"
                          : "border-slate-200 bg-white text-slate-800"
                      }`}
                    >
                      <p className="text-[10px] font-bold uppercase">
                        {b.label}
                      </p>
                      <p className="text-[9px] opacity-75">{b.sub}</p>
                      <p className="mt-0.5 font-mono text-sm font-extrabold">
                        {b.val.toFixed(2)}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : null}

            <div className="mt-2.5 flex flex-wrap gap-3 text-xs font-semibold">
              <span className="text-emerald-700">
                B: {entrega.total_buenas}
              </span>
              <span className="text-red-700">M: {entrega.total_malas}</span>
              <span className="text-slate-600">
                Bl: {entrega.total_blancos}
              </span>
              <span
                className={
                  entrega.reinicios_antitrampa > 0
                    ? "text-amber-700"
                    : "text-slate-600"
                }
              >
                Reinicios: {entrega.reinicios_antitrampa}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onSelectEntrega(entrega.id)}
                className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-800 hover:bg-slate-100"
              >
                <Eye className="h-4 w-4" />
                <span>Ver detalle</span>
              </button>
              {isBasico ? (
                <span className="inline-flex min-h-[48px] cursor-not-allowed items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 text-xs font-bold text-amber-900 opacity-90">
                  <Lock className="h-3.5 w-3.5" />
                  <span>Diagnóstico</span>
                  <span className="rounded-full bg-amber-200/80 px-1.5 py-0.5 text-[10px]">
                    Plan Pro
                  </span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenDiagnosis(entrega.id)}
                  className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-brand-border bg-brand-soft px-3 text-xs font-bold text-brand-soft-text hover:opacity-90"
                >
                  <Activity className="h-4 w-4" />
                  <span>Ver Diagnóstico</span>
                </button>
              )}
              {confirmDeleteEntregaId === entrega.id ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={deletingEntregaId === entrega.id}
                    onClick={() => onConfirmDelete(entrega)}
                    className="min-h-[48px] rounded-xl bg-red-700 px-3 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-50"
                  >
                    {deletingEntregaId === entrega.id
                      ? "Borrando..."
                      : "Confirmar"}
                  </button>
                  <button
                    type="button"
                    onClick={onCancelDelete}
                    className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onRequestDelete(entrega.id)}
                  className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 text-xs font-bold text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Borrar intento</span>
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
