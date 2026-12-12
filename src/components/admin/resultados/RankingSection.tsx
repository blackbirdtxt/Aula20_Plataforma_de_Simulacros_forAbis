import { Search } from "lucide-react";
import type { RankedEntrega } from "@/lib/exportUtils";
import type { UnacMultiBloqueScores } from "@/lib/scoreCalculator";
import type { EntregaAlumno } from "@/types/database";
import { RankingDesktopTable } from "./RankingDesktopTable";
import { RankingMobileList } from "./RankingMobileList";
import type { SortKey } from "./types";

type RankingSectionProps = {
  filteredAndSorted: RankedEntrega[];
  entregasCount: number;
  isMultiBloque: boolean;
  unacScoresById: Map<string, UnacMultiBloqueScores>;
  searchTerm: string;
  onSearchTermChange: (value: string) => void;
  isLoading: boolean;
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

export function RankingSection({
  filteredAndSorted,
  entregasCount,
  isMultiBloque,
  unacScoresById,
  searchTerm,
  onSearchTermChange,
  isLoading,
  isBasico,
  confirmDeleteEntregaId,
  deletingEntregaId,
  onSort,
  onSelectEntrega,
  onOpenDiagnosis,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: RankingSectionProps) {
  return (
    <section className="animate-stagger-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Ranking y Entregas ({filteredAndSorted.length})
          </h2>
          <p className="text-xs text-slate-600">
            Haz clic en cualquier encabezado para ordenar o en &quot;Ver
            detalle&quot; para inspeccionar pregunta por pregunta.
            {isMultiBloque
              ? " Los puntajes ≥ 50.00 pts por bloque UNAC se resaltan en verde."
              : ""}
          </p>
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(event) => onSearchTermChange(event.target.value)}
            placeholder="Buscar alumno, DNI o aula..."
            className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white pr-3 pl-10 text-sm text-slate-900 focus:border-brand focus:outline-none"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="py-10 text-center text-sm text-slate-600">
          Cargando entregas y calificaciones...
        </div>
      ) : filteredAndSorted.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-600 break-words">
          {entregasCount === 0
            ? "Todavía no hay entregas registradas en este simulacro."
            : "Ningún alumno coincide con tu búsqueda."}
        </div>
      ) : (
        <>
          <RankingMobileList
            items={filteredAndSorted}
            isMultiBloque={isMultiBloque}
            unacScoresById={unacScoresById}
            isBasico={isBasico}
            confirmDeleteEntregaId={confirmDeleteEntregaId}
            deletingEntregaId={deletingEntregaId}
            onSelectEntrega={onSelectEntrega}
            onOpenDiagnosis={onOpenDiagnosis}
            onRequestDelete={onRequestDelete}
            onCancelDelete={onCancelDelete}
            onConfirmDelete={onConfirmDelete}
          />
          <RankingDesktopTable
            items={filteredAndSorted}
            isMultiBloque={isMultiBloque}
            unacScoresById={unacScoresById}
            isBasico={isBasico}
            confirmDeleteEntregaId={confirmDeleteEntregaId}
            deletingEntregaId={deletingEntregaId}
            onSort={onSort}
            onSelectEntrega={onSelectEntrega}
            onOpenDiagnosis={onOpenDiagnosis}
            onRequestDelete={onRequestDelete}
            onCancelDelete={onCancelDelete}
            onConfirmDelete={onConfirmDelete}
          />
        </>
      )}
    </section>
  );
}
