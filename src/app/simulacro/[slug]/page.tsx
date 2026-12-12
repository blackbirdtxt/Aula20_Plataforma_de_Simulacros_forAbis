"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  RefreshCw,
  Trophy,
} from "lucide-react";
import { usePlatformConfig } from "@/components/shared/PlatformConfigProvider";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { TutorAvatar } from "@/components/shared/TutorAvatar";
import { BeeLoader } from "@/components/ui/BeeLoader";
import { BeeMark } from "@/components/ui/BeeMark";
import { BRAND_EVAL } from "@/lib/brand";
import { ExamWorkspace } from "@/components/student/ExamWorkspace";
import {
  StudentLoginForm,
  type AuthenticatedStudent,
} from "@/components/student/StudentLoginForm";
import { WaitingRoom } from "@/components/student/WaitingRoom";
import {
  calculateExamScore,
  type ScoreCalculationResult,
} from "@/lib/scoreCalculator";
import { createClient } from "@/lib/supabase/client";
import type {
  Bloque,
  Pregunta,
  RespuestasAlumno,
  Simulacro,
} from "@/types/database";

const MIN_LOAD_MS = 1400;

type StudentStage =
  | "loading"
  | "not_found"
  | "error"
  | "closed"
  | "login"
  | "waiting"
  | "starting"
  | "exam"
  | "submitted";

