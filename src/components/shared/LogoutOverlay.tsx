"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { BeeMark } from "@/components/ui/BeeMark";
import { createClient } from "@/lib/supabase/client";
import { DEFAULT_LOGOUT_NAME } from "@/lib/brand";
import { setLogoutOverlayActive } from "@/lib/authTransition";

const STEP_1_MS = 850;
const STEP_2_MS = 1700;
const STEP_3_MS = 2950;

type LogoutPhase = 0 | 1 | 2;

interface LogoutOverlayProps {
  open: boolean;
  onFinished: () => void;
}

function prettifyName(raw: string | null | undefined): string {
  if (!raw) return "";
  const cleaned = raw.split("@")[0].replace(/[._-]+/g, " ").trim();
  if (!cleaned) return "";
  return cleaned
    .split(/\s+/)
    .slice(0, 3)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

/**
 * Secuencia animada de cierre de sesión (abejita AbiBee).
 * Paso 1: guardando · Paso 2: cerrando sesión (signOut) · Paso 3: despedida.
 */
export function LogoutOverlay({ open, onFinished }: LogoutOverlayProps) {
  const [phase, setPhase] = useState<LogoutPhase>(0);
  const [userName, setUserName] = useState<string>("");
  const finishedRef = useRef(onFinished);
  const startedRef = useRef(false);

  useEffect(() => {
    finishedRef.current = onFinished;
  }, [onFinished]);

  useEffect(() => {
    if (!open) {
      startedRef.current = false;
      return;
    }
    if (startedRef.current) return;
    startedRef.current = true;
    setLogoutOverlayActive(true);

    let cancelled = false;
    setPhase(0);
    setUserName("");

    async function resolveName() {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (cancelled || !user) return;
        const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
        const candidates = [
          metadata.full_name,
          metadata.nombre_completo,
          metadata.name,
          metadata.nombre,
          user.email,
        ];
        const resolved = candidates
          .map((value) => (typeof value === "string" ? value : ""))
          .map((value) => prettifyName(value))
          .find((value) => value.length > 0);
        if (!cancelled && resolved) {
          setUserName(resolved);
        }
      } catch {
        // Fallback amigable si no hay metadatos disponibles.
      }
    }

    void resolveName();

    let signOutDone = false;
    const runSignOut = async () => {
      if (signOutDone) return;
      signOutDone = true;
      try {
        const supabase = createClient();
        await supabase.auth.signOut();
      } catch {
        // Aunque falle la red, se redirige al login al finalizar.
      }
    };

    const step2Timer = window.setTimeout(() => {
      if (!cancelled) setPhase(1);
      void runSignOut();
    }, STEP_1_MS);

    const step3Timer = window.setTimeout(() => {
      if (!cancelled) setPhase(2);
    }, STEP_2_MS);

    const finishTimer = window.setTimeout(() => {
      if (!cancelled) finishedRef.current();
    }, STEP_3_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(step2Timer);
      window.clearTimeout(step3Timer);
      window.clearTimeout(finishTimer);
    };
  }, [open]);

  // El overlay nunca persiste: al desmontar o cerrar, el estado global
  // vuelve a `false` y se purga cualquier resto de almacenamiento.
  useEffect(() => {
    if (open) return;
    setLogoutOverlayActive(false);
  }, [open]);

  useEffect(() => {
    return () => {
      setLogoutOverlayActive(false);
    };
  }, []);

  if (!open) return null;

  const friendlyName = userName || DEFAULT_LOGOUT_NAME;
  const message =
    phase === 0
      ? "Guardando información..."
      : phase === 1
        ? "Cerrando sesión..."
        : `Sesión finalizada con éxito, tenga buen día, ${friendlyName}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cerrando sesión"
      className="fixed inset-0 z-[120] flex flex-col items-center justify-center gap-6 bg-app-bg/97 px-6 text-center text-app-text animate-page-enter"
      style={{ backgroundColor: "var(--app-bg)" }}
    >
      <div className="relative flex h-28 w-28 items-center justify-center">
        {/* Doble aro girando en sentidos opuestos (animación GPU explícita) */}
        <span
          aria-hidden="true"
          className="abibee-orbit-ring absolute inset-0 rounded-full border-[3px] border-transparent"
          style={{
            borderTopColor: "#F59E0B",
            borderRightColor: "rgba(217, 119, 6, 0.55)",
            borderBottomColor: "rgba(245, 158, 11, 0.22)",
          }}
        />
        <span
          aria-hidden="true"
          className="abibee-orbit-ring abibee-orbit-ring-reverse absolute inset-2 rounded-full border-2 border-transparent"
          style={{
            borderTopColor: "#D97706",
            borderBottomColor: "rgba(245, 158, 11, 0.35)",
          }}
        />
        <span
          aria-hidden="true"
          className="absolute inset-3 rounded-full bg-gradient-to-br from-amber-50 to-violet-50 dark:from-amber-500/10 dark:to-violet-500/10"
        />

        {phase < 2 ? (
          <div className="abibee-bee-float relative">
            <BeeMark className="h-16 w-16" animatedWings />
          </div>
        ) : (
          <div className="animate-check-pop relative flex h-16 w-16 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg">
            <Check className="h-9 w-9" strokeWidth={3} />
          </div>
        )}
      </div>

      <div className="relative h-8 w-full max-w-sm overflow-hidden">
        <p
          className={`absolute inset-0 flex items-center justify-center text-base font-bold transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            phase === 2
              ? "translate-y-0 opacity-100"
              : "translate-y-0 opacity-100"
          }`}
        >
          {message}
        </p>
      </div>

      <div className="flex items-center gap-2" aria-hidden="true">
        {[0, 1, 2].map((step) => (
          <span
            key={step}
            className={`h-2 rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              phase >= step
                ? "w-6 bg-brand"
                : "w-2 bg-slate-300 dark:bg-slate-700"
            }`}
          />
        ))}
      </div>

      <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
        AbiBee Studios
      </p>
    </div>
  );
}
