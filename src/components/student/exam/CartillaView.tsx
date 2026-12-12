import { ArrowLeft } from "lucide-react";
import type {
  ClaveAlternativa,
  Pregunta,
  RespuestasAlumno,
} from "@/types/database";
import { CartillaQuestionRow } from "./CartillaQuestionRow";

type CartillaViewProps = {
  currentBlockName: string;
  questionsInActiveBlock: Pregunta[];
  questionIndexByNumber: Map<number, number>;
  respuestas: RespuestasAlumno;
  onSelectAnswer: (numeroPregunta: number, clave: ClaveAlternativa) => void;
  onOpenQuestion: (questionIndex: number) => void;
  onBack: () => void;
};

export function CartillaView({
  currentBlockName,
  questionsInActiveBlock,
  questionIndexByNumber,
  respuestas,
  onSelectAnswer,
  onOpenQuestion,
  onBack,
}: CartillaViewProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-brand">
            Modo Cartilla Rápida
          </p>
          <h2 className="text-sm font-bold text-slate-900 break-words dark:text-slate-100">
            {currentBlockName} ({questionsInActiveBlock.length}{" "}
            preguntas)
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

      <p className="mb-3 text-xs text-slate-500 break-words dark:text-slate-400">
        Toca una burbuja para marcar directo, o toca el número{" "}
        <strong>#</strong> para leer la pregunta completa.
      </p>

      <div className="render-isolate space-y-2.5">
        {questionsInActiveBlock.map((question) => (
          <CartillaQuestionRow
            key={question.id}
            numeroPregunta={question.numero_pregunta}
            questionIndex={
              questionIndexByNumber.get(question.numero_pregunta) ?? 0
            }
            selected={respuestas[String(question.numero_pregunta)] ?? null}
            onSelectAnswer={onSelectAnswer}
            onOpenQuestion={onOpenQuestion}
          />
        ))}
      </div>
    </section>
  );
}