function SimulacroStudentFlow() {
  const params = useParams<{ slug: string }>();
  const slug = typeof params?.slug === "string" ? params.slug : "";
  const { config, refreshConfig } = usePlatformConfig();

  const [stage, setStage] = useState<StudentStage>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [simulacro, setSimulacro] = useState<Simulacro | null>(null);
  const [bloques, setBloques] = useState<Bloque[]>([]);
  const [preguntas, setPreguntas] = useState<Pregunta[]>([]);

  const [student, setStudent] = useState<AuthenticatedStudent | null>(null);
  const [submittedResult, setSubmittedResult] =
    useState<ScoreCalculationResult | null>(null);
  const [examUpdatedNotice, setExamUpdatedNotice] = useState(false);
  const stageRef = useRef<StudentStage>(stage);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  const loadSimulacroData = useCallback(async () => {
    if (!slug) {
      setStage("not_found");
      return;
    }

    setStage("loading");
    setLoadError(null);

    const startedAt = Date.now();
    const waitMinimum = async () => {
      const remaining = MIN_LOAD_MS - (Date.now() - startedAt);
      if (remaining > 0) {
        await new Promise((resolve) => window.setTimeout(resolve, remaining));
      }
    };

    try {
      const supabase = createClient();

      const { data: simData, error: simError } = await supabase
        .from("simulacros")
        .select("*")
        .eq("slug", slug)
        .maybeSingle();

      if (simError) {
        setLoadError(`Error cargando el simulacro: ${simError.message}`);
        await waitMinimum();
        setStage("error");
        return;
      }

      if (!simData) {
        await waitMinimum();
        setStage("not_found");
        return;
      }

      const [
        { data: bloquesData, error: bloquesError },
        { data: preguntasData, error: preguntasError },
      ] = await Promise.all([
        supabase
          .from("bloques")
          .select("*")
          .eq("simulacro_id", simData.id)
          .order("orden", { ascending: true }),
        supabase
          .from("preguntas")
          .select("*")
          .eq("simulacro_id", simData.id)
          .order("numero_pregunta", { ascending: true }),
      ]);

      if (bloquesError) {
        setLoadError(`Error cargando bloques: ${bloquesError.message}`);
        await waitMinimum();
        setStage("error");
        return;
      }
      if (preguntasError) {
        setLoadError(`Error cargando preguntas: ${preguntasError.message}`);
        await waitMinimum();
        setStage("error");
        return;
      }

      setSimulacro(simData);
      setBloques(bloquesData ?? []);
      setPreguntas(preguntasData ?? []);
      await refreshConfig(simData.tutor_id ?? null);

      const endMs =
        new Date(simData.fecha_inicio).getTime() +
        simData.duracion_minutos * 60_000;
      const isVirtual = simData.modalidad === "virtual";

      await waitMinimum();

      if (!isVirtual && Date.now() > endMs) {
        setStage("closed");
      } else {
        setStage("login");
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "No se pudo conectar con el servidor.";
      setLoadError(msg);
      await waitMinimum();
      setStage("error");
    }
  }, [slug, refreshConfig]);

  const refreshSimulacroSilently = useCallback(async (simId: string) => {
    try {
      const supabase = createClient();
      const [
        { data: simData },
        { data: bloquesData },
        { data: preguntasData },
      ] = await Promise.all([
        supabase.from("simulacros").select("*").eq("id", simId).maybeSingle(),
        supabase
          .from("bloques")
          .select("*")
          .eq("simulacro_id", simId)
          .order("orden", { ascending: true }),
        supabase
          .from("preguntas")
          .select("*")
          .eq("simulacro_id", simId)
          .order("numero_pregunta", { ascending: true }),
      ]);

      if (simData) {
        setSimulacro(simData);
      }
      if (bloquesData) {
        setBloques(bloquesData);
      }
      if (preguntasData) {
        setPreguntas(preguntasData);
      }

      if (stageRef.current === "exam" || stageRef.current === "waiting") {
        setExamUpdatedNotice(true);
        if (noticeTimerRef.current !== null) {
          window.clearTimeout(noticeTimerRef.current);
        }
        noticeTimerRef.current = window.setTimeout(() => {
          setExamUpdatedNotice(false);
        }, 6000);
      }
    } catch {
      // Silencioso para no interrumpir al alumno si hay microcorte
    }
  }, []);

  useEffect(() => {
    const simId = simulacro?.id;
    if (!simId) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`simulacro-live-${simId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "simulacros",
          filter: `id=eq.${simId}`,
        },
        () => {
          void refreshSimulacroSilently(simId);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "bloques",
          filter: `simulacro_id=eq.${simId}`,
        },
        () => {
          void refreshSimulacroSilently(simId);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "preguntas",
          filter: `simulacro_id=eq.${simId}`,
        },
        () => {
          void refreshSimulacroSilently(simId);
        }
      )
      .subscribe();

    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
      void supabase.removeChannel(channel);
    };
  }, [simulacro?.id, refreshSimulacroSilently]);

  useEffect(() => {
    const initTimer = window.setTimeout(() => {
      void loadSimulacroData();
    }, 0);
    return () => window.clearTimeout(initTimer);
  }, [loadSimulacroData]);

  const handleAuthenticated = useCallback((authStudent: AuthenticatedStudent) => {
    setStudent(authStudent);
    setStage("waiting");
  }, []);

  const handleStartExam = useCallback(() => {
    if (!simulacro) return;
    const now = Date.now();
    const startMs = new Date(simulacro.fecha_inicio).getTime();
    const endMs = startMs + simulacro.duracion_minutos * 60_000;
    const isVirtual = simulacro.modalidad === "virtual";

    if (!isVirtual && now > endMs) {
      setStage("closed");
      return;
    }
    if (now >= startMs) {
      setStage("starting");
    }
  }, [simulacro]);

  useEffect(() => {
    if (stage !== "starting") return;
    const timer = window.setTimeout(() => {
      setStage("exam");
    }, MIN_LOAD_MS);
    return () => window.clearTimeout(timer);
  }, [stage]);

  const handleSubmitExam = useCallback(
    async (payload: {
      respuestas: RespuestasAlumno;
      reinicios_antitrampa: number;
      ingreso_tardio?: boolean;
      minutos_retraso?: number;
    }): Promise<{ ok: boolean; errorMessage?: string; fatal?: boolean }> => {
      if (!simulacro || !student) {
        return {
          ok: false,
          errorMessage: "Faltan datos del alumno o simulacro.",
          fatal: true,
        };
      }

      try {
        const supabase = createClient();

        // Bloqueo de doble entrega al enviar
        const { data: existingEntrega, error: checkError } = await supabase
          .from("entregas_alumnos")
          .select("id")
          .eq("simulacro_id", simulacro.id)
          .eq("dni_codigo", student.dni_codigo)
          .maybeSingle();

        if (checkError) {
          return {
            ok: false,
            errorMessage: `Error de red al verificar entrega: ${checkError.message}`,
            fatal: false,
          };
        }

        if (existingEntrega) {
          return {
            ok: false,
            errorMessage:
              "Ya existe una entrega registrada con tu DNI/Código para este simulacro.",
            fatal: true,
          };
        }

        const scoreResult = calculateExamScore({
          bloques,
          preguntas,
          respuestas: payload.respuestas,
        });

        const baseInsert = {
          simulacro_id: simulacro.id,
          dni_codigo: student.dni_codigo,
          nombre_completo: student.nombre_completo,
          aula_turno: student.aula_turno,
          respuestas: payload.respuestas,
          detalle_bloques: scoreResult.detalle_bloques,
          puntaje_total: scoreResult.puntaje_total,
          total_buenas: scoreResult.total_buenas,
          total_malas: scoreResult.total_malas,
          total_blancos: scoreResult.total_blancos,
          reinicios_antitrampa: payload.reinicios_antitrampa,
        };

        let { error: insertError } = await supabase
          .from("entregas_alumnos")
          .insert({
            ...baseInsert,
            ingreso_tardio: Boolean(payload.ingreso_tardio),
            minutos_retraso: payload.minutos_retraso ?? 0,
          });

        if (
          insertError &&
          (insertError.code === "PGRST204" ||
            insertError.code === "42703" ||
            insertError.message.includes("ingreso_tardio") ||
            insertError.message.includes("minutos_retraso"))
        ) {
          const fallbackRes = await supabase
            .from("entregas_alumnos")
            .insert(baseInsert);
          insertError = fallbackRes.error;
        }

        if (insertError) {
          if (insertError.code === "23505") {
            return {
              ok: false,
              errorMessage:
                "Tu entrega ya había sido registrada anteriormente.",
              fatal: true,
            };
          }
          return {
            ok: false,
            errorMessage: `Error guardando respuestas: ${insertError.message}`,
            fatal: false,
          };
        }

        setSubmittedResult(scoreResult);
        setStage("submitted");
        return { ok: true };
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Sin conexión a internet para enviar tus respuestas.";
        return { ok: false, errorMessage: msg, fatal: false };
      }
    },
    [simulacro, student, bloques, preguntas]
  );

  return (
    <div className="min-h-[100dvh] w-full bg-slate-200/70 dark:bg-slate-950">
      <div
        className={`mx-auto flex min-h-[100dvh] w-full flex-col bg-app-bg text-app-text shadow-sm ${
          stage === "exam" ? "max-w-5xl" : "max-w-md"
        }`}
      >
        {stage !== "exam" ? (
          <div className="flex items-center justify-between border-b border-slate-200 bg-app-surface/90 px-4 py-2.5 dark:border-slate-800">
            <div className="flex min-w-0 items-center gap-2">
              <BeeMark className="h-6 w-6 shrink-0" />
              <span className="truncate text-xs font-bold text-slate-700 dark:text-slate-200">
                {BRAND_EVAL}
              </span>
            </div>
            <ThemeToggle className="min-h-[38px] px-2.5 py-1 text-xs" />
          </div>
        ) : null}
        {stage === "loading" || stage === "starting" ? (
          <BeeLoader
            className="flex-1"
            subtitle={
              stage === "starting"
                ? "Preparando tu examen..."
                : "Cargando simulacro..."
            }
          />
        ) : null}

        {stage === "not_found" ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <TutorAvatar estado="duda" size="md" />
            <h1 className="mt-4 text-xl font-bold text-slate-900">
              Simulacro no encontrado
            </h1>
            <p className="mt-2 text-sm text-slate-600 break-words">
              Verifica el enlace compartido por tu tutora en{" "}
              <strong>{BRAND_EVAL}</strong>. El código{" "}
              <strong className="font-mono">{slug}</strong> no corresponde a un
              simulacro activo.
            </p>
          </div>
        ) : null}

        {stage === "error" ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <AlertCircle className="h-12 w-12 text-red-600" />
            <h1 className="mt-3 text-lg font-bold text-slate-900">
              Error de conexión
            </h1>
            <p className="mt-2 text-sm text-slate-600 break-words">
              {loadError ?? "No se pudo cargar el simulacro."}
            </p>
            <button
              type="button"
              onClick={() => void loadSimulacroData()}
              className="mt-5 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-bold text-white hover:bg-brand-hover"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Reintentar</span>
            </button>
          </div>
        ) : null}

        {stage === "closed" && simulacro ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <TutorAvatar estado="advertencia" size="md" />
            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-slate-200 px-3 py-1 text-xs font-bold text-slate-800">
              <Clock className="h-3.5 w-3.5" />
              <span>Ventana cerrada</span>
            </div>
            <h1 className="mt-3 text-xl font-bold text-slate-900 break-words">
              Simulacro Finalizado
            </h1>
            <p className="mt-2 text-sm text-slate-600 break-words">
              El horario establecido para{" "}
              <strong>{simulacro.titulo}</strong> ya culminó. Comunícate con
              tu tutora si necesitas asistencia.
            </p>
          </div>
        ) : null}

        {stage === "login" && simulacro ? (
          <StudentLoginForm
            simulacro={simulacro}
            onAuthenticated={handleAuthenticated}
          />
        ) : null}

        {stage === "waiting" && simulacro && student ? (
          <WaitingRoom
            simulacro={simulacro}
            student={student}
            onStartExam={handleStartExam}
          />
        ) : null}

        {stage === "exam" && simulacro && student ? (
          <ExamWorkspace
            simulacro={simulacro}
            bloques={bloques}
            preguntas={preguntas}
            student={student}
            examUpdatedNotice={examUpdatedNotice}
            onDismissExamUpdatedNotice={() => setExamUpdatedNotice(false)}
            onSubmitExam={handleSubmitExam}
          />
        ) : null}

        {stage === "submitted" && simulacro && student ? (
          <div className="flex flex-1 flex-col justify-center px-4 py-8">
            <div className="rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-sm">
              <div className="flex justify-center">
                <TutorAvatar estado="exito" size="lg" />
              </div>

              <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">
                <CheckCircle2 className="h-4 w-4" />
                <span>Entrega Confirmada</span>
              </div>

              <h1 className="mt-3 text-xl font-extrabold text-slate-900 break-words">
                ¡Examen registrado con éxito!
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-700 break-words">
                {config.mensaje_exito}
              </p>

              <div className="mt-4 rounded-xl bg-slate-50 p-3 text-left text-xs text-slate-700">
                <p className="break-words">
                  <strong>Alumno:</strong> {student.nombre_completo}
                </p>
                <p className="mt-1">
                  <strong>DNI/Código:</strong> {student.dni_codigo}
                </p>
                <p className="mt-1 break-words">
                  <strong>Aula/Turno:</strong> {student.aula_turno}
                </p>
              </div>

              {simulacro.mostrar_resultados_alumno && submittedResult ? (
                <div className="mt-5 space-y-3 text-left">
                  <div className="rounded-xl bg-brand p-4 text-center text-white">
                    <p className="flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-white/90">
                      <Trophy className="h-4 w-4" />
                      <span>Puntaje Total Obtenido</span>
                    </p>
                    <p className="mt-1 text-3xl font-extrabold">
                      {submittedResult.puntaje_total.toFixed(3)}
                    </p>
                    <div className="mt-2 flex justify-center gap-4 text-xs font-semibold text-white/90">
                      <span>Buenas: {submittedResult.total_buenas}</span>
                      <span>Malas: {submittedResult.total_malas}</span>
                      <span>Blancos: {submittedResult.total_blancos}</span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-700">
                      Desglose por bloques
                    </p>
                    {submittedResult.detalle_bloques.map((item) => (
                      <div
                        key={item.bloque_id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 break-words">
                            {item.nombre}
                          </p>
                          <p className="mt-0.5 text-slate-600">
                            {item.buenas} B · {item.malas} M · {item.blancos} Bl
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-sm font-extrabold text-brand">
                          {item.puntaje.toFixed(3)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600 break-words">
                  Las claves y puntajes oficiales serán publicados por tu tutora
                  al finalizar la jornada.
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default function SimulacroStudentPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[100dvh] w-full bg-slate-200/70">
          <div className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col bg-app-bg text-app-text shadow-sm">
            <BeeLoader className="flex-1" />
          </div>
        </div>
      }
    >
      <SimulacroStudentFlow />
    </Suspense>
  );
}
