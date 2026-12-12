"use client";

import { useEffect, useState } from "react";
import {
  BellOff,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  PhoneOff,
  Play,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import { usePlatformConfig } from "@/components/shared/PlatformConfigProvider";
import { BeeMark } from "@/components/ui/BeeMark";
import { BRAND_EVAL } from "@/lib/brand";
import type { AuthenticatedStudent } from "@/components/student/StudentLoginForm";
import type { Simulacro } from "@/types/database";

interface WaitingRoomProps {
  simulacro: Simulacro;
  student: AuthenticatedStudent;
  onStartExam: () => void;
}

const GUIDE_STEPS = [
  {
    number: 1,
    title: "Activa el modo No Molestar",
    description:
      'Activa el modo "No Molestar" en tu teléfono ahora mismo para evitar ventanas emergentes de WhatsApp o redes sociales.',
    icon: BellOff,
  },
  {
    number: 2,
    title: "No bajes notificaciones ni contestes",
    description:
      "Está prohibido deslizar la barra de notificaciones o responder llamadas mientras rindes el simulacro.",
    icon: PhoneOff,
  },
  {
    number: 3,
    title: "Permanece en esta pestaña",
    description:
      "Prohibido salir del navegador, cambiar de pestaña, minimizar la app o usar pantalla dividida.",
    icon: Layers,
  },
  {
    number: 4,
    title: "Tolerancia Cero: reinicio inmediato",
    description:
      "Cualquier salida borra todas tus respuestas y reinicia el examen en la Pregunta 1 mientras el reloj sigue corriendo.",
    icon: RotateCcw,
  },
];

function formatCountdown(msRemaining: number): string {
  const safeSeconds = Math.max(0, Math.floor(msRemaining / 1000));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export function WaitingRoom({
  simulacro,
  student,
  onStartExam,
}: WaitingRoomProps) {
  const { config } = usePlatformConfig();
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    const initTimer = window.setTimeout(() => {
      setNowMs(Date.now());
    }, 0);
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(timer);
    };
  }, []);

  const isVirtual = simulacro.modalidad === "virtual";
  const startMs = new Date(simulacro.fecha_inicio).getTime();
  const endMs = startMs + simulacro.duracion_minutos * 60_000;
  const currentMs = nowMs ?? 0;

  const isBeforeStart = nowMs !== null && currentMs < startMs;
  const isClosed = !isVirtual && nowMs !== null && currentMs > endMs;
  const canStart =
    nowMs !== null &&
    currentMs >= startMs &&
    (isVirtual || currentMs <= endMs);

  const msUntilStart = Math.max(0, startMs - currentMs);
  const msRemainingWindow = Math.max(0, endMs - currentMs);

  const currentStep = GUIDE_STEPS[stepIndex] ?? GUIDE_STEPS[0];
  const StepIcon = currentStep.icon;

  return (
    <div className="flex flex-1 flex-col justify-between gap-4 px-4 py-5">
      <div className="space-y-4">
        {/* Encabezado Alumno + Reloj */}
        <section className="gpu-smooth animate-card-reveal rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wide text-brand">
                Sala de Espera · {BRAND_EVAL}
              </p>
              <h1 className="mt-1 text-lg font-bold text-slate-900 break-words">
                {simulacro.titulo}
              </h1>
              <p className="mt-1 text-xs text-slate-600 break-words">
                {student.nombre_completo} · {student.dni_codigo} (
                {student.aula_turno})
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-xl bg-slate-900 p-4 text-center text-white">
            {nowMs === null ? (
              <p className="text-sm font-semibold text-slate-200">
                Sincronizando horario oficial...
              </p>
            ) : isBeforeStart ? (
              <>
                <p className="flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-300">
                  <Clock className="h-4 w-4" />
                  <span>El examen inicia en</span>
                </p>
                <p className="mt-1 font-mono text-3xl font-extrabold tracking-widest text-white">
                  {formatCountdown(msUntilStart)}
                </p>
                <p className="mt-1 text-xs text-slate-300">
                  El botón se habilitará automáticamente sin recargar.
                </p>
              </>
            ) : isClosed ? (
              <>
                <p className="text-sm font-bold text-red-300">
                  Simulacro Finalizado
                </p>
                <p className="mt-1 text-xs text-slate-300 break-words">
                  La ventana de evaluación ya cerró. Si tuviste algún
                  inconveniente, comunícate con tu tutora.
                </p>
              </>
            ) : isVirtual ? (
              <>
                <p className="flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                  <Clock className="h-4 w-4" />
                  <span>Modalidad Virtual · Examen habilitado</span>
                </p>
                <p className="mt-1 font-mono text-3xl font-extrabold tracking-widest text-emerald-200">
                  {formatCountdown(simulacro.duracion_minutos * 60_000)}
                </p>
                <p className="mt-1 text-xs text-slate-300 break-words">
                  Al ingresar iniciarás tu temporizador personal con{" "}
                  {simulacro.duracion_minutos} minutos completos.
                </p>
              </>
            ) : (
              <>
                <p className="flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                  <Clock className="h-4 w-4" />
                  <span>Simulacro en curso · Tiempo restante</span>
                </p>
                <p className="mt-1 font-mono text-3xl font-extrabold tracking-widest text-emerald-200">
                  {formatCountdown(msRemainingWindow)}
                </p>
                <p className="mt-1 text-xs text-slate-300 break-words">
                  Al ingresar contarás únicamente con el tiempo restante hasta el
                  cierre global.
                </p>
              </>
            )}
          </div>
        </section>

        {/* Guía Interactiva de 4 Pasos (5 min de lectura) */}
        <section className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-500/15">
              <BeeMark className="h-7 w-7" />
            </div>
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                <ShieldAlert className="h-3.5 w-3.5" />
                Guía Obligatoria (5 min)
              </span>
              <h2 className="mt-1 text-base font-bold text-slate-900 break-words">
                Reglas Anti-Trampa · Paso {currentStep.number} de 4
              </h2>
            </div>
          </div>

          {config.mensaje_advertencia ? (
            <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs font-medium text-amber-950 break-words">
              {config.mensaje_advertencia}
            </p>
          ) : null}

          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-white">
                <StepIcon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 break-words">
                  {currentStep.number}. {currentStep.title}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-700 break-words">
                  {currentStep.description}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-center gap-2">
            {GUIDE_STEPS.map((step, index) => (
              <button
                key={step.number}
                type="button"
                onClick={() => setStepIndex(index)}
                aria-label={`Ver regla ${step.number}`}
                className={`min-h-[48px] min-w-[48px] rounded-xl text-xs font-bold transition-colors ${
                  index === stepIndex
                    ? "bg-slate-900 text-white"
                    : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                }`}
              >
                {step.number}
              </button>
            ))}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
              disabled={stepIndex === 0}
              className="flex min-h-[48px] items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Anterior</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setStepIndex((prev) =>
                  Math.min(GUIDE_STEPS.length - 1, prev + 1)
                )
              }
              disabled={stepIndex === GUIDE_STEPS.length - 1}
              className="flex min-h-[48px] items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40"
            >
              <span>Siguiente</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      </div>

      {/* Botón Comenzar Examen */}
      <div className="pb-2">
        <button
          type="button"
          onClick={onStartExam}
          disabled={!canStart}
          className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-base font-bold transition-[background-color,transform] duration-150 ${
            canStart
              ? "bg-emerald-700 text-white hover:bg-emerald-800 active:scale-[0.98]"
              : "cursor-not-allowed bg-slate-300 text-slate-600"
          }`}
        >
          <Play className="h-5 w-5" />
          <span>
            {isClosed
              ? "Simulacro Finalizado"
              : canStart
              ? "Comenzar Examen Ahora"
              : "Esperando hora oficial de inicio..."}
          </span>
        </button>
      </div>
    </div>
  );
}
