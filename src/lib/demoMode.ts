/** Configuración de la Cuenta Demo comercial de AbiBee. */

export const DEMO_EMAIL = "demo@abibee.pe";

/**
 * Clave de sessionStorage (NO localStorage): la bienvenida + tour automático
 * se muestran en CADA inicio de sesión con la cuenta Demo. sessionStorage
 * vive mientras la pestaña esté abierta y se limpia además en SIGNED_IN,
 * garantizando el arranque inmediato en cada login sin volverse permanente.
 */
export const DEMO_WELCOME_STORAGE_KEY = "abibee_demo_welcome_shown_v1";

export const DEMO_SANDBOX_MESSAGE =
  "Modo Demo: los simulacros de muestra están protegidos para otros invitados, pero puedes crear nuevos o probar todas las funciones libremente.";

interface DemoUserLike {
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
}

/**
 * Detecta el modo Demo: correo demo@abibee.pe o user_metadata.is_demo === true.
 */
export function isDemoUser(user: DemoUserLike | null | undefined): boolean {
  if (!user) return false;
  if (typeof user.email === "string" && user.email.trim().toLowerCase() === DEMO_EMAIL) {
    return true;
  }
  return user.user_metadata?.is_demo === true;
}

/** Marca la bienvenida de esta sesión como mostrada (sessionStorage). */
export function markDemoWelcomeShown(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(DEMO_WELCOME_STORAGE_KEY, "1");
  } catch {
    // Storage bloqueado: la bienvenida podría repetirse al navegar,
    // pero el tour sigue siendo relanzable con el botón "Repetir Tour".
  }
}

/** ¿Ya se mostró la bienvenida en esta sesión/pestaña? */
export function isDemoWelcomeShown(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(DEMO_WELCOME_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Limpia la marca de sesión (sessionStorage). Se invoca al recibir SIGNED_IN
 * para que cada inicio de sesión con la cuenta Demo reabra la bienvenida.
 */
export function resetDemoWelcomeShown(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(DEMO_WELCOME_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export const TOUR_EXPAND_SIDEBAR_EVENT = "abibee:tour-expand-sidebar";

/** Pide al shell expandir el menú lateral (o abrir el drawer móvil) durante el tour. */
export function requestSidebarExpandedForTour(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(TOUR_EXPAND_SIDEBAR_EVENT));
}

/* ============================================================
   Venta directa desde la Demo (conversión a cuenta propia)
   ============================================================ */

/** Mensaje prellenado del CTA de venta directa. */
export const DEMO_SALES_WHATSAPP_MESSAGE =
  "Hola, acabo de probar la Demo de AbiBee Studios y quiero activar mi cuenta.";

function sanitizeWhatsAppNumber(raw: string): string {
  // Limpia espacios, "+", paréntesis, guiones y puntos: solo dígitos.
  return raw.replace(/[\s+()\-.]/g, "");
}

/**
 * Enlace de WhatsApp para activar una cuenta real desde la Demo.
 * Usa NEXT_PUBLIC_WHATSAPP_NUMBER si está definida (solo dígitos con código
 * de país, ej. "51987654321"); si no, devuelve un enlace válido
 * https://wa.me/?text=... que abre WhatsApp con el mensaje prellenado.
 */
export function getSalesWhatsappUrl(): string {
  const raw = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "";
  const digits = sanitizeWhatsAppNumber(raw);
  const text = encodeURIComponent(DEMO_SALES_WHATSAPP_MESSAGE);

  if (/^\d{8,15}$/.test(digits)) {
    return `https://wa.me/${digits}?text=${text}`;
  }
  return `https://wa.me/?text=${text}`;
}
