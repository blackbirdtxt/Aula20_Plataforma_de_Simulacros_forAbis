import { BarChart2 } from "lucide-react";

type TopErrorItem = {
  id: string;
  numero_pregunta: number;
  curso: string;
  clave_correcta: string;
  errores: number;
  porcentajeError: number;
};

type TopErroresSectionProps = {
  entregasCount: number;
  top5Errores: TopErrorItem[];
};

export function TopErroresSection({
  entregasCount,
  top5Errores,
}: TopErroresSectionProps) {
  if (entregasCount === 0) return null;

  return (
    <section className="animate-stagger-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BarChart2 className="h-5 w-5 text-red-600" />
          <h2 className="text-base font-bold text-slate-900">
            Top 5 Preguntas con Más Errores
          </h2>
        </div>
        <span className="text-xs font-medium text-slate-500">
          Prioriza estas preguntas en tu retroalimentación grupal
        </span>
      </div>

      {top5Errores.length === 0 ? (
        <p className="mt-3 text-sm text-slate-600">
          No se registraron respuestas incorrectas en las preguntas evaluadas.
        </p>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {top5Errores.map((item, idx) => (
            <div
              key={item.id}
              className="rounded-xl border border-red-200 bg-red-50/60 p-3.5 dark:border-red-900/50 dark:bg-red-950/20"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-extrabold text-red-800 dark:bg-red-900/60 dark:text-red-200">
                  #{idx + 1} · Preg. {item.numero_pregunta}
                </span>
                <span className="font-mono text-sm font-extrabold text-red-700 dark:text-red-300">
                  {item.porcentajeError}% falló
                </span>
              </div>
              <p className="mt-2 truncate text-xs font-semibold text-slate-800">
                {item.curso}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Clave correcta:{" "}
                <strong className="font-mono text-emerald-700 dark:text-emerald-400">
                  {item.clave_correcta}
                </strong>{" "}
                ({item.errores}/{entregasCount} alumnos)
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
