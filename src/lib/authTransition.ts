/**
 * Estado EFÍMERO EN MEMORIA de la transición de sesión (cierre de sesión).
 *
 * - Nunca se persiste en sessionStorage/localStorage: al recargar o
 *   reingresar, el estado arranca limpio en `false`.
 * - `resetLogoutTransitionState()` debe llamarse al montar /admin/login y
 *   al recibir SIGNED_IN en supabase.auth.onAuthStateChange para garantizar
 *   que el LogoutOverlay nunca quede "residual".
 */

const LOGOUT_STORAGE_PREFIXES = [
  "aula20_logout",
  "abibee_logout",
  "admin_logout",
] as const;

let logoutOverlayActive = false;

const listeners = new Set<(active: boolean) => void>();

function notify() {
  for (const listener of listeners) {
    try {
      listener(logoutOverlayActive);
    } catch {
      // Un listener roto nunca debe romper la transición de sesión.
    }
  }
}

export function isLogoutOverlayActive(): boolean {
  return logoutOverlayActive;
}

export function setLogoutOverlayActive(active: boolean): void {
  if (logoutOverlayActive === active) return;
  logoutOverlayActive = active;
  if (!active) {
    purgeResidualLogoutStorage();
  }
  notify();
}

export function subscribeLogoutTransition(
  listener: (active: boolean) => void
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Resetea el estado efímero a `false` y limpia cualquier resto
 * de almacenamiento relacionado con el cierre de sesión.
 */
export function resetLogoutTransitionState(): void {
  logoutOverlayActive = false;
  purgeResidualLogoutStorage();
  notify();
}

function purgeResidualLogoutStorage(): void {
  if (typeof window === "undefined") return;
  try {
    for (const prefix of LOGOUT_STORAGE_PREFIXES) {
      window.sessionStorage.removeItem(prefix);
      window.localStorage.removeItem(prefix);
    }
  } catch {
    // Modo privado / storage bloqueado: el estado en memoria ya es efímero.
  }
}
