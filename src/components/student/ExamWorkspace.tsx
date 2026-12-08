"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Clock,
  Grid2X2,
  LayoutGrid,
  RefreshCw,
  Send,
  WifiOff,
} from "lucide-react";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { AntiCheatGuard } from "@/components/student/AntiCheatGuard";
import { BlankCheckModal } from "@/components/student/BlankCheckModal";
import type { AuthenticatedStudent } from "@/components/student/StudentLoginForm";
import { isValidClave } from "@/lib/scoreCalculator";
import type {
  Bloque,
  ClaveAlternativa,
  Pregunta,
  RespuestasAlumno,
  Simulacro,
} from "@/types/database";

const ALTERNATIVAS_KEYS: ClaveAlternativa[] = ["A", "B", "C", "D", "E"];

type PersistedExamState = {
  respuestas: RespuestasAlumno;
  markedNumbers: number[];
  reiniciosAntitrampa: number;
};

interface ExamWorkspaceProps {
  simulacro: Simulacro;
  bloques: Bloque[];
  preguntas: Pregunta[];
  student: AuthenticatedStudent;
  onSubmitExam: (payload: {
    respuestas: RespuestasAlumno;
    reinicios_antitrampa: number;
  }) => Promise<{ ok: boolean; errorMessage?: string; fatal?: boolean }>;
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

const ExamCountdownTimer = memo(function ExamCountdownTimer({
  fechaInicio,
  duracionMinutos,
  isExamFinished,
  onTimeExpired,
}: {
  fechaInicio: string;
  duracionMinutos: number;
  isExamFinished: boolean;
  onTimeExpired: () => void;
}) {
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const autoSubmittedRef = useRef(false);

  useEffect(() => {
    const endMs =
      new Date(fechaInicio).getTime() + duracionMinutos * 60_000;

    function tick() {
      const secs = Math.max(0, Math.floor((endMs - Date.now()) / 1000));
      setRemainingSeconds(secs);
      if (secs <= 0 && !autoSubmittedRef.current && !isExamFinished) {
        autoSubmittedRef.current = true;
        onTimeExpired();
      }
    }

    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [fechaInicio, duracionMinutos, isExamFinished, onTimeExpired]);

  const isUrgentTime = remainingSeconds !== null && remainingSeconds <= 300;

  return (
    <div
      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-1 font-mono text-sm font-extrabold ${
        isUrgentTime ? "bg-red-100 text-red-800" : "bg-slate-900 text-white"
      }`}
    >
      <Clock className="h-4 w-4 shrink-0" />
      <span>
        {remainingSeconds === null ? "--:--:--" : formatClock(remainingSeconds)}
      </span>
    </div>
  );
});

const CartillaQuestionRow = memo(function CartillaQuestionRow({
  numeroPregunta,
  selected,
  onSelectAnswer,
}: {
  numeroPregunta: number;
  selected: ClaveAlternativa | null;
  onSelectAnswer: (numeroPregunta: number, clave: ClaveAlternativa) => void;
}) {
  return (
    <div className="exam-question-card flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2">
      <span className="w-9 shrink-0 text-center font-mono text-sm font-bold text-slate-900">
        {numeroPregunta}
      </span>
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
              className={`min-h-[48px] rounded-xl text-sm font-extrabold transition-opacity ${
                isSelected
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
  );
});

const SingleQuestionCard = memo(function SingleQuestionCard({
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
    <article className="exam-question-card rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-extrabold text-white">
              Pregunta {question.numero_pregunta}
            </span>
            <span className="text-xs font-semibold text-slate-500">
              ({questionIndex + 1} de {totalQuestions})
            </span>
          </div>
          <p className="mt-1 text-xs font-semibold text-brand break-words">
            {blockName}
            {question.origen_proceso ? ` · ${question.origen_proceso}` : ""}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onToggleReviewMark(question.numero_pregunta)}
          aria-pressed={isMarked}
          className={`inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-opacity ${
            isMarked
              ? "border-amber-500 bg-amber-400 text-slate-950"
              : "border-slate-300 bg-white text-slate-700 hover:opacity-90"
          }`}
        >
          <Bookmark className="h-4 w-4" />
          <span>{isMarked ? "Marcada" : "Revisar"}</span>
        </button>
      </div>

      <div className="mt-4 space-y-4">
        <p className="text-base leading-relaxed font-medium text-slate-900 whitespace-pre-line break-words">
          {question.enunciado}
        </p>

        {question.imagen_url ? (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={question.imagen_url}
              alt={`Gráfico de la pregunta ${question.numero_pregunta}`}
              className="mx-auto max-h-64 w-full object-contain"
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
                    : "border-slate-300 bg-white text-slate-900 hover:opacity-90"
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-extrabold ${
                    isSelected
                      ? "bg-white text-brand-soft-text"
                      : "bg-slate-100 text-slate-900"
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

        <p className="text-center text-[11px] text-slate-500 break-words">
          Toca una alternativa marcada nuevamente si deseas dejar la pregunta en
          blanco.
        </p>
      </div>
    </article>
  );
});

export function ExamWorkspace({
  simulacro,
  bloques,
  preguntas,
  student,
  onSubmitExam,
}: ExamWorkspaceProps) {
  const storageKey = `sim_exam_${simulacro.id}_${student.dni_codigo}`;

  const [respuestas, setRespuestas] = useState<RespuestasAlumno>({});
  const [markedNumbers, setMarkedNumbers] = useState<number[]>([]);
  const [reiniciosAntitrampa, setReiniciosAntitrampa] = useState(0);
  const [preguntaActualIndex, setPreguntaActualIndex] = useState(0);

  const [modoCartillaRapida, setModoCartillaRapida] = useState(false);
  const [showQuestionMap, setShowQuestionMap] = useState(false);
  const [showBlankModal, setShowBlankModal] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [autoRetryActive, setAutoRetryActive] = useState(false);
  const [isExamFinished, setIsExamFinished] = useState(false);

  const respuestasRef = useRef<RespuestasAlumno>({});
  const markedNumbersRef = useRef<number[]>([]);
  const reiniciosRef = useRef(0);
  const submittingRef = useRef(false);

  useEffect(() => {
    respuestasRef.current = respuestas;
    markedNumbersRef.current = markedNumbers;
    reiniciosRef.current = reiniciosAntitrampa;
  }, [respuestas, markedNumbers, reiniciosAntitrampa]);

  const sortedBlocks = useMemo(
    () => [...bloques].sort((a, b) => a.orden - b.orden),
    [bloques]
  );

  const currentQuestion = preguntas[preguntaActualIndex] ?? preguntas[0];
  const activeBlockId = currentQuestion?.bloque_id ?? sortedBlocks[0]?.id ?? "";

  const questionsInActiveBlock = useMemo(() => {
    if (!activeBlockId) return preguntas;
    return preguntas.filter((q) => q.bloque_id === activeBlockId);
  }, [preguntas, activeBlockId]);

  const markedSet = useMemo(() => new Set(markedNumbers), [markedNumbers]);

  const blancosCount = useMemo(() => {
    let count = 0;
    for (const q of preguntas) {
      if (!isValidClave(respuestas[String(q.numero_pregunta)])) {
        count += 1;
      }
    }
    return count;
  }, [preguntas, respuestas]);

  const persistToSessionStorage = useCallback(
    (nextState: PersistedExamState) => {
      if (typeof window === "undefined") return;
      try {
        window.sessionStorage.setItem(storageKey, JSON.stringify(nextState));
      } catch {
        // Ignore storage quota errors on constrained mobile browsers.
      }
    },
    [storageKey]
  );

  // Restaurar estado desde sessionStorage al montar
  useEffect(() => {
    if (typeof window === "undefined") return;
    const restoreTimer = window.setTimeout(() => {
      try {
        const raw = window.sessionStorage.getItem(storageKey);
        if (!raw) return;
        const parsed = JSON.parse(raw) as Partial<PersistedExamState>;
        if (parsed.respuestas && typeof parsed.respuestas === "object") {
          setRespuestas(parsed.respuestas);
          respuestasRef.current = parsed.respuestas;
        }
        if (Array.isArray(parsed.markedNumbers)) {
          setMarkedNumbers(
            parsed.markedNumbers.filter((n): n is number => typeof n === "number")
          );
        }
        if (
          typeof parsed.reiniciosAntitrampa === "number" &&
          Number.isFinite(parsed.reiniciosAntitrampa)
        ) {
          setReiniciosAntitrampa(parsed.reiniciosAntitrampa);
          reiniciosRef.current = parsed.reiniciosAntitrampa;
        }
      } catch {
        // Ignore malformed sessionStorage payload.
      }
    }, 0);
    return () => window.clearTimeout(restoreTimer);
  }, [storageKey]);

  const attemptSubmit = useCallback(async () => {
    if (submittingRef.current || isExamFinished) return;
    submittingRef.current = true;
    setIsSubmitting(true);
    setNetworkError(null);

    const result = await onSubmitExam({
      respuestas: respuestasRef.current,
      reinicios_antitrampa: reiniciosRef.current,
    });

    submittingRef.current = false;
    setIsSubmitting(false);

    if (result.ok) {
      setIsExamFinished(true);
      setAutoRetryActive(false);
      setShowBlankModal(false);
      if (typeof window !== "undefined") {
        try {
          window.sessionStorage.removeItem(storageKey);
        } catch {
          // Ignore storage errors.
        }
      }
      return;
    }

    setNetworkError(
      result.errorMessage ??
        "No se pudo enviar tu examen por un problema de conexión."
    );
    setAutoRetryActive(!result.fatal);
  }, [isExamFinished, onSubmitExam, storageKey]);

  const handleTimeExpired = useCallback(() => {
    setShowBlankModal(false);
    void attemptSubmit();
  }, [attemptSubmit]);

  // Reintento automático cada 3 segundos si falló el envío por red
  useEffect(() => {
    if (!autoRetryActive || isExamFinished) return;
    const retryTimer = window.setInterval(() => {
      if (!submittingRef.current) {
        void attemptSubmit();
      }
    }, 3000);
    return () => window.clearInterval(retryTimer);
  }, [autoRetryActive, isExamFinished, attemptSubmit]);

  const handleAntiCheatReset = useCallback(() => {
    const nextResets = reiniciosRef.current + 1;
    const emptyResponses: RespuestasAlumno = {};

    respuestasRef.current = emptyResponses;
    reiniciosRef.current = nextResets;

    setRespuestas(emptyResponses);
    setMarkedNumbers([]);
    setReiniciosAntitrampa(nextResets);
    setPreguntaActualIndex(0);
    setShowQuestionMap(false);
    setShowBlankModal(false);

    persistToSessionStorage({
      respuestas: emptyResponses,
      markedNumbers: [],
      reiniciosAntitrampa: nextResets,
    });
  }, [persistToSessionStorage]);

  const handleSelectAnswer = useCallback(
    (numeroPregunta: number, clave: ClaveAlternativa) => {
      const key = String(numeroPregunta);
      setRespuestas((prev) => {
        const current = prev[key];
        const nextValue: ClaveAlternativa | null =
          current === clave ? null : clave;
        const nextRespuestas: RespuestasAlumno = {
          ...prev,
          [key]: nextValue,
        };
        respuestasRef.current = nextRespuestas;
        persistToSessionStorage({
          respuestas: nextRespuestas,
          markedNumbers: markedNumbersRef.current,
          reiniciosAntitrampa: reiniciosRef.current,
        });
        return nextRespuestas;
      });
    },
    [persistToSessionStorage]
  );

  const handleToggleReviewMark = useCallback(
    (numeroPregunta: number) => {
      setMarkedNumbers((prev) => {
        const exists = prev.includes(numeroPregunta);
        const nextMarked = exists
          ? prev.filter((n) => n !== numeroPregunta)
          : [...prev, numeroPregunta];
        markedNumbersRef.current = nextMarked;
        persistToSessionStorage({
          respuestas: respuestasRef.current,
          markedNumbers: nextMarked,
          reiniciosAntitrampa: reiniciosRef.current,
        });
        return nextMarked;
      });
    },
    [persistToSessionStorage]
  );

  function handleJumpToBlock(bloqueId: string) {
    const targetIdx = preguntas.findIndex((q) => q.bloque_id === bloqueId);
    if (targetIdx >= 0) {
      setPreguntaActualIndex(targetIdx);
    }
  }

  function handleRequestFinish() {
    if (blancosCount > 0) {
      setShowBlankModal(true);
      return;
    }
    void attemptSubmit();
  }

  function handleReturnToFirstBlank() {
    const firstBlankIndex = preguntas.findIndex(
      (q) => !isValidClave(respuestas[String(q.numero_pregunta)])
    );
    if (firstBlankIndex >= 0) {
      setPreguntaActualIndex(firstBlankIndex);
    }
    setShowBlankModal(false);
    setShowQuestionMap(false);
  }

  if (!currentQuestion) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
        <p className="text-sm font-semibold text-red-700">
          Este simulacro no contiene preguntas disponibles.
        </p>
      </div>
    );
  }

  const currentAnswer =
    respuestas[String(currentQuestion.numero_pregunta)] ?? null;
  const isCurrentMarked = markedSet.has(currentQuestion.numero_pregunta);
  const currentBlockName =
    sortedBlocks.find((b) => b.id === currentQuestion.bloque_id)?.nombre ??
    "Bloque";

  return (
    <div className="relative z-0 flex flex-1 flex-col bg-slate-50 text-slate-900">
      <AntiCheatGuard
        active={!isExamFinished}
        onResetExam={handleAntiCheatReset}
      />

      <BlankCheckModal
        isOpen={showBlankModal}
        blancosCount={blancosCount}
        isSubmitting={isSubmitting}
        onReturnToFirstBlank={handleReturnToFirstBlank}
        onConfirmSubmit={() => void attemptSubmit()}
      />

      {/* Barra Superior Fija (z-20) */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <ExamCountdownTimer
            fechaInicio={simulacro.fecha_inicio}
            duracionMinutos={simulacro.duracion_minutos}
            isExamFinished={isExamFinished}
            onTimeExpired={handleTimeExpired}
          />

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setModoCartillaRapida((prev) => !prev)}
              aria-pressed={modoCartillaRapida}
              className={`inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-opacity ${
                modoCartillaRapida
                  ? "border-brand bg-brand text-white"
                  : "border-slate-300 bg-white text-slate-800 hover:opacity-90"
              }`}
            >
              <Grid2X2 className="h-4 w-4" />
              <span>Cartilla</span>
            </button>

            <button
              type="button"
              onClick={() => setShowQuestionMap((prev) => !prev)}
              aria-expanded={showQuestionMap}
              className={`inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-opacity ${
                showQuestionMap
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-300 bg-white text-slate-800 hover:opacity-90"
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
              <span>
                Mapa ({preguntas.length - blancosCount}/{preguntas.length})
              </span>
            </button>

            <ThemeToggle className="min-h-[48px] px-2.5" />
          </div>
        </div>

        {/* Selector compacto de bloques */}
        {sortedBlocks.length > 1 ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {sortedBlocks.map((bloque) => {
              const isSelected = bloque.id === activeBlockId;
              return (
                <button
                  key={bloque.id}
                  type="button"
                  onClick={() => handleJumpToBlock(bloque.id)}
                  className={`min-h-[48px] rounded-xl px-3 py-1.5 text-xs font-bold transition-colors break-words ${
                    isSelected
                      ? "bg-brand-soft text-brand-soft-text ring-2 ring-brand"
                      : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {bloque.nombre}
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Mapa de Preguntas desplegable */}
        {showQuestionMap ? (
          <div className="mt-2.5 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="mb-2 flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-700">
              <span className="inline-flex items-center gap-1">
                <span className="h-3 w-3 rounded bg-emerald-600" /> Respondida
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-3 w-3 rounded bg-amber-400" /> Revisar
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-3 w-3 rounded border border-slate-300 bg-white" />{" "}
                Pendiente
              </span>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {preguntas.map((q, index) => {
                const isAnswered = isValidClave(
                  respuestas[String(q.numero_pregunta)]
                );
                const isMarked = markedSet.has(q.numero_pregunta);
                const isCurrent = index === preguntaActualIndex;

                let cellClass =
                  "border border-slate-300 bg-white text-slate-800";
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
                    onClick={() => {
                      setPreguntaActualIndex(index);
                      setShowQuestionMap(false);
                    }}
                    className={`min-h-[48px] rounded-xl text-xs font-bold transition-transform ${cellClass} ${
                      isCurrent ? "ring-2 ring-brand ring-offset-1" : ""
                    }`}
                  >
                    {q.numero_pregunta}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </header>

      {/* Banner de reintento de red si falla envío */}
      {networkError ? (
        <div
          role="alert"
          className="mx-3 mt-3 rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm text-red-900"
        >
          <div className="flex items-start gap-2">
            <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
            <div className="min-w-0 flex-1">
              <p className="font-bold break-words">{networkError}</p>
              {autoRetryActive ? (
                <p className="mt-1 text-xs text-red-800 break-words">
                  Tus respuestas siguen seguras en el dispositivo. Reintentando
                  automáticamente cada 3 segundos...
                </p>
              ) : null}
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void attemptSubmit()}
            className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-red-700 px-4 text-sm font-bold text-white hover:bg-red-800 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${isSubmitting ? "animate-spin" : ""}`}
            />
            <span>
              {isSubmitting ? "Reintentando..." : "Reintentar envío ahora"}
            </span>
          </button>
        </div>
      ) : null}

      {reiniciosAntitrampa > 0 ? (
        <div className="mx-3 mt-3 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" />
          <span className="break-words">
            Reinicios anti-trampa registrados: {reiniciosAntitrampa}
          </span>
        </div>
      ) : null}

      {/* Contenido Principal (z-0) */}
      <main className="flex-1 px-3 py-4">
        {modoCartillaRapida ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-3 border-b border-slate-100 pb-2.5">
              <p className="text-xs font-bold uppercase tracking-wide text-brand">
                Modo Cartilla Rápida
              </p>
              <h2 className="text-sm font-bold text-slate-900 break-words">
                {currentBlockName} ({questionsInActiveBlock.length} preguntas)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 break-words">
                Toca una burbuja para marcar o vuelve a tocarla para dejar en
                blanco.
              </p>
            </div>

            <div className="space-y-2.5">
              {questionsInActiveBlock.map((question) => (
                <CartillaQuestionRow
                  key={question.id}
                  numeroPregunta={question.numero_pregunta}
                  selected={
                    respuestas[String(question.numero_pregunta)] ?? null
                  }
                  onSelectAnswer={handleSelectAnswer}
                />
              ))}
            </div>
          </section>
        ) : (
          /* Renderizado Single-Card (solo 1 pregunta en el DOM) */
          <SingleQuestionCard
            question={currentQuestion}
            questionIndex={preguntaActualIndex}
            totalQuestions={preguntas.length}
            blockName={currentBlockName}
            currentAnswer={currentAnswer}
            isMarked={isCurrentMarked}
            onToggleReviewMark={handleToggleReviewMark}
            onSelectAnswer={handleSelectAnswer}
          />
        )}
      </main>

      {/* Pie de Navegación y Entrega */}
      <footer className="sticky bottom-0 z-20 border-t border-slate-200 bg-white px-3 py-3">
        {!modoCartillaRapida ? (
          <div className="mb-2.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                setPreguntaActualIndex((prev) => Math.max(0, prev - 1))
              }
              disabled={preguntaActualIndex === 0}
              className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Anterior</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setPreguntaActualIndex((prev) =>
                  Math.min(preguntas.length - 1, prev + 1)
                )
              }
              disabled={preguntaActualIndex >= preguntas.length - 1}
              className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-40"
            >
              <span>Siguiente</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        ) : null}

        <button
          type="button"
          disabled={isSubmitting}
          onClick={handleRequestFinish}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-base font-extrabold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
        >
          <Send className="h-5 w-5" />
          <span>
            {isSubmitting ? "Registrando examen..." : "Finalizar Examen"}
          </span>
        </button>
      </footer>
    </div>
  );
}
