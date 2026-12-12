import { CalendarClock, Layers, Users } from "lucide-react";

interface DashboardKpiStripProps {
  totalSimulacros: number;
  activosYProgramados: number;
  enCursoCount: number;
  totalEvaluaciones: number;
}

export function DashboardKpiStrip({
  totalSimulacros,
  activosYProgramados,
  enCursoCount,
  totalEvaluaciones,
}: DashboardKpiStripProps) {
  return (
    <section
      data-tour="dashboard-kpis"
      aria-label="Resumen de actividad"
      className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3"
    >
      <div className="animate-stagger-1 card-hover-lift rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Simulacros Creados
          </span>
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand">
            <Layers className="h-4 w-4" />
          </span>
        </div>
        <p className="mt-2 font-mono text-2xl font-extrabold text-slate-900 dark:text-slate-100">
          {totalSimulacros}
        </p>
      </div>

      <div className="animate-stagger-2 card-hover-lift rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Activos / Programados
          </span>
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            <CalendarClock className="h-4 w-4" />
          </span>
        </div>
        <div className="mt-2 flex items-center gap-2.5">
          <p className="font-mono text-2xl font-extrabold text-slate-900 dark:text-slate-100">
            {activosYProgramados}
          </p>
          {enCursoCount > 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              {enCursoCount} en curso
            </span>
          ) : null}
        </div>
      </div>

      <div className="animate-stagger-3 card-hover-lift rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Evaluaciones Rendidas
          </span>
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <Users className="h-4 w-4" />
          </span>
        </div>
        <p className="mt-2 font-mono text-2xl font-extrabold text-slate-900 dark:text-slate-100">
          {totalEvaluaciones}
        </p>
      </div>
    </section>
  );
}
