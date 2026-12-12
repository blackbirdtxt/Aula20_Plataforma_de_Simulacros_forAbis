import { AlertTriangle, Award, Calculator, Users } from "lucide-react";
import type { ResultadosKpis } from "./types";

type ResultadosKpiCardsProps = {
  kpis: ResultadosKpis;
  isMultiBloque: boolean;
};

export function ResultadosKpiCards({
  kpis,
  isMultiBloque,
}: ResultadosKpiCardsProps) {
  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div className="animate-stagger-1 card-hover-lift rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-slate-500">
          <span>Total Entregados</span>
          <Users className="h-5 w-5 text-brand" />
        </div>
        <p className="mt-2 text-3xl font-extrabold text-slate-900">
          {kpis.totalEntregados}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Alumnos con examen registrado
        </p>
      </div>

      <div className="animate-stagger-2 card-hover-lift rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-slate-500">
          <span>Puntaje Promedio</span>
          <Calculator className="h-5 w-5 text-sky-700" />
        </div>
        <p className="mt-2 font-mono text-3xl font-extrabold text-slate-900">
          {isMultiBloque ? kpis.promedio.toFixed(2) : kpis.promedio.toFixed(3)}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {isMultiBloque ? "Media Bloque I" : "Media general"}
        </p>
      </div>

      <div className="animate-stagger-3 card-hover-lift rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-slate-500">
          <span>Nota Máxima</span>
          <Award className="h-5 w-5 text-emerald-700" />
        </div>
        <p className="mt-2 font-mono text-3xl font-extrabold text-emerald-700">
          {isMultiBloque ? kpis.maxima.toFixed(2) : kpis.maxima.toFixed(3)}
        </p>
        <p className="mt-1 text-xs text-slate-500">Primer puesto actual</p>
      </div>

      <div className="animate-stagger-4 card-hover-lift rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-slate-500">
          <span>Alertas Anti-Trampa</span>
          <AlertTriangle className="h-5 w-5 text-amber-600" />
        </div>
        <p className="mt-2 text-3xl font-extrabold text-amber-700">
          {kpis.totalReinicios}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          En {kpis.alumnosConAlerta} alumno(s)
        </p>
      </div>
    </section>
  );
}
