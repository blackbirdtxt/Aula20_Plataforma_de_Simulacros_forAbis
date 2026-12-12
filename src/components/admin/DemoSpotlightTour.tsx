"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, PlayCircle, X } from "lucide-react";
import { BeeMark } from "@/components/ui/BeeMark";

export interface DemoTourStep {
  id: string;
  /** Selector CSS del elemento a destacar. Si no existe, la tarjeta se centra. */
  selector?: string;
  /** Ruta a la que navegar si el elemento no está montado en la página actual. */
  href?: string;
  title: string;
  description: string;
}

export const DEMO_TOUR_STEPS: DemoTourStep[] = [
  {
    id: "simulacros",
    selector: '[data-tour="simulacros"]',
    href: "/admin",
    title: "Mis Simulacros y Carpetas",
    description:
      "Organiza tus exámenes por ciclos, aulas o áreas académicas. Crea carpetas, filtra al instante y mantén todo tu año académico bajo control.",
  },
  {
    id: "nuevo-simulacro",
    selector: '[data-tour="nuevo-simulacro"]',
    href: "/admin/crear",
    title: "Nuevo Simulacro e Importador Inteligente",
    description:
      "Crea un examen en minutos: el importador extrae automáticamente preguntas, claves y gráficos desde tus PDF y los deja listos para publicar.",
  },
  {
    id: "compartir-enlace",
    selector: '[data-tour="compartir-enlace"]',
    href: "/admin",
    title: "Compartir Enlace AbiBee Eval",
    description:
      "Genera un enlace directo para tus alumnos con temporizador real y envío automático de resultados. Cópialo o envíalo por WhatsApp con un clic.",
  },
  {
    id: "resultados",
    selector: '[data-tour="resultados"]',
    href: "/admin",
    title: "Resultados, Ranking y Actas",
    description:
      "Analiza el rendimiento por curso, descubre el top de errores más frecuentes y descarga actas y rankings listos para imprimir o compartir.",
  },
  {
    id: "personalizacion",
    selector: '[data-tour="personalizacion"]',
    href: "/admin/personalizacion",
    title: "Personalización y Listo para Usar",
    description:
      "Adapta la plataforma con tu identidad propia: colores, nombre de institución y avatares que verán tus alumnos. Al terminar, explora libremente: puedes crear simulacros de prueba y abrir todas las vistas.",
  },
];

interface DemoSpotlightTourProps {
  open: boolean;
  onFinish: () => void;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const CARD_WIDTH_PX = 340;
const CARD_GAP_PX = 18;
const HIGHLIGHT_PADDING_PX = 8;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Spotlight Walkthrough interactivo de la cuenta Demo.
 * Oscurece la pantalla salvo el área activa (box-shadow gigante), rodea el
 * objetivo con un marco dorado pulsante y muestra una tarjeta flotante
 * responsiva que nunca se sale de pantalla (móvil ni escritorio).
 */
export function DemoSpotlightTour({ open, onFinish }: DemoSpotlightTourProps) {
  const router = useRouter();
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<SpotlightRect | null>(null);
  const [isNavigating, setIsNavigating] = useState(false);
  const pendingPollRef = useRef<number | null>(null);

  const step = DEMO_TOUR_STEPS[stepIndex] ?? DEMO_TOUR_STEPS[0];

  const clearPoll = useCallback(() => {
    if (pendingPollRef.current !== null) {
      window.clearInterval(pendingPollRef.current);
      pendingPollRef.current = null;
    }
  }, []);

  const measureTarget = useCallback((selector?: string): SpotlightRect | null => {
    if (!selector) return null;
    try {
      const element = document.querySelector(selector);
      if (!element) return null;
      const style = window.getComputedStyle(element);
      if (
        style.display === "none" ||
        style.visibility === "hidden" ||
        element.getClientRects().length === 0
      ) {
        return null;
      }
      const box = element.getBoundingClientRect();
      if (box.width <= 0 || box.height <= 0) return null;
      return {
        top: box.top - HIGHLIGHT_PADDING_PX,
        left: box.left - HIGHLIGHT_PADDING_PX,
        width: box.width + HIGHLIGHT_PADDING_PX * 2,
        height: box.height + HIGHLIGHT_PADDING_PX * 2,
      };
    } catch {
      return null;
    }
  }, []);

  // Resolver el objetivo del paso: si no está montado, navegar a su ruta
  // y esperar a que aparezca (manejo seguro en móvil/escritorio).
  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    clearPoll();

    const apply = () => {
      if (cancelled) return;
      const found = measureTarget(step.selector);
      setRect(found);
      setIsNavigating(false);
    };

    const initialTimer = window.setTimeout(() => {
      if (cancelled) return;
      const initial = measureTarget(step.selector);
      if (initial) {
        setRect(initial);
        setIsNavigating(false);
        return;
      }

      if (step.href && window.location.pathname !== step.href) {
        setIsNavigating(true);
        setRect(null);
        router.push(step.href);
        let waited = 0;
        const interval = window.setInterval(() => {
          waited += 120;
          const found = measureTarget(step.selector);
          if (found || waited >= 2400) {
            window.clearInterval(interval);
            pendingPollRef.current = null;
            apply();
          }
        }, 120);
        pendingPollRef.current = interval;
        return;
      }

      // Elemento oculto/colapsado (ej. menú lateral cerrado): expandir y reintentar.
      requestSidebarExpand();
      window.setTimeout(apply, 350);
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(initialTimer);
    };
  }, [open, step, measureTarget, router, clearPoll]);

