import { isValidClave } from "@/lib/scoreCalculator";
import type { Pregunta, RespuestasAlumno } from "@/types/database";

type ExamSummarySidebarProps = {
  studentName: string;
  respondidasCount: number;
  blancosCount: number;
  markedCount: number;
  preguntas: Pregunta[];
  respuestas: RespuestasAlumno;
  markedSet: Set<number>;
  preguntaActualIndex: number;
  onOpenQuestion: (index: number) => void;
};

export function ExamSummarySidebar({
  studentName,
  respondidasCount,
  blancosCount,
  markedCount,
  preguntas,
  respuestas,
  markedSet,
  preguntaActualIndex,
  onOpenQuestion,
}: ExamSummarySidebarProps) {
  return (
    <aside className="hidden lg:sticky lg:top-20 lg:block lg:space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <p className="text-xs font-bold uppercase tracking-wide text-brand">
          Resumen del Examen
        </p>
        <p className="mt-1 truncate text-xs font-semibold text-slate-600 dark:text-slate-300">
          {studentName}
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-emerald-50 p-2 dark:bg-emerald-950/40">
            <p className="font-mono text-base font-extrabold text-emerald-700 dark:text-emerald-300">
              {respondidasCount}
            </p>
            <p className="text-[10px] font-semibold text-emerald-800 dark:text-emerald-200">
              Resp.
            </p>
          </div>
          <div className="rounded-xl bg-slate-100 p-2 dark:bg-slate-800">
            <p className="font-mono text-base font-extrabold text-slate-700 dark:text-slate-200">
              {blancosCount}
            </p>
            <p className="text-[10px] font-semibold text-slate-600 dark:text-slate-400">
              Blanco
            </p>
          </div>
          <div className="rounded-xl bg-amber-50 p-2 dark:bg-amber-950/40">
            <p className="font-mono text-base font-extrabold text-amber-700 dark:text-amber-300">
              {markedCount}
            </p>
            <p className="text-[10px] font-semibold text-amber-800 dark:text-amber-200">
              Duda
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <p className="mb-2.5 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Navegación Rápida
        </p>
        <div className="grid max-h-64 grid-cols-5 gap-1.5 overflow-y-auto pr-1">
          {preguntas.map((q, index) => {
            const isAnswered = isValidClave(
              respuestas[String(q.numero_pregunta)]
            );
            const isMarked = markedSet.has(q.numero_pregunta);
            const isCurrent = index === preguntaActualIndex;
            let cls =
              "border border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200";
            if (isMarked) {
              cls = "border border-amber-500 bg-amber-400 text-slate-950";
            } else if (isAnswered) {
              cls = "border border-emerald-700 bg-emerald-600 text-white";
            }
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => onOpenQuestion(index)}
                className={`h-9 rounded-lg text-xs font-bold ${cls} ${
                  isCurrent ? "ring-2 ring-brand ring-offset-1" : ""
                }`}
              >
                {q.numero_pregunta}
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
