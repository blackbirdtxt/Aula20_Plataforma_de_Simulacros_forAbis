import { ArrowLeft, ChevronRight } from "lucide-react";
import { isValidClave } from "@/lib/scoreCalculator";
import type {
  ClaveAlternativa,
  Pregunta,
  RespuestasAlumno,
} from "@/types/database";
import { ALTERNATIVAS_KEYS } from "./examShared";

type MapaViewProps = {
  preguntas: Pregunta[];
  blancosCount: number;
  respuestas: RespuestasAlumno;
  markedSet: Set<number>;
  preguntaActualIndex: number;
  mapSelectedIndex: number | null;
  onSelectMapCell: (index: number) => void;
  onSelectAnswer: (numeroPregunta: number, clave: ClaveAlternativa) => void;
  onOpenQuestion: (index: number) => void;
  onBack: () => void;
};

export function MapaView({
  preguntas,
  blancosCount,
  respuestas,
  markedSet,
  preguntaActualIndex,
  mapSelectedIndex,
  onSelectMapCell,
  onSelectAnswer,
  onOpenQuestion,
  onBack,
}: MapaViewProps) {
  const mapSelectedQuestion =
    mapSelectedIndex !== null ? preguntas[mapSelectedIndex] : undefined;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-brand">
            Mapa General de Preguntas
          </p>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Respondidas: {preguntas.length - blancosCount} de{" "}
            {preguntas.length}
          </h2>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Volver a las Preguntas</span>
        </button>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
        <span className="inline-flex items-center gap-1">
          <span className="h-3 w-3 rounded bg-emerald-600" />{" "}
          Respondida
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-3 w-3 rounded bg-amber-400" /> Revisar
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-3 w-3 rounded border border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800" />{" "}
          Pendiente
        </span>
      </div>

      {mapSelectedQuestion && mapSelectedIndex !== null ? (
        <div className="mb-4 rounded-xl border border-brand-border bg-brand-soft/60 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-brand-soft-text">
              Pregunta {mapSelectedQuestion.numero_pregunta} — Marcar
              directo o abrir:
            </span>
            <button
              type="button"
              onClick={() => onOpenQuestion(mapSelectedIndex)}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-brand px-3 text-xs font-bold text-white hover:bg-brand-hover"
            >
              <span>Ver pregunta completa</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-2.5 grid grid-cols-5 gap-1.5">
            {ALTERNATIVAS_KEYS.map((clave) => {
              const isSel =
                respuestas[String(mapSelectedQuestion.numero_pregunta)] ===
                clave;
              return (
                <button
                  key={clave}
                  type="button"
                  onClick={() =>
                    onSelectAnswer(mapSelectedQuestion.numero_pregunta, clave)
                  }
                  className={`min-h-[42px] rounded-lg text-sm font-extrabold transition-opacity ${
                    isSel
                      ? "bg-brand text-white"
                      : "border border-slate-300 bg-white text-slate-800 hover:opacity-90"
                  }`}
                >
                  {clave}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-5 gap-2 sm:grid-cols-8 md:grid-cols-10">
        {preguntas.map((q, index) => {
          const isAnswered = isValidClave(
            respuestas[String(q.numero_pregunta)]
          );
          const isMarked = markedSet.has(q.numero_pregunta);
          const isCurrent =
            index === preguntaActualIndex || index === mapSelectedIndex;

          let cellClass =
            "border border-slate-300 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100";
          if (isMarked) {
            cellClass =
              "border border-amber-500 bg-amber-400 text-slate-950";
          } else if (isAnswered) {
            cellClass =
              "border border-emerald-700 bg-emerald-600 text-white";
          }

          return (
            <button
              key={q.id}
              type="button"
              onClick={() => onSelectMapCell(index)}
              className={`min-h-[44px] rounded-xl text-xs font-bold transition-transform ${cellClass} ${
                isCurrent ? "ring-2 ring-brand ring-offset-1" : ""
              }`}
            >
              {q.numero_pregunta}
            </button>
          );
        })}
      </div>
    </section>
  );
}
