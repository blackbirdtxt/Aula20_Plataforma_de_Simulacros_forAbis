import { memo } from "react";
import { Bookmark } from "lucide-react";
import { ResilientImage } from "@/components/shared/ResilientImage";
import type { ClaveAlternativa, Pregunta } from "@/types/database";
import { ALTERNATIVAS_KEYS } from "./examShared";

export const SingleQuestionCard = memo(function SingleQuestionCard({
  question,
  questionIndex,
  totalQuestions,
  blockName,
  currentAnswer,
  isMarked,
  onToggleReviewMark,
  onSelectAnswer,
}: {
  question: Pregunta;
  questionIndex: number;
  totalQuestions: number;
  blockName: string;
  currentAnswer: ClaveAlternativa | null;
  isMarked: boolean;
  onToggleReviewMark: (numeroPregunta: number) => void;
  onSelectAnswer: (numeroPregunta: number, clave: ClaveAlternativa) => void;
}) {
  return (
    <article className="exam-question-card animate-stagger-1 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-extrabold text-white dark:bg-slate-800">
              Pregunta {question.numero_pregunta}
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              ({questionIndex + 1} de {totalQuestions})
            </span>
          </div>
          <p className="mt-1 text-xs font-semibold text-brand break-words">
            {blockName}
            {question.alternativas?._curso
              ? ` · ${question.alternativas._curso}`
              : ""}
            {question.origen_proceso ? ` · ${question.origen_proceso}` : ""}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onToggleReviewMark(question.numero_pregunta)}
          aria-pressed={isMarked}
          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-opacity ${
            isMarked
              ? "border-amber-500 bg-amber-400 text-slate-950"
              : "border-slate-300 bg-white text-slate-700 hover:opacity-90 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          }`}
        >
          <Bookmark className="h-4 w-4" />
          <span>{isMarked ? "Marcada" : "Revisar"}</span>
        </button>
      </div>

      <div className="mt-4 space-y-4">
        <p className="text-base leading-relaxed font-medium text-slate-900 whitespace-pre-line break-words dark:text-slate-100">
          {question.enunciado}
        </p>

        {question.imagen_url ? (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-800/50">
            <ResilientImage
              key={question.imagen_url}
              src={question.imagen_url}
              alt={`Gráfico de la pregunta ${question.numero_pregunta}`}
              className="mx-auto max-h-72 w-full object-contain"
              fallbackClassName="mx-auto max-h-72 w-full"
              fallbackText="No se pudo cargar el gráfico. Verifica tu conexión e intenta nuevamente."
            />
          </div>
        ) : null}

        <div className="space-y-2.5 pt-1">
          {ALTERNATIVAS_KEYS.map((clave) => {
            const isSelected = currentAnswer === clave;
            const altText = question.alternativas?.[clave] ?? "";
            return (
              <button
                key={clave}
                type="button"
                onClick={() => onSelectAnswer(question.numero_pregunta, clave)}
                aria-pressed={isSelected}
                className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl border p-3 text-left transition-opacity ${
                  isSelected
                    ? "border-brand bg-brand text-white"
                    : "border-slate-300 bg-white text-slate-900 hover:opacity-90 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-extrabold ${
                    isSelected
                      ? "bg-white text-brand-soft-text"
                      : "bg-slate-100 text-slate-900 dark:bg-slate-700 dark:text-slate-100"
                  }`}
                >
                  {clave}
                </span>
                <span className="min-w-0 flex-1 text-sm leading-snug font-medium break-words">
                  {altText || `Alternativa ${clave}`}
                </span>
              </button>
            );
          })}
        </div>

        <p className="text-center text-[11px] text-slate-500 break-words dark:text-slate-400">
          Toca una alternativa marcada nuevamente si deseas dejar la pregunta en
          blanco.
        </p>
      </div>
    </article>
  );
});
