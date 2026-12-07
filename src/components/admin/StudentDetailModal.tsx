"use client";

import {
  AlertTriangle,
  Award,
  CheckCircle2,
  MinusCircle,
  X,
  XCircle,
} from "lucide-react";
import {
  extractUnacScoresFromEntrega,
  getActitudinalPuntajes,
  isActitudinalQuestion,
  isValidClave,
} from "@/lib/scoreCalculator";
import type { Bloque, EntregaAlumno, Pregunta } from "@/types/database";

interface StudentDetailModalProps {
  entrega: EntregaAlumno | null;
  puesto: number | null;
  bloques: Bloque[];
  preguntas: Pregunta[];
  onClose: () => void;
}

export function StudentDetailModal({
  entrega,
  puesto,
  bloques,
  preguntas,
  onClose,
}: StudentDetailModalProps) {
  if (!entrega) return null;

  const sortedBlocks = [...bloques].sort((a, b) => a.orden - b.orden);
  const blockNameById = new Map(sortedBlocks.map((b) => [b.id, b.nombre]));
  const sortedQuestions = [...preguntas].sort(
    (a, b) => a.numero_pregunta - b.numero_pregunta
  );
  const detalleMap = new Map(
    (entrega.detalle_bloques ?? []).map((d) => [d.bloque_id, d])
  );
  const unacScores = extractUnacScoresFromEntrega(entrega);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-inspector-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 p-3 sm:p-6"
    >
      <div className="flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Cabecera fija del modal */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {puesto !== null ? (
                <span className="inline-flex items-center rounded-lg bg-brand px-2.5 py-0.5 text-xs font-extrabold text-white">
                  Puesto #{puesto}
                </span>
              ) : null}
              <span className="font-mono text-xs font-bold text-slate-600">
                DNI/Código: {entrega.dni_codigo}
              </span>
              <span className="rounded bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-700">
                {entrega.aula_turno}
              </span>
            </div>

            <h2
              id="student-inspector-title"
              className="mt-1.5 text-lg font-extrabold text-slate-900 break-words"
            >
              {entrega.nombre_completo}
            </h2>

            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-slate-700">
              {unacScores ? (
                <>
                  <span
                    className={`rounded px-2 py-0.5 font-mono font-bold ${
                      unacScores.puntaje_bloque_1 >= 50
                        ? "bg-emerald-100 text-emerald-900"
                        : "bg-slate-200 text-slate-800"
                    }`}
                  >
                    Bloque I: {unacScores.puntaje_bloque_1.toFixed(2)}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 font-mono font-bold ${
                      unacScores.puntaje_bloque_2 >= 50
                        ? "bg-emerald-100 text-emerald-900"
                        : "bg-slate-200 text-slate-800"
                    }`}
                  >
                    Bloque II: {unacScores.puntaje_bloque_2.toFixed(2)}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 font-mono font-bold ${
                      unacScores.puntaje_bloque_3 >= 50
                        ? "bg-emerald-100 text-emerald-900"
                        : "bg-slate-200 text-slate-800"
                    }`}
                  >
                    Bloque III: {unacScores.puntaje_bloque_3.toFixed(2)}
                  </span>
                </>
              ) : (
                <span className="text-brand">
                  Puntaje Total: {Number(entrega.puntaje_total).toFixed(3)}
                </span>
              )}
              <span className="text-emerald-700">
                Buenas: {entrega.total_buenas}
              </span>
              <span className="text-red-700">Malas: {entrega.total_malas}</span>
              <span className="text-slate-600">
                Blancos: {entrega.total_blancos}
              </span>
              {entrega.reinicios_antitrampa > 0 ? (
                <span className="inline-flex items-center gap-1 text-amber-800">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Reinicios anti-trampa: {entrega.reinicios_antitrampa}
                </span>
              ) : null}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar inspector"
            className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Contenido scrollable */}
        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          {/* Desglose por Bloque */}
          <section>
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800">
              Desglose por Bloque
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {sortedBlocks.map((bloque) => {
                const det = detalleMap.get(bloque.id);
                return (
                  <div
                    key={bloque.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-slate-900 break-words">
                        {bloque.nombre}
                      </p>
                      <span className="shrink-0 font-mono text-sm font-extrabold text-brand">
                        {typeof det?.puntaje_b1 === "number" &&
                        typeof det?.puntaje_b2 === "number" &&
                        typeof det?.puntaje_b3 === "number"
                          ? `B1:${det.puntaje_b1.toFixed(2)} · B2:${det.puntaje_b2.toFixed(2)} · B3:${det.puntaje_b3.toFixed(2)}`
                          : det
                            ? Number(det.puntaje).toFixed(3)
                            : "0.000"}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-3 text-xs font-semibold">
                      <span className="text-emerald-700">
                        Buenas: {det?.buenas ?? 0}
                      </span>
                      <span className="text-red-700">
                        Malas: {det?.malas ?? 0}
                      </span>
                      <span className="text-slate-600">
                        Blancos: {det?.blancos ?? 0}
                      </span>
                    </div>
                    {det?.cursos && det.cursos.length > 0 ? (
                      <div className="mt-2.5 space-y-1 border-t border-slate-200 pt-2">
                        {det.cursos.map((cursoItem) => (
                          <div
                            key={cursoItem.curso}
                            className="flex items-center justify-between gap-2 text-[11px] text-slate-700"
                          >
                            <span className="truncate font-semibold">
                              {cursoItem.curso} ({cursoItem.buenas}B/
                              {cursoItem.malas}M/{cursoItem.blancos}Bl)
                            </span>
                            <span className="shrink-0 font-mono font-bold text-slate-900">
                              {Number(cursoItem.puntaje).toFixed(3)}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Matriz Visual Pregunta por Pregunta */}
          <section>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800">
                Matriz Pregunta por Pregunta ({sortedQuestions.length})
              </h3>
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-700">
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Acierto
                </span>
                <span className="inline-flex items-center gap-1 text-red-700">
                  <XCircle className="h-3.5 w-3.5" /> Error
                </span>
                <span className="inline-flex items-center gap-1 text-slate-600">
                  <MinusCircle className="h-3.5 w-3.5" /> Blanco
                </span>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-5">
              {sortedQuestions.map((pregunta) => {
                const rawResp =
                  entrega.respuestas?.[String(pregunta.numero_pregunta)];
                const marked = isValidClave(rawResp) ? rawResp : null;
                const isActitudinal = isActitudinalQuestion(
                  pregunta.alternativas
                );
                const actitudinalScore =
                  isActitudinal && marked
                    ? Number(
                        getActitudinalPuntajes(pregunta.alternativas)[marked] ??
                          0
                      )
                    : null;
                const isCorrect =
                  !isActitudinal &&
                  marked !== null &&
                  marked === pregunta.clave_correcta;
                const isWrong =
                  !isActitudinal &&
                  marked !== null &&
                  marked !== pregunta.clave_correcta;

                let cardStyle =
                  "border-slate-300 bg-slate-100 text-slate-800";
                if (isActitudinal && marked !== null) {
                  cardStyle =
                    "border-amber-400 bg-amber-50 text-amber-950";
                } else if (isCorrect) {
                  cardStyle =
                    "border-emerald-400 bg-emerald-50 text-emerald-950";
                } else if (isWrong) {
                  cardStyle = "border-red-300 bg-red-50 text-red-950";
                }

                const blockLabel = blockNameById.get(pregunta.bloque_id) ?? "";
                const courseLabel = pregunta.alternativas?._curso;

                return (
                  <div
                    key={pregunta.id}
                    title={
                      courseLabel
                        ? `${blockLabel} · ${courseLabel}`
                        : blockLabel
                    }
                    className={`rounded-xl border p-2.5 text-xs ${cardStyle}`}
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span>P{pregunta.numero_pregunta}</span>
                      {isActitudinal ? (
                        <Award className="h-4 w-4 text-amber-700" />
                      ) : isCorrect ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                      ) : isWrong ? (
                        <XCircle className="h-4 w-4 text-red-700" />
                      ) : (
                        <MinusCircle className="h-4 w-4 text-slate-500" />
                      )}
                    </div>
                    {courseLabel ? (
                      <p className="mt-0.5 truncate text-[10px] font-semibold opacity-80">
                        {courseLabel}
                      </p>
                    ) : null}
                    <div className="mt-1.5 flex items-center justify-between font-mono text-[11px]">
                      <span>
                        Alu: <strong>{marked ?? "-"}</strong>
                      </span>
                      {isActitudinal ? (
                        <span className="font-bold text-amber-900">
                          {actitudinalScore !== null
                            ? `+${actitudinalScore}`
                            : "0"}
                        </span>
                      ) : (
                        <span>
                          Clv: <strong>{pregunta.clave_correcta}</strong>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Pie */}
        <div className="border-t border-slate-200 bg-slate-50 px-5 py-3 text-right">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-slate-900 px-5 text-sm font-bold text-white hover:bg-slate-800"
          >
            Cerrar Inspector
          </button>
        </div>
      </div>
    </div>
  );
}
