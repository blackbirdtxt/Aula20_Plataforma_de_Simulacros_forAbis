import Link from "next/link";
import {
  ArrowLeft,
  Calculator,
  Crown,
  FileEdit,
  FileSpreadsheet,
  FileText,
  Lock,
  Trash2,
} from "lucide-react";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import type { Simulacro } from "@/types/database";

type ResultadosHeaderProps = {
  simulacro: Simulacro | null;
  isBasico: boolean;
  isRecalculating: boolean;
  isLoading: boolean;
  entregasCount: number;
  onRecalculateAll: () => void;
  onExportExcel: () => void;
  onExportPdf: () => void;
  onRequestClearAll: () => void;
};

export function ResultadosHeader({
  simulacro,
  isBasico,
  isRecalculating,
  isLoading,
  entregasCount,
  onRecalculateAll,
  onExportExcel,
  onExportPdf,
  onRequestClearAll,
}: ResultadosHeaderProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-app-surface dark:border-slate-800">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/admin"
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 transition-opacity hover:opacity-85 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Panel</span>
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold tracking-tight text-app-text">
              {simulacro ? simulacro.titulo : "Resultados del Simulacro"}
            </h1>
            <p className="text-xs text-slate-600 break-words dark:text-slate-400">
              Analítica, recálculo retroactivo y actas oficiales Excel / PDF
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {simulacro ? (
            <Link
              href={`/admin/editar/${simulacro.id}`}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 hover:bg-slate-100"
            >
              <FileEdit className="h-4 w-4" />
              <span>Editar examen</span>
            </Link>
          ) : null}

          <button
            type="button"
            disabled={!simulacro || isRecalculating || isLoading}
            onClick={onRecalculateAll}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-brand-border bg-brand-soft px-4 text-sm font-bold text-brand-soft-text hover:opacity-90 disabled:opacity-50"
          >
            <Calculator className="h-4 w-4" />
            <span>
              {isRecalculating
                ? "Recalculando..."
                : "Recalcular Todas las Notas"}
            </span>
          </button>

          <button
            type="button"
            disabled={!simulacro || entregasCount === 0}
            onClick={onExportExcel}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Exportar Excel</span>
          </button>

          <ThemeToggle />

          {isBasico ? (
            <span
              title="Acta PDF oficial disponible en Plan Pro"
              className="inline-flex min-h-[48px] cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-bold text-amber-900 opacity-90"
            >
              <Lock className="h-4 w-4" />
              <span>Acta PDF</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-200/80 px-2 py-0.5 text-[10px] font-extrabold text-amber-950">
                <Crown className="h-3 w-3" />
                Plan Pro
              </span>
            </span>
          ) : (
            <button
              type="button"
              disabled={!simulacro || entregasCount === 0}
              onClick={onExportPdf}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <FileText className="h-4 w-4" />
              <span>Exportar PDF</span>
            </button>
          )}

          <button
            type="button"
            disabled={!simulacro || entregasCount === 0}
            onClick={onRequestClearAll}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-4 text-sm font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
            <span>Vaciar todos los resultados</span>
          </button>
        </div>
      </div>
    </header>
  );
}
