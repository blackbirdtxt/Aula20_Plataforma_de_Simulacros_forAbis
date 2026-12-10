"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Grid2X2,
  Info,
  LayoutGrid,
  RefreshCw,
  Send,
  WifiOff,
  X,
} from "lucide-react";
import { ResilientImage } from "@/components/shared/ResilientImage";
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

type ExamViewTab = "preguntas" | "cartilla" | "mapa";

type PersistedExamState = {
  respuestas: RespuestasAlumno;
  markedNumbers: number[];
  examStartTimestamp: number;
  reiniciosAntitrampa: number;
};

interface ExamWorkspaceProps {
  simulacro: Simulacro;
  bloques: Bloque[];
  preguntas: Pregunta[];
  student: AuthenticatedStudent;
  examUpdatedNotice?: boolean;
  onDismissExamUpdatedNotice?: () => void;
  onSubmitExam: (payload: {
    respuestas: RespuestasAlumno;
    reinicios_antitrampa: number;
    ingreso_tardio?: boolean;
    minutos_retraso?: number;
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
  endMs,
  isExamFinished,
  onTimeExpired,
}: {
  endMs: number;
  isExamFinished: boolean;
  onTimeExpired: () => void;
}) {
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const autoSubmittedRef = useRef(false);

  useEffect(() => {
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
  }, [endMs, isExamFinished, onTimeExpired]);

  const isUrgentTime = remainingSeconds !== null && remainingSeconds <= 300;

  return (
    <div
      className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1 font-mono text-xs font-extrabold sm:px-3 sm:text-sm ${
        isUrgentTime ? "bg-red-100 text-red-800" : "bg-slate-900 text-white"
      }`}
    >
      <Clock className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
      <span>
        {remainingSeconds === null ? "--:--:--" : formatClock(remainingSeconds)}
      </span>
    </div>
  );
});

const CartillaQuestionRow = memo(function CartillaQuestionRow({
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
    <div className="exam-question-card flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 dark:border-slate-800 dark:bg-slate-900">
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
    <article className="exam-question-card rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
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

export function ExamWorkspace({
  simulacro,
  bloques,
  preguntas,
  student,
  examUpdatedNotice = false,
  onDismissExamUpdatedNotice,
  onSubmitExam,
}: ExamWorkspaceProps) {
  const storageKey = `sim_exam_${simulacro.id}_${student.dni_codigo}`;

  const [respuestas, setRespuestas] = useState<RespuestasAlumno>({});
  const [markedNumbers, setMarkedNumbers] = useState<number[]>([]);
  const [reiniciosAntitrampa, setReiniciosAntitrampa] = useState(0);
  const [examStartTimestamp, setExamStartTimestamp] = useState<number>(() =>
    Date.now()
  );
  const [preguntaActualIndex, setPreguntaActualIndex] = useState(0);

  const [activeView, setActiveView] = useState<ExamViewTab>("preguntas");
  const [isBlockMenuOpen, setIsBlockMenuOpen] = useState(false);
  const [mapSelectedIndex, setMapSelectedIndex] = useState<number | null>(null);
  const [showBlankModal, setShowBlankModal] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [autoRetryActive, setAutoRetryActive] = useState(false);
  const [isExamFinished, setIsExamFinished] = useState(false);

  const respuestasRef = useRef<RespuestasAlumno>({});
  const markedNumbersRef = useRef<number[]>([]);
  const reiniciosRef = useRef(0);
  const examStartTimestampRef = useRef<number>(examStartTimestamp);
  const submittingRef = useRef(false);

  useEffect(() => {
    respuestasRef.current = respuestas;
    markedNumbersRef.current = markedNumbers;
    reiniciosRef.current = reiniciosAntitrampa;
    examStartTimestampRef.current = examStartTimestamp;
  }, [respuestas, markedNumbers, reiniciosAntitrampa, examStartTimestamp]);

  const sortedBlocks = useMemo(
    () => [...bloques].sort((a, b) => a.orden - b.orden),
    [bloques]
  );

  const questionIndexByNumber = useMemo(() => {
    const map = new Map<number, number>();
    preguntas.forEach((q, idx) => {
      map.set(q.numero_pregunta, idx);
    });
    return map;
  }, [preguntas]);

  const blockStatsById = useMemo(() => {
    const stats = new Map<string, { answered: number; total: number }>();
    for (const b of sortedBlocks) {
      stats.set(b.id, { answered: 0, total: 0 });
    }
    for (const q of preguntas) {
      const current = stats.get(q.bloque_id);
      if (current) {
        current.total += 1;
        if (isValidClave(respuestas[String(q.numero_pregunta)])) {
          current.answered += 1;
        }
      }
    }
    return stats;
  }, [sortedBlocks, preguntas, respuestas]);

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

  const isVirtual = simulacro.modalidad === "virtual";
  const scheduledStartMs = new Date(simulacro.fecha_inicio).getTime();
  const lateDelayMs = Math.max(0, examStartTimestamp - scheduledStartMs);
  const ingresoTardio = isVirtual && lateDelayMs > 5 * 60_000;
  const minutosRetraso = ingresoTardio ? Math.floor(lateDelayMs / 60_000) : 0;

  const effectiveEndMs = isVirtual
    ? examStartTimestamp + simulacro.duracion_minutos * 60_000
    : scheduledStartMs + simulacro.duracion_minutos * 60_000;

  const persistToLocalStorage = useCallback(
    (nextState: PersistedExamState) => {
      if (typeof window === "undefined") return;
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(nextState));
      } catch {
        // Ignore storage quota errors on constrained mobile browsers.
      }
    },
    [storageKey]
  );

  // Restaurar estado desde localStorage al montar
  useEffect(() => {
    if (typeof window === "undefined") return;
    const restoreTimer = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (!raw) {
          const initialTs = Date.now();
          setExamStartTimestamp(initialTs);
          examStartTimestampRef.current = initialTs;
          persistToLocalStorage({
            respuestas: {},
            markedNumbers: [],
            examStartTimestamp: initialTs,
            reiniciosAntitrampa: 0,
          });
          return;
        }
        const parsed = JSON.parse(raw) as Partial<PersistedExamState>;
        if (parsed.respuestas && typeof parsed.respuestas === "object") {
          setRespuestas(parsed.respuestas);
          respuestasRef.current = parsed.respuestas;
        }
        if (Array.isArray(parsed.markedNumbers)) {
          const cleanMarked = parsed.markedNumbers.filter(
            (n): n is number => typeof n === "number"
          );
          setMarkedNumbers(cleanMarked);
          markedNumbersRef.current = cleanMarked;
        }
        if (
          typeof parsed.examStartTimestamp === "number" &&
          Number.isFinite(parsed.examStartTimestamp)
        ) {
          setExamStartTimestamp(parsed.examStartTimestamp);
          examStartTimestampRef.current = parsed.examStartTimestamp;
        }
        if (
          typeof parsed.reiniciosAntitrampa === "number" &&
          Number.isFinite(parsed.reiniciosAntitrampa)
        ) {
          setReiniciosAntitrampa(parsed.reiniciosAntitrampa);
          reiniciosRef.current = parsed.reiniciosAntitrampa;
        }
      } catch {
        // Ignore malformed localStorage payload.
      }
    }, 0);
    return () => window.clearTimeout(restoreTimer);
  }, [storageKey, persistToLocalStorage]);

  const attemptSubmit = useCallback(async () => {
    if (submittingRef.current || isExamFinished) return;
    submittingRef.current = true;
    setIsSubmitting(true);
    setNetworkError(null);

    const result = await onSubmitExam({
      respuestas: respuestasRef.current,
      reinicios_antitrampa: reiniciosRef.current,
      ingreso_tardio: ingresoTardio,
      minutos_retraso: minutosRetraso,
    });

    submittingRef.current = false;
    setIsSubmitting(false);

    if (result.ok) {
      setIsExamFinished(true);
      setAutoRetryActive(false);
      setShowBlankModal(false);
      if (typeof window !== "undefined") {
        try {
          window.localStorage.removeItem(storageKey);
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
  }, [
    isExamFinished,
    onSubmitExam,
    storageKey,
    ingresoTardio,
    minutosRetraso,
  ]);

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
    setActiveView("preguntas");
    setShowBlankModal(false);

    persistToLocalStorage({
      respuestas: emptyResponses,
      markedNumbers: [],
      examStartTimestamp: examStartTimestampRef.current,
      reiniciosAntitrampa: nextResets,
    });
  }, [persistToLocalStorage]);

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
        persistToLocalStorage({
          respuestas: nextRespuestas,
          markedNumbers: markedNumbersRef.current,
          examStartTimestamp: examStartTimestampRef.current,
          reiniciosAntitrampa: reiniciosRef.current,
        });
        return nextRespuestas;
      });
    },
    [persistToLocalStorage]
  );

  const handleToggleReviewMark = useCallback(
    (numeroPregunta: number) => {
      setMarkedNumbers((prev) => {
        const exists = prev.includes(numeroPregunta);
        const nextMarked = exists
          ? prev.filter((n) => n !== numeroPregunta)
          : [...prev, numeroPregunta];
        markedNumbersRef.current = nextMarked;
        persistToLocalStorage({
          respuestas: respuestasRef.current,
          markedNumbers: nextMarked,
          examStartTimestamp: examStartTimestampRef.current,
          reiniciosAntitrampa: reiniciosRef.current,
        });
        return nextMarked;
      });
    },
    [persistToLocalStorage]
  );

  function handleJumpToBlock(bloqueId: string) {
    const targetIdx = preguntas.findIndex((q) => q.bloque_id === bloqueId);
    if (targetIdx >= 0) {
      setPreguntaActualIndex(targetIdx);
    }
    setIsBlockMenuOpen(false);
  }

  function handleOpenQuestionFromView(targetIndex: number) {
    if (targetIndex >= 0 && targetIndex < preguntas.length) {
      setPreguntaActualIndex(targetIndex);
    }
    setActiveView("preguntas");
    setMapSelectedIndex(null);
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
    setActiveView("preguntas");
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
  const activeBlockStats = blockStatsById.get(activeBlockId) ?? {
    answered: 0,
    total: questionsInActiveBlock.length,
  };
  const mapSelectedQuestion =
    mapSelectedIndex !== null ? preguntas[mapSelectedIndex] : undefined;

  return (
    <div className="relative z-0 flex min-h-[100dvh] flex-1 flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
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

      {/* Barra Superior Fija Compacta (z-20) */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto w-full max-w-5xl px-3 py-2 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Izquierda: Reloj + Selector Retráctil de Curso/Bloque */}
            <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
              <ExamCountdownTimer
                endMs={effectiveEndMs}
                isExamFinished={isExamFinished}
                onTimeExpired={handleTimeExpired}
              />

              {sortedBlocks.length > 0 ? (
                <div className="relative min-w-0 flex-1 sm:max-w-xs">
                  <button
                    type="button"
                    onClick={() => setIsBlockMenuOpen((prev) => !prev)}
                    aria-expanded={isBlockMenuOpen}
                    className="flex min-h-[40px] w-full items-center justify-between gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-1 text-left text-xs font-bold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <span className="truncate">
                      {currentBlockName} ({activeBlockStats.answered}/
                      {activeBlockStats.total})
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 transition-transform ${
                        isBlockMenuOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {isBlockMenuOpen ? (
                    <div className="absolute top-full left-0 z-30 mt-1.5 max-h-72 w-64 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg sm:w-72 dark:border-slate-700 dark:bg-slate-900">
                      {sortedBlocks.map((bloque) => {
                        const isSelected = bloque.id === activeBlockId;
                        const stats = blockStatsById.get(bloque.id) ?? {
                          answered: 0,
                          total: 0,
                        };
                        return (
                          <button
                            key={bloque.id}
                            type="button"
                            onClick={() => handleJumpToBlock(bloque.id)}
                            className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-bold transition-colors ${
                              isSelected
                                ? "bg-brand text-white"
                                : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                            }`}
                          >
                            <span className="truncate">{bloque.nombre}</span>
                            <span
                              className={`shrink-0 font-mono text-[11px] ${
                                isSelected ? "text-white/90" : "text-slate-500"
                              }`}
                            >
                              {stats.answered}/{stats.total}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            {/* Derecha: Pestañas Preguntas | Cartilla | Mapa + Tema */}
            <div className="flex items-center gap-1.5">
              <div
                role="tablist"
                aria-label="Vistas del examen"
                className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeView === "preguntas"}
                  onClick={() => setActiveView("preguntas")}
                  className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-bold transition-opacity ${
                    activeView === "preguntas"
                      ? "bg-brand text-white"
                      : "text-slate-700 hover:opacity-80 dark:text-slate-200"
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Preguntas</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeView === "cartilla"}
                  onClick={() => setActiveView("cartilla")}
                  className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-bold transition-opacity ${
                    activeView === "cartilla"
                      ? "bg-brand text-white"
                      : "text-slate-700 hover:opacity-80 dark:text-slate-200"
                  }`}
                >
                  <Grid2X2 className="h-3.5 w-3.5" />
                  <span>Cartilla</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeView === "mapa"}
                  onClick={() => setActiveView("mapa")}
                  className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-bold transition-opacity ${
                    activeView === "mapa"
                      ? "bg-brand text-white"
                      : "text-slate-700 hover:opacity-80 dark:text-slate-200"
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span>
                    Mapa ({preguntas.length - blancosCount}/{preguntas.length})
                  </span>
                </button>
              </div>

              <ThemeToggle className="min-h-[40px] px-2.5" />
            </div>
          </div>
        </div>
      </header>

      {/* Avisos discretos (Realtime, Ingreso Tardío, Red, Anti-trampa) */}
      <div className="mx-auto w-full max-w-5xl space-y-2 px-3 pt-3 sm:px-6">
        {examUpdatedNotice ? (
          <div
            role="status"
            className="flex items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-900 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200"
          >
            <div className="flex items-center gap-2">
              <RefreshCw className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-300" />
              <span>Examen actualizado por el tutor</span>
            </div>
            {onDismissExamUpdatedNotice ? (
              <button
                type="button"
                onClick={onDismissExamUpdatedNotice}
                aria-label="Cerrar aviso"
                className="rounded-lg p-1 hover:bg-indigo-100 dark:hover:bg-indigo-900"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        ) : null}

        {ingresoTardio ? (
          <div className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-900 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700 dark:text-sky-300" />
            <span className="break-words">
              Ingresaste {minutosRetraso} min después de la hora programada;
              cuentas con tu tiempo completo de examen.
            </span>
          </div>
        ) : null}

        {networkError ? (
          <div
            role="alert"
            className="rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm text-red-900"
          >
            <div className="flex items-start gap-2">
              <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
              <div className="min-w-0 flex-1">
                <p className="font-bold break-words">{networkError}</p>
                {autoRetryActive ? (
                  <p className="mt-1 text-xs text-red-800 break-words">
                    Tus respuestas siguen seguras en el dispositivo.
                    Reintentando automáticamente cada 3 segundos...
                  </p>
                ) : null}
              </div>
            </div>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => void attemptSubmit()}
              className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-red-700 px-4 text-sm font-bold text-white hover:bg-red-800 disabled:opacity-50"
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
          <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" />
            <span className="break-words">
              Reinicios anti-trampa registrados: {reiniciosAntitrampa}
            </span>
          </div>
        ) : null}
      </div>

      {/* Contenido Principal Adaptativo */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-3 py-4 sm:px-6">
        <div className="lg:grid lg:grid-cols-[1fr_280px] lg:items-start lg:gap-6">
          {/* Columna Principal */}
          <div className="min-w-0">
            {activeView === "cartilla" ? (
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
                    onClick={() => setActiveView("preguntas")}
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

                <div className="space-y-2.5">
                  {questionsInActiveBlock.map((question) => (
                    <CartillaQuestionRow
                      key={question.id}
                      numeroPregunta={question.numero_pregunta}
                      questionIndex={
                        questionIndexByNumber.get(question.numero_pregunta) ?? 0
                      }
                      selected={
                        respuestas[String(question.numero_pregunta)] ?? null
                      }
                      onSelectAnswer={handleSelectAnswer}
                      onOpenQuestion={handleOpenQuestionFromView}
                    />
                  ))}
                </div>
              </section>
            ) : activeView === "mapa" ? (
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
                    onClick={() => setActiveView("preguntas")}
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
                        onClick={() =>
                          handleOpenQuestionFromView(mapSelectedIndex)
                        }
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-brand px-3 text-xs font-bold text-white hover:bg-brand-hover"
                      >
                        <span>Ver pregunta completa</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mt-2.5 grid grid-cols-5 gap-1.5">
                      {ALTERNATIVAS_KEYS.map((clave) => {
                        const isSel =
                          respuestas[
                            String(mapSelectedQuestion.numero_pregunta)
                          ] === clave;
                        return (
                          <button
                            key={clave}
                            type="button"
                            onClick={() =>
                              handleSelectAnswer(
                                mapSelectedQuestion.numero_pregunta,
                                clave
                              )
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
                      index === preguntaActualIndex ||
                      index === mapSelectedIndex;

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
                        onClick={() => setMapSelectedIndex(index)}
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
          </div>

          {/* Panel Lateral Compacto en Escritorio (lg:) */}
          <aside className="hidden lg:sticky lg:top-20 lg:block lg:space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-bold uppercase tracking-wide text-brand">
                Resumen del Examen
              </p>
              <p className="mt-1 truncate text-xs font-semibold text-slate-600 dark:text-slate-300">
                {student.nombre_completo}
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-emerald-50 p-2 dark:bg-emerald-950/40">
                  <p className="font-mono text-base font-extrabold text-emerald-700 dark:text-emerald-300">
                    {preguntas.length - blancosCount}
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
                    {markedNumbers.length}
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
                      onClick={() => handleOpenQuestionFromView(index)}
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
        </div>
      </main>

      {/* Pie de Navegación y Entrega */}
      <footer className="sticky bottom-0 z-20 border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto w-full max-w-5xl px-3 py-2.5 sm:px-6 sm:py-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            {activeView === "preguntas" ? (
              <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                <button
                  type="button"
                  onClick={() =>
                    setPreguntaActualIndex((prev) => Math.max(0, prev - 1))
                  }
                  disabled={preguntaActualIndex === 0}
                  className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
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
                  className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <span>Siguiente</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div />
            )}

            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleRequestFinish}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60 sm:w-auto"
            >
              <Send className="h-4 w-4" />
              <span>
                {isSubmitting ? "Registrando examen..." : "Finalizar Examen"}
              </span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
