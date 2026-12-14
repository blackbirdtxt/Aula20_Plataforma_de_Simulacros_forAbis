"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, PlayCircle, Sparkles, X } from "lucide-react";
import { BeeMark } from "@/components/ui/BeeMark";
import { createClient } from "@/lib/supabase/client";
import { getSalesWhatsappUrl } from "@/lib/demoMode";

export interface DemoTourStep {
  id: string;
  /** Selector CSS del elemento a destacar. Si no existe, la tarjeta se centra. */
  selector?: string;
  /** Ruta a la que navegar si el elemento no está montado en la página actual. */
  href?: string;
  badge: string;
  title: string;
  description: string;
  /** Al pulsar "Siguiente", navegar al simulacro demo con resultados. */
  navigateToResultsOnNext?: boolean;
}

export const DEMO_TOUR_STEPS: DemoTourStep[] = [
  {
    id: "folder-bar",
    selector: '[data-tour="folder-bar"]',
    href: "/admin",
    badge: "Organización Inteligente",
    title: "Todo tu ciclo ordenado por aulas y cursos",
    description:
      "Clasifica tus simulacros por carpeta, salón o turno y filtra al instante. Nunca más perderás un examen entre montañas de PDF.",
  },
  {
    id: "new-simulacro-btn",
    selector: '[data-tour="new-simulacro-btn"]',
    href: "/admin",
    badge: "Importador PDF con IA",
    title: "Olvídate de digitar 100 preguntas a mano",
    description:
      "Sube el PDF de tu examen y AbiBee extrae enunciados, claves y recorta los gráficos automáticamente. Crear un simulacro toma menos de un minuto.",
  },
  {
    id: "copy-link-btn",
    selector: '[data-tour="copy-link-btn"]',
    href: "/admin",
    badge: "1 Clic · Cero Instalaciones",
    title: "Comparte por WhatsApp y evalúa al instante",
    description:
      "Genera el enlace directo y envíalo a tu aula: tus alumnos entran desde cualquier celular o PC, con temporizador real y protección anti-trampa activa.",
  },
  {
    id: "results-btn",
    selector: '[data-tour="results-btn"]',
    href: "/admin",
    badge: "Cero Corrección Manual",
    title: "Notas, puestos y errores detectados en vivo",
    description:
      "Cada respuesta se califica sola: puntajes, ranking y actas listas al terminar. Ahorra horas de corrección de cartillas cada semana.",
    navigateToResultsOnNext: true,
  },
  {
    id: "resultados-resumen",
    selector: '[data-tour="resultados-resumen"]',
    badge: "Reportes Profesionales",
    title: "Identifica al instante qué curso reforzar",
    description:
      "En vivo: los alumnos evaluados, el ranking completo y las preguntas con mayor índice de error. Reportes listos para padres y dirección.",
  },
  {
    id: "sidebar-branding",
    selector: '[data-tour="sidebar-branding"]',
    badge: "Listo para tu Institución",
    title: "Personalízalo con tu logo y empieza hoy",
    description:
      "Colores, nombre y avatares con tu identidad propia. Las academias ahorran más de 8 horas semanales de corrección desde su primer mes.",
  },
];

const SIMULACRO_DEMO_RESULTS_SLUG = "demo-simulacro-integral-1";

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

type Placement = "top" | "bottom" | "left" | "right" | "center";

interface ArrowSpec {
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
}

interface TourLayout {
  top: number;
  left: number;
  width: number;
  placement: Placement;
  arrow: ArrowSpec | null;
}

const CARD_WIDTH_PX = 360;
const CARD_GAP_PX = 16;
const VIEWPORT_MARGIN_PX = 12;
const HIGHLIGHT_PADDING_PX = 8;
const MEASURE_INTERVAL_MS = 150;
/** Umbral de scroll inteligente: debajo de este ancho se reserva margen. */
const SMART_SCROLL_MAX_WIDTH_PX = 768;
/** Separación mínima entre la tarjeta y el recorte dorado en móvil. */
const CARD_CLEARANCE_GAP_PX = 16;
/** Selector de respaldo: botón de menú móvil (siempre visible y centrable). */
const MOBILE_MENU_BTN_SELECTOR = '[data-tour="mobile-menu-btn"]';

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Contenedor ancestro con scroll real (el bloqueo del body desactiva el
 * scroll de la ventana, así que el desplazamiento se aplica al contenedor).
 */
