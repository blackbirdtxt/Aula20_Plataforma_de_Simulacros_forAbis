"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AntiCheatGuard } from "@/components/student/AntiCheatGuard";
import { BlankCheckModal } from "@/components/student/BlankCheckModal";
import type { AuthenticatedStudent } from "@/components/student/StudentLoginForm";
import { CartillaView } from "@/components/student/exam/CartillaView";
import { ExamFooter } from "@/components/student/exam/ExamFooter";
import { ExamNotices } from "@/components/student/exam/ExamNotices";
import { ExamSummarySidebar } from "@/components/student/exam/ExamSummarySidebar";
import { ExamTopBar } from "@/components/student/exam/ExamTopBar";
import { MapaView } from "@/components/student/exam/MapaView";
import { SingleQuestionCard } from "@/components/student/exam/SingleQuestionCard";
import type { ExamViewTab, PersistedExamState } from "@/components/student/exam/examShared";
import { isValidClave } from "@/lib/scoreCalculator";
import type {
  Bloque,
  ClaveAlternativa,
  Pregunta,
  RespuestasAlumno,
  Simulacro,
} from "@/types/database";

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
      <ExamTopBar
        effectiveEndMs={effectiveEndMs}
        isExamFinished={isExamFinished}
        onTimeExpired={handleTimeExpired}
        sortedBlocks={sortedBlocks}
        activeBlockId={activeBlockId}
        blockStatsById={blockStatsById}
        currentBlockName={currentBlockName}
        activeBlockStats={activeBlockStats}
        isBlockMenuOpen={isBlockMenuOpen}
        onToggleBlockMenu={() => setIsBlockMenuOpen((prev) => !prev)}
        onJumpToBlock={handleJumpToBlock}
        activeView={activeView}
        onChangeView={setActiveView}
        preguntasCount={preguntas.length}
        blancosCount={blancosCount}
      />

      {/* Avisos discretos (Realtime, Ingreso Tardío, Red, Anti-trampa) */}
      <ExamNotices
        examUpdatedNotice={examUpdatedNotice}
        onDismissExamUpdatedNotice={onDismissExamUpdatedNotice}
        ingresoTardio={ingresoTardio}
        minutosRetraso={minutosRetraso}
        networkError={networkError}
        autoRetryActive={autoRetryActive}
        isSubmitting={isSubmitting}
        onRetry={() => void attemptSubmit()}
        reiniciosAntitrampa={reiniciosAntitrampa}
      />

      {/* Contenido Principal Adaptativo */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-3 py-4 sm:px-6">
        <div className="lg:grid lg:grid-cols-[1fr_280px] lg:items-start lg:gap-6">
          {/* Columna Principal */}
          <div className="min-w-0">
            {activeView === "cartilla" ? (
              <CartillaView
                currentBlockName={currentBlockName}
                questionsInActiveBlock={questionsInActiveBlock}
                questionIndexByNumber={questionIndexByNumber}
                respuestas={respuestas}
                onSelectAnswer={handleSelectAnswer}
                onOpenQuestion={handleOpenQuestionFromView}
                onBack={() => setActiveView("preguntas")}
              />
            ) : activeView === "mapa" ? (
              <MapaView
                preguntas={preguntas}
                blancosCount={blancosCount}
                respuestas={respuestas}
                markedSet={markedSet}
                preguntaActualIndex={preguntaActualIndex}
                mapSelectedIndex={mapSelectedIndex}
                onSelectMapCell={setMapSelectedIndex}
                onSelectAnswer={handleSelectAnswer}
                onOpenQuestion={handleOpenQuestionFromView}
                onBack={() => setActiveView("preguntas")}
              />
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
          <ExamSummarySidebar
            studentName={student.nombre_completo}
            respondidasCount={preguntas.length - blancosCount}
            blancosCount={blancosCount}
            markedCount={markedNumbers.length}
            preguntas={preguntas}
            respuestas={respuestas}
            markedSet={markedSet}
            preguntaActualIndex={preguntaActualIndex}
            onOpenQuestion={handleOpenQuestionFromView}
          />
        </div>
      </main>

      {/* Pie de Navegación y Entrega */}
      <ExamFooter
        activeView={activeView}
        preguntaActualIndex={preguntaActualIndex}
        preguntasCount={preguntas.length}
        onPrev={() => setPreguntaActualIndex((prev) => Math.max(0, prev - 1))}
        onNext={() =>
          setPreguntaActualIndex((prev) =>
            Math.min(preguntas.length - 1, prev + 1)
          )
        }
        isSubmitting={isSubmitting}
        onFinish={handleRequestFinish}
      />
    </div>
  );
}