  // Recalcular en scroll/resize para que el marco siga al objetivo.
  useEffect(() => {
    if (!open) return;
    const handler = () => {
      const found = measureTarget(step.selector);
      setRect(found);
    };
    window.addEventListener("resize", handler, { passive: true });
    window.addEventListener("scroll", handler, { passive: true, capture: true });
    return () => {
      window.removeEventListener("resize", handler);
      window.removeEventListener("scroll", handler, true);
    };
  }, [open, step.selector, measureTarget]);

  // Bloquear el scroll de fondo mientras el tour está abierto.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  const finish = useCallback(() => {
    clearPoll();
    onFinish();
  }, [clearPoll, onFinish]);

  const goNext = useCallback(() => {
    if (stepIndex >= DEMO_TOUR_STEPS.length - 1) {
      finish();
      return;
    }
    setStepIndex((prev) => Math.min(prev + 1, DEMO_TOUR_STEPS.length - 1));
  }, [stepIndex, finish]);

  const goPrev = useCallback(() => {
    setStepIndex((prev) => Math.max(prev - 1, 0));
  }, []);

  // Navegación por teclado (Esc / flechas) — accesible en escritorio.
  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === "Escape") finish();
      if (event.key === "ArrowRight") goNext();
      if (event.key === "ArrowLeft") goPrev();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, finish, goNext, goPrev]);

  const cardPosition = useMemo(() => {
    if (typeof window === "undefined") {
      return { top: 0, left: 0, width: CARD_WIDTH_PX, placement: "below" as const };
    }
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isMobile = vw < 640;
    const cardWidth = isMobile ? Math.min(vw - 24, CARD_WIDTH_PX + 40) : CARD_WIDTH_PX;
    const estimatedHeight = isMobile ? 300 : 250;

    if (!rect) {
      // Sin objetivo: tarjeta centrada (fallback seguro).
      return {
        top: clamp((vh - estimatedHeight) / 2, 12, Math.max(12, vh - estimatedHeight - 12)),
        left: clamp((vw - cardWidth) / 2, 12, Math.max(12, vw - cardWidth - 12)),
        width: cardWidth,
        placement: "center" as const,
      };
    }

    const targetCenterX = rect.left + rect.width / 2;
    const spaceBelow = vh - (rect.top + rect.height);
    const placement: "below" | "above" = spaceBelow >= estimatedHeight + 24 ? "below" : "above";
    const top =
      placement === "below"
        ? rect.top + rect.height + CARD_GAP_PX
        : Math.max(12, rect.top - estimatedHeight - CARD_GAP_PX);

    let left = targetCenterX - cardWidth / 2;
    left = clamp(left, 12, Math.max(12, vw - cardWidth - 12));
    const clampedTop = clamp(top, 12, Math.max(12, vh - estimatedHeight - 12));

    return { top: clampedTop, left, width: cardWidth, placement };
  }, [rect]);

  if (!open) return null;

  const progressLabel = `Paso ${stepIndex + 1} de ${DEMO_TOUR_STEPS.length}`;
  const isLastStep = stepIndex === DEMO_TOUR_STEPS.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tour guiado de AbiBee Studios"
      className="fixed inset-0 z-[130]"
    >
      {/* Objetivo iluminado con marco dorado pulsante + oscurecido global */}
      {rect ? (
        <div
          aria-hidden="true"
          className="demo-spotlight-target pointer-events-none absolute"
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
            borderRadius: 14,
          }}
        />
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ boxShadow: "0 0 0 9999px rgba(15, 23, 42, 0.75)" }}
        />
      )}

      {/* Captura de clics fuera de la tarjeta (el spotlight deja interactuar el objetivo) */}
      <div
        className="absolute inset-0"
        style={{ boxShadow: "inset 0 0 0 9999px transparent" }}
        onClick={finish}
        aria-hidden="true"
      />

      {/* Tarjeta flotante responsiva */}
      <div
        className="demo-tour-card absolute rounded-2xl border border-amber-200/80 bg-white p-5 shadow-2xl dark:border-amber-500/30 dark:bg-slate-900"
        style={{
          top: cardPosition.top,
          left: cardPosition.left,
          width: cardPosition.width,
          maxWidth: "calc(100vw - 24px)",
        }}
        role="document"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-100 to-violet-100 ring-1 ring-amber-200/70 dark:from-amber-500/15 dark:to-violet-500/15 dark:ring-amber-500/20">
              <BeeMark className="h-7 w-7" animatedWings />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide text-amber-600 dark:text-amber-400">
                {progressLabel}
                {isNavigating ? " · abriendo sección…" : ""}
              </p>
              <h2 className="text-sm font-extrabold leading-snug text-slate-900 dark:text-slate-100">
                {step.title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={finish}
            aria-label="Cerrar tour"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-slate-600 break-words dark:text-slate-300">
          {step.description}
        </p>

        {/* Indicador de progreso */}
        <div className="mt-4 flex items-center gap-1.5" aria-hidden="true">
          {DEMO_TOUR_STEPS.map((s, index) => (
            <span
              key={s.id}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                index === stepIndex
                  ? "w-7 bg-amber-500"
                  : index < stepIndex
                    ? "w-3 bg-amber-300 dark:bg-amber-700"
                    : "w-3 bg-slate-200 dark:bg-slate-700"
              }`}
            />
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={goPrev}
            disabled={stepIndex === 0}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-700 transition-opacity hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Anterior</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={finish}
              className="inline-flex min-h-[42px] items-center rounded-xl px-3 text-sm font-semibold text-slate-500 transition-colors hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            >
              Omitir
            </button>
            <button
              type="button"
              onClick={goNext}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-brand px-4 text-sm font-bold text-white transition-[background-color,transform] hover:bg-brand-hover active:scale-[0.98]"
            >
              <span>{isLastStep ? "Finalizar Tour" : "Siguiente"}</span>
              {isLastStep ? (
                <PlayCircle className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function requestSidebarExpand() {
  try {
    window.dispatchEvent(new CustomEvent("abibee:tour-expand-sidebar"));
  } catch {
    // Entornos sin CustomEvent: la tarjeta se centra como fallback.
  }
}

interface DemoSandboxModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Pop-up amigable de protección Sandbox en modo Demo.
 */
export function DemoSandboxModal({ open, onClose }: DemoSandboxModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-sandbox-title"
    >
      <div className="save-modal-in w-full max-w-md rounded-2xl border border-amber-200 bg-white p-5 shadow-2xl dark:border-amber-500/30 dark:bg-slate-900">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-100 to-violet-100 ring-1 ring-amber-200/70 dark:from-amber-500/15 dark:to-violet-500/15 dark:ring-amber-500/20">
            <BeeMark className="h-8 w-8" animatedWings />
          </div>
          <div className="min-w-0">
            <h2
              id="demo-sandbox-title"
              className="text-base font-extrabold text-slate-900 dark:text-slate-100"
            >
              Simulacro protegido
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 break-words dark:text-slate-300">
              Modo Demo: los simulacros de muestra están protegidos para otros
              invitados, pero puedes crear nuevos o probar todas las funciones
              libremente.
            </p>
          </div>
        </div>
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-brand px-5 text-sm font-bold text-white transition-colors hover:bg-brand-hover"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}

interface DemoTopBadgeProps {
  onStartTour: () => void;
}

/**
 * Insignia elegante "Cuenta Demo · Plan Pro" + botón "Repetir Tour"
 * para la barra superior del modo Demo.
 */
export function DemoTopBadge({ onStartTour }: DemoTopBadgeProps) {
  return (
    <div className="demo-badge-glow inline-flex items-center gap-2 rounded-full border border-amber-300/80 bg-gradient-to-r from-amber-50 to-violet-50 py-1 pr-1.5 pl-3 shadow-xs dark:border-amber-500/30 dark:from-amber-500/10 dark:to-violet-500/10">
      <span className="inline-flex items-center gap-1.5 text-[11px] leading-none font-extrabold tracking-wide text-amber-800 dark:text-amber-300">
        <BeeMark className="h-4 w-4" />
        <span>Cuenta Demo · Plan Pro</span>
      </span>
      <button
        type="button"
        onClick={onStartTour}
        className="inline-flex min-h-[30px] items-center gap-1 rounded-full bg-amber-500 px-3 text-[11px] leading-none font-extrabold text-white transition-[background-color,transform] hover:bg-amber-600 active:scale-[0.97]"
      >
        <PlayCircle className="h-3.5 w-3.5" />
        <span>Repetir Tour</span>
      </button>
    </div>
  );
}

interface DemoWelcomeCardProps {
  open: boolean;
  onStart: () => void;
  onSkip: () => void;
}

/**
 * Tarjeta de bienvenida rápida de la Cuenta Demo, sobre fondo atenuado.
 * Se muestra en cada inicio de sesión Demo y lanza automáticamente el
 * Spotlight Walkthrough (el auto-arranque a 1.5 s lo gestiona el shell).
 */
export function DemoWelcomeCard({ open, onStart, onSkip }: DemoWelcomeCardProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-welcome-title"
      className="fixed inset-0 z-[128] flex items-center justify-center p-4"
    >
      <div className="save-backdrop absolute inset-0 bg-slate-950/60 backdrop-blur-[3px]" />

      <div className="save-modal-in relative w-full max-w-md rounded-2xl border border-amber-200/90 bg-white p-6 text-center shadow-2xl dark:border-amber-500/30 dark:bg-slate-900">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-100 to-violet-100 ring-1 ring-amber-200/70 dark:from-amber-500/15 dark:to-violet-500/15 dark:ring-amber-500/20">
          <BeeMark className="h-14 w-14" animatedWings />
        </div>

        <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-[11px] font-extrabold text-amber-900 dark:bg-amber-500/15 dark:text-amber-300">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-amber-500" />
          Cuenta Demo · Plan Pro
        </div>

        <h2
          id="demo-welcome-title"
          className="mt-3 text-xl font-extrabold tracking-tight text-slate-900 break-words dark:text-slate-100"
        >
          ¡Bienvenido a AbiBee Studios!
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 break-words dark:text-slate-300">
          Estás explorando una Cuenta Demo con acceso Pro completo. Te
          mostramos en 5 pasos rápidos cómo crear, compartir y analizar tus
          simulacros.
        </p>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={onStart}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-bold text-white transition-[background-color,transform] hover:bg-brand-hover active:scale-[0.98]"
          >
            <PlayCircle className="h-4.5 w-4.5" />
            <span>Comenzar Tour</span>
          </button>
          <button
            type="button"
            onClick={onSkip}
            className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Omitir
          </button>
        </div>

        <p className="mt-3 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
          El tour comenzará automáticamente en unos segundos · Podrás repetirlo
          desde el botón &quot;Repetir Tour&quot;
        </p>
      </div>
    </div>
  );
}
