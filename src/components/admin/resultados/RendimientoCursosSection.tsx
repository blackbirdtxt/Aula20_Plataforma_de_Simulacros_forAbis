import { Activity } from "lucide-react";
import {
  getCourseLevelMeta,
  type CoursePerformanceLevel,
} from "@/components/admin/StudentDiagnosisModal";

type RendimientoCursoItem = {
  curso: string;
  preguntasCount: number;
  porcentaje: number;
  nivel: CoursePerformanceLevel;
};

type RendimientoCursosSectionProps = {
  entregasCount: number;
  items: RendimientoCursoItem[];
};

export function RendimientoCursosSection({
  entregasCount,
  items,
}: RendimientoCursosSectionProps) {
  if (entregasCount === 0 || items.length === 0) return null;

  return (
    <section className="animate-stagger-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-brand" />
          <h2 className="text-base font-bold text-slate-900">
            Rendimiento por Curso del Salón
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
            Fortaleza (&ge; 70%)
          </span>
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
            En proceso (45% - 69%)
          </span>
          <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-red-800 dark:bg-red-950/60 dark:text-red-200">
            Debilidad (&lt; 45%)
          </span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        {items.map((item) => {
          const meta = getCourseLevelMeta(item.nivel);
          return (
            <div
              key={item.curso}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-800/60"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {item.curso}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {item.preguntasCount} pregunta(s)
                  </p>
                </div>
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${meta.badgeClass}`}
                >
                  {meta.label} · {item.porcentaje}%
                </span>
              </div>
              <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                <div
                  className={`h-full rounded-full ${meta.barClass}`}
                  style={{ width: `${Math.max(item.porcentaje, 3)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
