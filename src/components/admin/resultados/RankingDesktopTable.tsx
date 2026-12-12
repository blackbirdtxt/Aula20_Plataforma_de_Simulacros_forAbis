import {
  Activity,
  AlertTriangle,
  ArrowDownUp,
  Eye,
  Lock,
  Trash2,
} from "lucide-react";
import type { RankedEntrega } from "@/lib/exportUtils";
import type { UnacMultiBloqueScores } from "@/lib/scoreCalculator";
import type { EntregaAlumno } from "@/types/database";
import type { SortKey } from "./types";

type RankingDesktopTableProps = {
  items: RankedEntrega[];
  isMultiBloque: boolean;
  unacScoresById: Map<string, UnacMultiBloqueScores>;
  isBasico: boolean;
  confirmDeleteEntregaId: string | null;
  deletingEntregaId: string | null;
  onSort: (key: SortKey) => void;
  onSelectEntrega: (id: string) => void;
  onOpenDiagnosis: (id: string) => void;
  onRequestDelete: (id: string) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (entrega: EntregaAlumno) => void;
};

type SortHeaderButtonProps = {
  label: string;
  sortKey: SortKey;
  onSort: (key: SortKey) => void;
  alignLeft?: boolean;
  shrinkIcon?: boolean;
};

function SortHeaderButton({
  label,
  sortKey,
  onSort,
  alignLeft = false,
  shrinkIcon = false,
}: SortHeaderButtonProps) {
  return (
    <button
      type="button"
      onClick={() => onSort(sortKey)}
      className={`inline-flex min-h-[48px] items-center gap-1 font-bold hover:text-brand ${
        alignLeft ? "text-left" : ""
      }`}
    >
      <span>{label}</span>
      <ArrowDownUp
        className={`h-3.5 w-3.5 ${shrinkIcon ? "shrink-0" : ""}`}
      />
    </button>
  );
}