function getScrollParent(element: Element | null): HTMLElement | null {
  try {
    let node: HTMLElement | null = element?.parentElement ?? null;
    while (node && node !== document.body) {
      const style = window.getComputedStyle(node);
      const overflowY = style.overflowY;
      if (
        (overflowY === "auto" ||
          overflowY === "scroll" ||
          overflowY === "overlay") &&
        node.scrollHeight > node.clientHeight + 1
      ) {
        return node;
      }
      node = node.parentElement;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * ¿El elemento es medible y está dentro del viewport (con área visible)?
 * Evita que el foco dorado apunte a elementos colapsados o fuera de pantalla.
 */
function isElementVisibleInViewport(element: Element): boolean {
  try {
    const box = element.getBoundingClientRect();
    if (box.width <= 0 || box.height <= 0) return false;
    if (box.right < 0 || box.bottom < 0) return false;
    if (
      box.left > window.innerWidth ||
      box.top > window.innerHeight
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Busca un simulacro del tutor con intentos registrados para el paso de
 * Resultados (preferencia: el simulacro demo con datos sembrados).
 */
async function findResultsSimulacroId(): Promise<string | null> {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const demo = await supabase
      .from("simulacros")
      .select("id")
      .eq("tutor_id", user.id)
      .eq("slug", SIMULACRO_DEMO_RESULTS_SLUG)
      .maybeSingle();
    if (demo.data?.id) return demo.data.id as string;

    const any = await supabase
      .from("simulacros")
      .select("id, entregas_alumnos(count)")
      .eq("tutor_id", user.id);
    const rows = (any.data ?? []) as Array<{
      id: string;
      entregas_alumnos?: Array<{ count: number }>;
    }>;
    const withResults = rows.find(
      (row) => (row.entregas_alumnos?.[0]?.count ?? 0) > 0
    );
    return withResults?.id ?? null;
  } catch {
    return null;
  }
}

function requestSidebarExpand() {
  try {
    window.dispatchEvent(new CustomEvent("abibee:tour-expand-sidebar"));
  } catch {
    // Entornos sin CustomEvent: la tarjeta se centra como fallback.
  }
}

/**
 * Spotlight Walkthrough interactivo de la cuenta Demo.
 * - Oscurecimiento TOTAL del resto de la pantalla: overlay SVG de pantalla
 *   completa con máscara dinámica (recorte redondeado sobre el elemento
 *   data-tour activo), montado por portal en document.body con z-[9998]
 *   para que ningún `contain`/`overflow`/`z-index` del dashboard interfiera.
 * - Marco dorado de alto contraste que se desliza (380ms cubic-bezier) y
 *   sigue al objetivo con ResizeObserver + scroll/resize + re-medición.
 * - La tarjeta nunca tapa el elemento señalado ni sale del viewport
 *   (móvil 360px y escritorio 1440px) e incluye una flecha hacia el foco.
 */
export function DemoSpotlightTour({ open, onFinish }: DemoSpotlightTourProps) {
  const router = useRouter();
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<SpotlightRect | null>(null);
  const [isNavigating, setIsNavigating] = useState(false);
  const [viewport, setViewport] = useState(() => {
    if (typeof window === "undefined") return { w: 1440, h: 900 };
    return { w: window.innerWidth, h: window.innerHeight };
  });
  const [cardH, setCardH] = useState(0);

  const rawMaskId = useId();
  const maskId = `abibee-tour-mask-${rawMaskId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const pendingPollRef = useRef<number | null>(null);
  const resizeObserverRef = useRef<{
    observer: ResizeObserver;
    target: Element;
  } | null>(null);
  const lastScrolledElRef = useRef<Element | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const stepIndexRef = useRef(0);

  const step = DEMO_TOUR_STEPS[stepIndex] ?? DEMO_TOUR_STEPS[0];
  const isLastStep = stepIndex === DEMO_TOUR_STEPS.length - 1;
  const progressPct = ((stepIndex + 1) / DEMO_TOUR_STEPS.length) * 100;

  useEffect(() => {
    stepIndexRef.current = stepIndex;
  }, [stepIndex]);

  const findTargetElement = useCallback((selector?: string): Element | null => {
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
      return element;
    } catch {
      return null;
    }
  }, []);

  const measureRect = useCallback((element: Element): SpotlightRect | null => {
    try {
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

  const setRectIfChanged = useCallback((next: SpotlightRect | null) => {
    setRect((prev) => {
      if (
        prev &&
        next &&
        prev.top === next.top &&
        prev.left === next.left &&
        prev.width === next.width &&
        prev.height === next.height
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  /**
   * Resolución segura del objetivo por paso. En móvil (<768px), si el
   * enlace del sidebar (Paso 6) está oculto dentro del menú colapsado
   * (ancho 0 o fuera de pantalla), abre el drawer automáticamente y, en
   * tanto aparece, apunta al botón de menú móvil: el foco nunca apunta a
   * una esquina vacía.
   */
  const resolveTargetElement = useCallback(
    (tourStep: DemoTourStep): Element | null => {
      const isMobile = window.innerWidth < SMART_SCROLL_MAX_WIDTH_PX;
      const needsDrawerFallback =
        isMobile && tourStep.id === "sidebar-branding";
      const element = findTargetElement(tourStep.selector);
      if (element) {
        if (needsDrawerFallback && !isElementVisibleInViewport(element)) {
          requestSidebarExpand();
          return findTargetElement(MOBILE_MENU_BTN_SELECTOR);
        }
        return element;
      }
      if (needsDrawerFallback) {
        requestSidebarExpand();
        return findTargetElement(MOBILE_MENU_BTN_SELECTOR);
      }
      return null;
    },
    [findTargetElement]
  );

  const disconnectObserver = useCallback(() => {
    resizeObserverRef.current?.observer.disconnect();
    resizeObserverRef.current = null;
  }, []);

  const observeElement = useCallback(
    (element: Element) => {
      if (resizeObserverRef.current?.target === element) return;
      disconnectObserver();
      if (typeof ResizeObserver === "undefined") return;
      const observer = new ResizeObserver(() => {
        setRectIfChanged(measureRect(element));
      });
      observer.observe(element);
      resizeObserverRef.current = { observer, target: element };
    },
    [disconnectObserver, measureRect, setRectIfChanged]
  );

  const scrollTargetIntoView = useCallback((element: Element) => {
    try {
      element.scrollIntoView({
        behavior: "smooth",
        block: "center",
        inline: "nearest",
      });
    } catch {
      // Navegadores antiguos: la re-medición mantiene el foco correcto.
    }
  }, []);

  // Resolución del objetivo por paso: scrollIntoView suave + observadores.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const initialTimer = window.setTimeout(() => {
      if (cancelled) return;
      const element = resolveTargetElement(step);
      if (element) {
        observeElement(element);
        if (lastScrolledElRef.current !== element) {
          lastScrolledElRef.current = element;
          scrollTargetIntoView(element);
        }
        setRectIfChanged(measureRect(element));
        setIsNavigating(false);
        return;
      }

      if (step.href && window.location.pathname !== step.href) {
        setIsNavigating(true);
        setRect(null);
        router.push(step.href);
        return;
      }

      // Elemento colapsado u oculto (ej. menú lateral en móvil):
      // expandir el menú y dejar que el intervalo encuentre el objetivo.
      requestSidebarExpand();
      setIsNavigating(false);
      setRect(null);
    }, 0);

    // Re-medición continua: sigue el scroll suave y los cambios de layout.
    const interval = window.setInterval(() => {
      if (cancelled) return;
      const element = resolveTargetElement(step);
      if (element) {
        observeElement(element);
        if (lastScrolledElRef.current !== element) {
          lastScrolledElRef.current = element;
          scrollTargetIntoView(element);
        }
        setRectIfChanged(measureRect(element));
        setIsNavigating(false);
      } else if (step.href && window.location.pathname !== step.href) {
        setIsNavigating(true);
      }
    }, MEASURE_INTERVAL_MS);
    pendingPollRef.current = interval;

    return () => {
      cancelled = true;
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
      if (pendingPollRef.current !== null) {
        window.clearInterval(pendingPollRef.current);
        pendingPollRef.current = null;
      }
      disconnectObserver();
      lastScrolledElRef.current = null;
    };
  }, [
    open,
    step,
    findTargetElement,
    resolveTargetElement,
    measureRect,
    observeElement,
    disconnectObserver,
    scrollTargetIntoView,
    setRectIfChanged,
    router,
  ]);

  // Viewport + foco al hacer scroll/resize (listeners pasivos, cero jank).
  useEffect(() => {
    if (!open) return;
    const handler = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      const element = findTargetElement(step.selector);
      setRectIfChanged(element ? measureRect(element) : null);
    };
    window.addEventListener("resize", handler, { passive: true });
    window.addEventListener("scroll", handler, {
      passive: true,
      capture: true,
    });
    return () => {
      window.removeEventListener("resize", handler);
      window.removeEventListener("scroll", handler, true);
    };
  }, [open, step.selector, findTargetElement, measureRect, setRectIfChanged]);

  // Bloquear el scroll de fondo mientras el tour está abierto.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  // Altura real de la tarjeta para el posicionamiento sin colisiones.
  useEffect(() => {
    const element = cardRef.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      setCardH(element.offsetHeight);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [open]);

  // Desplazamiento inteligente en móvil (<768px): antes de fijar la tarjeta
  // se verifica si hay espacio libre suficiente arriba (rect.top - 16) o
  // abajo (viewport - rect.bottom - 16) para colocarla SIN tocar jamás el
  // recorte dorado (rect ya incluye padding de 8px). Si ambos lados quedan
  // estrechos, se desplaza la página (window.scrollBy suave, o el contenedor
  // con scroll real) para ubicar el objetivo en el tercio superior (si hay
  // contenido debajo) o en el tercio inferior, liberando espacio limpio.
  useEffect(() => {
    if (!open || !rect || viewport.w >= SMART_SCROLL_MAX_WIDTH_PX) return;
    const vh = viewport.h || window.innerHeight;
    const cardHeight = cardH || 260;
    const spaceAbove = rect.top - CARD_CLEARANCE_GAP_PX;
    const spaceBelow = vh - (rect.top + rect.height) - CARD_CLEARANCE_GAP_PX;
    if (spaceAbove >= cardHeight || spaceBelow >= cardHeight) return;

    const element = findTargetElement(step.selector);
    if (!element) return;

    const scroller = getScrollParent(element);
    const viewportTop = scroller ? scroller.getBoundingClientRect().top : 0;
    const viewportBottom = scroller
      ? scroller.getBoundingClientRect().bottom
      : vh;
    const contentBelow = scroller
      ? scroller.scrollTop + scroller.clientHeight <
        scroller.scrollHeight - 4
      : window.scrollY + vh <
        document.documentElement.scrollHeight - 4;
    const contentAbove = scroller
      ? scroller.scrollTop > 4
      : window.scrollY > 4;

    const applyScroll = (delta: number) => {
      if (Math.abs(delta) < 8) return;
      if (scroller) {
        scroller.scrollBy({ top: delta, behavior: "smooth" });
        return;
      }
      // El bloqueo del body impide el scroll de la ventana: se libera
      // momentáneamente y se restaura al terminar el desplazamiento suave.
      const previous = document.body.style.overflow;
      document.body.style.overflow = "";
      window.scrollBy({ top: delta, behavior: "smooth" });
      window.setTimeout(() => {
        document.body.style.overflow = previous;
      }, 650);
    };

    if (contentBelow) {
      // Objetivo en el tercio superior → espacio limpio debajo para la tarjeta.
      applyScroll(Math.round(rect.top - (viewportTop + vh / 6)));
    } else if (contentAbove) {
      // Objetivo en el tercio inferior → espacio limpio encima de la tarjeta.
      applyScroll(
        Math.round(rect.top + rect.height - (viewportBottom - vh / 6))
      );
    }
  }, [open, rect, cardH, viewport, step.selector, findTargetElement]);

  const finish = useCallback(() => {
    onFinish();
  }, [onFinish]);

  const goNext = useCallback(() => {
    if (stepIndex >= DEMO_TOUR_STEPS.length - 1) {
      finish();
      return;
    }
    const current = DEMO_TOUR_STEPS[stepIndex];
    const nextIndex = stepIndex + 1;
    setStepIndex(nextIndex);

    // Paso 4 → 5: navegar al simulacro con resultados manteniendo el tour.
    if (current?.navigateToResultsOnNext) {
      void findResultsSimulacroId().then((id) => {
        if (id && stepIndexRef.current === nextIndex) {
          router.push(`/admin/resultados/${id}`);
        }
      });
    }
  }, [stepIndex, finish, router]);

  const goPrev = useCallback(() => {
    setStepIndex((prev) => Math.max(prev - 1, 0));
  }, []);

  const jumpToStep = useCallback((index: number) => {
    setStepIndex(index);
  }, []);

  // Navegación por teclado: ← / → para moverse, Esc para cerrar.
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

  // Posicionamiento inteligente: nunca tapa el objetivo ni sale del viewport.
  const layout = useMemo<TourLayout>(() => {
    const vw = viewport.w || 1440;
    const vh = viewport.h || 900;
    const m = VIEWPORT_MARGIN_PX;
    const isMobile = vw < 640;
    const cardWidth = Math.min(
      vw - m * 2,
      isMobile ? 340 : CARD_WIDTH_PX
    );
    // Tarjeta compacta en móvil: menos altura reservada antes de medir.
    const estimatedCardH = Math.max(cardH || 0, isMobile ? 210 : 250);

    if (!rect) {
      return {
        top: Math.max(m, (vh - estimatedCardH) / 2),
        left: Math.max(m, (vw - cardWidth) / 2),
        width: cardWidth,
        placement: "center",
        arrow: null,
      };
    }

    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    const candidates: Array<{
      placement: Placement;
      top: number;
      left: number;
      fits: boolean;
    }> = [
      {
        placement: "bottom",
        top: rect.top + rect.height + CARD_GAP_PX,
        left: clamp(cx - cardWidth / 2, m, Math.max(m, vw - m - cardWidth)),
        fits: rect.top + rect.height + CARD_GAP_PX + estimatedCardH <= vh - m,
      },
      {
        placement: "top",
        top: rect.top - CARD_GAP_PX - estimatedCardH,
        left: clamp(cx - cardWidth / 2, m, Math.max(m, vw - m - cardWidth)),
        fits: rect.top - CARD_GAP_PX - estimatedCardH >= m,
      },
      {
        placement: "right",
        left: rect.left + rect.width + CARD_GAP_PX,
        top: clamp(cy - estimatedCardH / 2, m, Math.max(m, vh - m - estimatedCardH)),
        fits: rect.left + rect.width + CARD_GAP_PX + cardWidth <= vw - m,
      },
      {
        placement: "left",
        left: rect.left - CARD_GAP_PX - cardWidth,
        top: clamp(cy - estimatedCardH / 2, m, Math.max(m, vh - m - estimatedCardH)),
        fits: rect.left - CARD_GAP_PX - cardWidth >= m,
      },
    ];

    const chosen = candidates.find((candidate) => candidate.fits) ?? candidates[0];
    const top = clamp(chosen.top, m, Math.max(m, vh - m - estimatedCardH));
    const left = clamp(chosen.left, m, Math.max(m, vw - m - cardWidth));

    // Flecha en el borde de la tarjeta que mira hacia el foco.
    let arrow: ArrowSpec | null = null;
    if (chosen.placement === "bottom") {
      arrow = { top: -7, left: clamp(cx - left - 7, 18, cardWidth - 32) };
    } else if (chosen.placement === "top") {
      arrow = { bottom: -7, left: clamp(cx - left - 7, 18, cardWidth - 32) };
    } else if (chosen.placement === "right") {
      arrow = {
        left: -7,
        top: clamp(cy - top - 7, 18, Math.max(18, estimatedCardH - 32)),
      };
    } else if (chosen.placement === "left") {
      arrow = {
        right: -7,
        top: clamp(cy - top - 7, 18, Math.max(18, estimatedCardH - 32)),
      };
    }

    return { top, left, width: cardWidth, placement: chosen.placement, arrow };
  }, [rect, cardH, viewport]);

  // El portal se monta solo en cliente (document.body no existe en SSR).
  if (!open || typeof document === "undefined") return null;

  const arrowBorderClass =
    layout.placement === "bottom"
      ? "border-t border-l"
      : layout.placement === "top"
        ? "border-b border-r"
        : layout.placement === "right"
          ? "border-l border-b"
          : layout.placement === "left"
            ? "border-r border-t"
            : "";

  const frameTransition =
    "top 380ms cubic-bezier(0.22, 1, 0.36, 1), left 380ms cubic-bezier(0.22, 1, 0.36, 1), width 380ms cubic-bezier(0.22, 1, 0.36, 1), height 380ms cubic-bezier(0.22, 1, 0.36, 1)";

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tour guiado de AbiBee Studios"
      className="fixed inset-0 z-[9998]"
    >
      {/* Oscurecimiento real del 100% del resto de la pantalla:
          overlay SVG de pantalla completa con máscara dinámica. Solo el
          recorte del elemento data-tour activo queda iluminado. */}
      {rect ? (
        <svg
          aria-hidden="true"
          onClick={finish}
          className="pointer-events-auto fixed inset-0 h-screen w-screen"
          width="100%"
          height="100%"
        >
          <defs>
            <mask
              id={maskId}
              maskUnits="userSpaceOnUse"
              x="0"
              y="0"
              width="100%"
              height="100%"
            >
              <rect width="100%" height="100%" fill="white" />
              <rect
                x={rect.left}
                y={rect.top}
                width={rect.width}
                height={rect.height}
                rx="16"
                fill="black"
                style={{ transition: frameTransition }}
              />
            </mask>
          </defs>
          <rect
            width="100%"
            height="100%"
            fill="rgba(2, 6, 23, 0.84)"
            mask={`url(#${maskId})`}
          />
        </svg>
      ) : (
        <div
          aria-hidden="true"
          onClick={finish}
          className="pointer-events-auto fixed inset-0"
          style={{ backgroundColor: "rgba(2, 6, 23, 0.84)" }}
        />
      )}

      {/* Marco dorado de alto contraste que se desliza suavemente (380ms) */}
      {rect ? (
        <div
          aria-hidden="true"
          className="demo-tour-frame pointer-events-none absolute rounded-2xl border-2 border-amber-400"
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
            transition: frameTransition,
          }}
        />
      ) : null}

      {/* Tarjeta flotante responsiva con flecha hacia el objetivo */}
      <div
        ref={cardRef}
        role="document"
        className="demo-tour-card absolute rounded-2xl border border-amber-200/80 bg-white p-3.5 shadow-2xl sm:p-5 dark:border-amber-500/30 dark:bg-slate-900"
        style={{
          top: layout.top,
          left: layout.left,
          width: layout.width,
          maxWidth: "calc(100vw - 24px)",
        }}
      >
        {layout.arrow ? (
          <span
            aria-hidden="true"
            className={`absolute h-3.5 w-3.5 rotate-45 border-amber-200/80 bg-white transition-all duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] dark:border-amber-500/30 dark:bg-slate-900 ${arrowBorderClass}`}
            style={{
              top: layout.arrow.top,
              bottom: layout.arrow.bottom,
              left: layout.arrow.left,
              right: layout.arrow.right,
            }}
          />
        ) : null}

        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-100 to-violet-100 ring-1 ring-amber-200/70 sm:h-10 sm:w-10 dark:from-amber-500/15 dark:to-violet-500/15 dark:ring-amber-500/20">
              <BeeMark className="h-6 w-6 sm:h-7 sm:w-7" animatedWings />
            </div>
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-amber-900 dark:bg-amber-500/15 dark:text-amber-300">
                {step.badge}
              </span>
              <h2 className="mt-1 text-sm font-extrabold leading-snug text-slate-900 break-words dark:text-slate-100">
                {step.title}
                {isNavigating ? (
                  <span className="font-semibold text-amber-600 dark:text-amber-400">
                    {" "}
                    · abriendo sección…
                  </span>
                ) : null}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={finish}
            aria-label="Cerrar tour"
            className="btn-tactile inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-[13px] leading-relaxed text-slate-600 break-words sm:mt-3 sm:text-sm dark:text-slate-300">
          {step.description}
        </p>

        {/* Progreso: pasos clicables + barra ámbar */}
        <div className="mt-3 sm:mt-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              Paso {stepIndex + 1} de {DEMO_TOUR_STEPS.length}
            </span>
            <div
              className="flex items-center gap-1.5"
              aria-label="Saltar a un paso"
            >
              {DEMO_TOUR_STEPS.map((tourStep, index) => (
                <button
                  key={tourStep.id}
                  type="button"
                  onClick={() => jumpToStep(index)}
                  aria-label={`Ir al paso ${index + 1}: ${tourStep.title}`}
                  aria-current={index === stepIndex ? "step" : undefined}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    index === stepIndex
                      ? "w-6 bg-amber-500"
                      : index < stepIndex
                        ? "w-2 bg-amber-300 dark:bg-amber-700"
                        : "w-2 bg-slate-200 dark:bg-slate-700"
                  }`}
                />
              ))}
            </div>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 sm:mt-2 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 to-amber-500 transition-[width] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* CTA de venta directa (Paso 6): pasar de la Demo a cuenta propia */}
        {isLastStep ? (
          <a
            href={getSalesWhatsappUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-tactile mt-3 flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-emerald-500 px-3 text-[13px] font-extrabold text-white shadow-lg shadow-emerald-600/30 hover:from-amber-400 hover:to-emerald-400 sm:mt-4 sm:min-h-[46px] sm:px-4 sm:text-sm"
          >
            <Sparkles className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
            <span>Activar mi cuenta</span>
          </a>
        ) : null}

        <div className="mt-3 flex items-center justify-between gap-2 sm:mt-4">
          <button
            type="button"
            onClick={goPrev}
            disabled={stepIndex === 0}
            className="btn-tactile inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 sm:min-h-[42px] sm:gap-1.5 sm:px-3.5 sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <ChevronLeft className="h-4 w-4 shrink-0" />
            <span>Anterior</span>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={finish}
              className="btn-tactile inline-flex min-h-[38px] items-center rounded-xl px-2.5 text-[13px] font-semibold text-slate-500 hover:text-slate-800 sm:min-h-[42px] sm:px-3 sm:text-sm dark:text-slate-400 dark:hover:text-slate-200"
            >
              Omitir
            </button>
            <button
              type="button"
              onClick={goNext}
              className="btn-tactile inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-brand px-3 text-[13px] font-bold text-white hover:bg-brand-hover sm:min-h-[42px] sm:gap-1.5 sm:px-4 sm:text-sm"
            >
              <span>
                {isLastStep ? "Explorar Demo Libremente" : "Siguiente"}
              </span>
              {isLastStep ? (
                <PlayCircle className="h-4 w-4 shrink-0" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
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
      className="animate-backdrop-fade fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-sandbox-title"
    >
      <div className="animate-modal-pop w-full max-w-md rounded-2xl border border-amber-200 bg-white p-5 shadow-2xl dark:border-amber-500/30 dark:bg-slate-900">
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
            className="btn-tactile inline-flex min-h-[44px] items-center justify-center rounded-xl bg-brand px-5 text-sm font-bold text-white hover:bg-brand-hover"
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
    <div className="demo-badge-glow flex w-full max-w-full items-center justify-center gap-1.5 rounded-full border border-amber-300/80 bg-gradient-to-r from-amber-50 to-violet-50 py-1 pr-1.5 pl-2.5 shadow-xs sm:gap-2 sm:pr-1.5 sm:pl-3 dark:border-amber-500/30 dark:from-amber-500/10 dark:to-violet-500/10">
      <span className="inline-flex min-w-0 shrink items-center gap-1 text-[11px] leading-none font-extrabold tracking-wide text-amber-800 sm:gap-1.5 dark:text-amber-300">
        <BeeMark className="h-4 w-4 shrink-0" />
        <span className="truncate">Cuenta Demo · Plan Pro</span>
      </span>
      <button
        type="button"
        onClick={onStartTour}
        className="btn-tactile inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-full bg-amber-500 px-2.5 text-[11px] leading-none font-extrabold whitespace-nowrap text-white hover:bg-amber-600 sm:px-3"
      >
        <PlayCircle className="h-3.5 w-3.5 shrink-0" />
        <span>Repetir Tour</span>
      </button>
      <a
        href={getSalesWhatsappUrl()}
        target="_blank"
        rel="noopener noreferrer"
        className="btn-tactile inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-full bg-gradient-to-r from-emerald-500 to-emerald-600 px-2.5 text-[11px] leading-none font-extrabold whitespace-nowrap text-white shadow-xs shadow-emerald-600/40 hover:from-emerald-400 hover:to-emerald-500 sm:px-3"
      >
        <Sparkles className="h-3.5 w-3.5 shrink-0" />
        <span>Activar mi cuenta</span>
      </a>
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
      <div className="animate-backdrop-fade absolute inset-0 bg-slate-950/60 backdrop-blur-[3px]" />

      <div className="animate-modal-pop relative w-full max-w-md rounded-2xl border border-amber-200/90 bg-white p-6 text-center shadow-2xl dark:border-amber-500/30 dark:bg-slate-900">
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
          mostramos en 6 pasos rápidos cómo crear, compartir y analizar tus
          simulacros.
        </p>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={onStart}
            className="btn-tactile inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-bold text-white hover:bg-brand-hover"
          >
            <PlayCircle className="h-4.5 w-4.5" />
            <span>Comenzar Tour</span>
          </button>
          <button
            type="button"
            onClick={onSkip}
            className="btn-tactile inline-flex min-h-[48px] items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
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
