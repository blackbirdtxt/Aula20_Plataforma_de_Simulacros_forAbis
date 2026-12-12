"use client";

import { FormEvent, Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Mail,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { BeeMark } from "@/components/ui/BeeMark";
import { LoginOverlay } from "@/components/ui/LoginOverlay";
import { resetLogoutTransitionState } from "@/lib/authTransition";
import { resetDemoWelcomeShown } from "@/lib/demoMode";
import {
  BRAND_EMAIL_PLACEHOLDER,
  BRAND_STUDIOS,
  BRAND_TAGLINE_STUDIOS,
} from "@/lib/brand";

function getSafeRedirectPath(rawPath: string | null): string {
  if (!rawPath) return "/admin";
  if (rawPath.startsWith("/admin") && !rawPath.startsWith("//")) {
    return rawPath;
  }
  return "/admin";
}

function translateAuthError(message: string): string {
  const normalized = message.toLowerCase();
  if (normalized.includes("invalid login credentials")) {
    return "Correo o contraseña incorrectos. Verifica tus credenciales e intenta nuevamente.";
  }
  if (normalized.includes("email not confirmed")) {
    return "Tu correo aún no está confirmado en Supabase Auth.";
  }
  if (normalized.includes("too many requests")) {
    return "Demasiados intentos seguidos. Espera unos segundos antes de volver a intentar.";
  }
  return message;
}

type LoginStage = "idle" | "verifying" | "entering";

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [stage, setStage] = useState<LoginStage>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Estado efímero: al montar el login se limpia cualquier resto del
  // LogoutOverlay (nunca debe reaparecer al reingresar).
  useEffect(() => {
    resetLogoutTransitionState();
  }, []);

  const isTransitioning = stage !== "idle";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isTransitioning) return;
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage("Ingresa tu correo electrónico y contraseña.");
      return;
    }

    // Fase 1: "Verificando credenciales..." mientras Supabase responde.
    setStage("verifying");
    setIsLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (error) {
        setStage("idle");
        setIsLoading(false);
        setErrorMessage(translateAuthError(error.message));
        return;
      }

      // Fase 2: "Cargando tu espacio en AbiBee Studios..." antes de entrar.
      setStage("entering");
      const redirectTo = getSafeRedirectPath(searchParams.get("redirectTo"));
      window.setTimeout(() => {
        resetLogoutTransitionState();
        // Nueva sesión: la bienvenida + tour Demo se relanzarán en el panel.
        resetDemoWelcomeShown();
        router.replace(redirectTo);
        router.refresh();
      }, 1150);
    } catch (err) {
      setStage("idle");
      setIsLoading(false);
      const message =
        err instanceof Error
          ? err.message
          : "No se pudo conectar con el servicio de autenticación.";
      setErrorMessage(message);
    }
  }

  return (
    <>
      <LoginOverlay open={isTransitioning} />

      <div
        className={`gpu-smooth animate-card-reveal w-full max-w-md rounded-2xl border border-slate-200 bg-app-surface p-6 shadow-sm transition-opacity duration-300 sm:p-8 ${
          isTransitioning ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
        aria-hidden={isTransitioning}
      >
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-100 to-violet-100 ring-1 ring-amber-200/70 dark:from-amber-500/15 dark:to-violet-500/15 dark:ring-amber-500/20">
            <BeeMark className="h-14 w-14" animatedWings />
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-soft-text">
            <BeeMark className="h-4 w-4" />
            <span>{BRAND_STUDIOS} · Panel de gestión</span>
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-app-text break-words">
            Acceso Administrativo
          </h1>
          <p className="mt-1 text-sm text-slate-600 break-words">
            {BRAND_TAGLINE_STUDIOS}. Inicia sesión para gestionar simulacros,
            claves y actas de resultados.
          </p>
        </div>

        {errorMessage ? (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <p className="break-words">{errorMessage}</p>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="admin-email"
              className="mb-1.5 block text-sm font-semibold text-slate-800"
            >
              Correo electrónico
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                id="admin-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={BRAND_EMAIL_PLACEHOLDER}
                disabled={isLoading}
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white pr-4 pl-11 text-base text-slate-900 placeholder:text-slate-400 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none disabled:bg-slate-100"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="mb-1.5 block text-sm font-semibold text-slate-800"
            >
              Contraseña
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                id="admin-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Ingresa tu contraseña"
                disabled={isLoading}
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white pr-12 pl-11 text-base text-slate-900 placeholder:text-slate-400 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none disabled:bg-slate-100"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={
                  showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                }
                className="absolute top-1/2 right-0 flex min-h-[48px] min-w-[48px] -translate-y-1/2 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus:ring-2 focus:ring-brand focus:outline-none"
              >
                {showPassword ? (
                  <EyeOff className="h-5 w-5" />
                ) : (
                  <Eye className="h-5 w-5" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="mt-2 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-base font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-brand-hover active:scale-[0.98] focus:ring-2 focus:ring-brand focus:ring-offset-2 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          >
            <LogIn className="h-5 w-5" />
            <span>{isLoading ? "Verificando credenciales..." : "Ingresar al Panel"}</span>
          </button>
        </form>
      </div>
    </>
  );
}

export default function AdminLoginPage() {
  return (
    <main className="flex min-h-[100dvh] w-full flex-col items-center justify-center bg-app-bg px-4 py-8 text-app-text">
      <Suspense
        fallback={
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-app-surface p-8 text-center text-sm text-slate-600 shadow-sm">
            Cargando formulario de acceso...
          </div>
        }
      >
        <AdminLoginForm />
      </Suspense>
    </main>
  );
}