export function RankingDesktopTable({
  items,
  isMultiBloque,
  unacScoresById,
  isBasico,
  confirmDeleteEntregaId,
  deletingEntregaId,
  onSort,
  onSelectEntrega,
  onOpenDiagnosis,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: RankingDesktopTableProps) {
  return (
    <div className="render-isolate mt-4 hidden overflow-x-auto rounded-xl border border-slate-200 md:block">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-700">
          <tr>
            <th className="px-3 py-3">
              <SortHeaderButton label="Puesto" sortKey="puesto" onSort={onSort} />
            </th>
            <th className="px-3 py-3">
              <SortHeaderButton label="Nombre" sortKey="nombre" onSort={onSort} />
            </th>
            <th className="px-3 py-3">DNI/Código</th>
            <th className="px-3 py-3">Aula/Turno</th>
            {isMultiBloque ? (
              <>
                <th className="px-3 py-3">
                  <SortHeaderButton
                    label="Bloque I (Ing./Cienc.)"
                    sortKey="bloque1"
                    onSort={onSort}
                    alignLeft
                    shrinkIcon
                  />
                </th>
                <th className="px-3 py-3">
                  <SortHeaderButton
                    label="Bloque II (Empresariales)"
                    sortKey="bloque2"
                    onSort={onSort}
                    alignLeft
                    shrinkIcon
                  />
                </th>
                <th className="px-3 py-3">
                  <SortHeaderButton
                    label="Bloque III (Salud/Educ.)"
                    sortKey="bloque3"
                    onSort={onSort}
                    alignLeft
                    shrinkIcon
                  />
                </th>
              </>
            ) : (
              <th className="px-3 py-3">
                <SortHeaderButton
                  label="Puntaje"
                  sortKey="puntaje"
                  onSort={onSort}
                />
              </th>
            )}
            <th className="px-3 py-3">
              <SortHeaderButton label="Buenas" sortKey="buenas" onSort={onSort} />
            </th>
            <th className="px-3 py-3">
              <SortHeaderButton label="Malas" sortKey="malas" onSort={onSort} />
            </th>
            <th className="px-3 py-3">
              <SortHeaderButton
                label="Blancos"
                sortKey="blancos"
                onSort={onSort}
              />
            </th>
            <th className="px-3 py-3">
              <SortHeaderButton
                label="Reinicios"
                sortKey="reinicios"
                onSort={onSort}
              />
            </th>
            <th className="px-3 py-3 text-right">Detalle</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 bg-white">
          {items.map(({ puesto, entrega }) => {
            const multiScores = isMultiBloque
              ? unacScoresById.get(entrega.id)
              : undefined;
            return (
              <tr key={entrega.id} className="hover:bg-slate-50">
                <td className="px-3 py-3 font-extrabold text-brand">
                  #{puesto}
                </td>
                <td className="px-3 py-3 font-semibold text-slate-900 break-words">
                  <div>{entrega.nombre_completo}</div>
                  {entrega.ingreso_tardio ? (
                    <span className="mt-1 inline-flex items-center rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                      A deshora (+{entrega.minutos_retraso ?? 0} min)
                    </span>
                  ) : null}
                </td>
                <td className="px-3 py-3 font-mono text-xs text-slate-700">
                  {entrega.dni_codigo}
                </td>
                <td className="px-3 py-3 text-slate-700 break-words">
                  {entrega.aula_turno}
                </td>
                {isMultiBloque && multiScores ? (
                  <>
                    {(
                      [
                        multiScores.puntaje_bloque_1,
                        multiScores.puntaje_bloque_2,
                        multiScores.puntaje_bloque_3,
                      ] as const
                    ).map((scoreVal, idx) => {
                      const reached = scoreVal >= 50;
                      return (
                        <td key={idx} className="px-3 py-3">
                          <span
                            className={`inline-flex items-center rounded-lg px-2.5 py-1 font-mono text-xs font-extrabold ${
                              reached
                                ? "border border-emerald-300 bg-emerald-100 text-emerald-900"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {scoreVal.toFixed(2)}
                          </span>
                        </td>
                      );
                    })}
                  </>
                ) : (
                  <td className="px-3 py-3 font-mono font-extrabold text-slate-900">
                    {Number(entrega.puntaje_total).toFixed(3)}
                  </td>
                )}
                <td className="px-3 py-3 font-semibold text-emerald-700">
                  {entrega.total_buenas}
                </td>
                <td className="px-3 py-3 font-semibold text-red-700">
                  {entrega.total_malas}
                </td>
                <td className="px-3 py-3 font-semibold text-slate-600">
                  {entrega.total_blancos}
                </td>
                <td className="px-3 py-3">
                  {entrega.reinicios_antitrampa > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {entrega.reinicios_antitrampa}
                    </span>
                  ) : (
                    <span className="text-xs font-semibold text-slate-500">
                      0
                    </span>
                  )}
                </td>
                <td className="px-3 py-3 text-right">
                  <div className="inline-flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectEntrega(entrega.id)}
                      className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 hover:bg-slate-100"
                    >
                      <Eye className="h-4 w-4" />
                      <span>Inspeccionar</span>
                    </button>
                    {isBasico ? (
                      <span
                        title="Diagnóstico individual disponible en Plan Pro"
                        className="inline-flex min-h-[48px] cursor-not-allowed items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 text-xs font-bold text-amber-900 opacity-90"
                      >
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
                      <div className="inline-flex items-center gap-1 rounded-xl border border-red-300 bg-red-50 px-2 py-1">
                        <button
                          type="button"
                          disabled={deletingEntregaId === entrega.id}
                          onClick={() => onConfirmDelete(entrega)}
                          className="min-h-[38px] rounded-lg bg-red-700 px-2.5 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-50"
                        >
                          {deletingEntregaId === entrega.id
                            ? "..."
                            : "Confirmar"}
                        </button>
                        <button
                          type="button"
                          onClick={onCancelDelete}
                          className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-700"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        title="Borrar intento"
                        aria-label={`Borrar intento de ${entrega.nombre_completo}`}
                        onClick={() => onRequestDelete(entrega.id)}
                        className="inline-flex min-h-[48px] items-center justify-center gap-1 rounded-xl border border-red-200 bg-white px-3 text-xs font-bold text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                        <span>Borrar intento</span>
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
