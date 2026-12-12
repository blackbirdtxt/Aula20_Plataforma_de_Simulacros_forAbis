import { memo } from "react";
import type { ClaveAlternativa } from "@/types/database";
import { ALTERNATIVAS_KEYS } from "./examShared";

export const CartillaQuestionRow = memo(function CartillaQuestionRow({
  numeroPregunta,
  questionIndex,
  selected,
  onSelectAnswer,
  onOpenQuestion,
}: {
  numeroPregunta: number;
  questionIndex: number;
  selected: ClaveAlternativa | null;
  onSelectAnswer: (numeroPregunta: number, clave: ClaveAlternativa) => void;
  onOpenQuestion: (questionIndex: number) => void;
}) {
  return (
    <div className="exam-question-card list-virtual-auto flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 dark:border-slate-800 dark:bg-slate-900">
      <button
        type="button"
        onClick={() => onOpenQuestion(questionIndex)}
        title={`Ir a leer la pregunta ${numeroPregunta}`}
        className="flex min-h-[44px] w-12 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white font-mono text-xs font-extrabold text-brand hover:bg-brand-soft dark:border-slate-700 dark:bg-slate-800"
      >
        #{numeroPregunta}
      </button>
      <div className="grid flex-1 grid-cols-5 gap-1.5">
        {ALTERNATIVAS_KEYS.map((clave) => {
          const isSelected = selected === clave;
          return (
            <button
              key={clave}
              type="button"
              onClick={() => onSelectAnswer(numeroPregunta, clave)}
              aria-label={`Pregunta ${numeroPregunta} alternativa ${clave}`}
              aria-pressed={isSelected}
              className={`min-h-[44px] rounded-xl text-sm font-extrabold transition-opacity ${
                isSelected
                  ? "bg-brand text-white"
                  : "border border-slate-300 bg-white text-slate-800 hover:opacity-90 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              }`}
            >
              {clave}
            </button>
          );
        })}
      </div>
    </div>
  );
});
