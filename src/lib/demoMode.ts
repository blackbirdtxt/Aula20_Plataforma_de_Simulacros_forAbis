/** Configuración de la Cuenta Demo comercial de AbiBee. */

export const DEMO_EMAIL = "demo@abibee.pe";

export const DEMO_TOUR_STORAGE_KEY = "abibee_demo_tour_seen_v1";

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

/** Marca el tour guiado como visto (se puede reiniciar con el botón "Tour Guiado"). */
export function markDemoTourSeen(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DEMO_TOUR_STORAGE_KEY, "1");
  } catch {
    // Storage bloqueado: el tour simplemente se iniciará manualmente.
  }
}

/** ¿Ya se mostró el tour automático en este navegador? */
export function isDemoTourSeen(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(DEMO_TOUR_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

/** Reinicia el tour para poder repetirlo con el botón "Tour Guiado". */
export function resetDemoTour(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DEMO_TOUR_STORAGE_KEY);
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
