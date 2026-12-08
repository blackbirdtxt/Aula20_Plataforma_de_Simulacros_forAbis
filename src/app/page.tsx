"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, GraduationCap, Search, ShieldCheck } from "lucide-react";
import { usePlatformConfig } from "@/components/shared/PlatformConfigProvider";
import { TutorAvatar } from "@/components/shared/TutorAvatar";

export default function HomePage() {
  const router = useRouter();
  const { config } = usePlatformConfig();
  const [slugCode, setSlugCode] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = slugCode.trim().replace(/^\/?simulacro\//i, "");
    if (!cleaned) {
      setErrorMessage("Ingresa el código del simulacro compartido por tu tutora.");
      return;
    }
    setErrorMessage(null);
    router.push(`/simulacro/${encodeURIComponent(cleaned)}`);
  }

  return (
    <div className="min-h-[100dvh] w-full bg-slate-200/70">
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col justify-between bg-app-bg px-4 py-8 text-app-text shadow-sm">
        <div className="flex flex-1 flex-col justify-center">
          <div className="rounded-2xl border border-slate-200 bg-app-surface p-6 text-center shadow-sm">
            <div className="flex justify-center">
              <TutorAvatar estado="exito" size="md" />
            </div>

            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand-soft-text">
              <GraduationCap className="h-4 w-4" />
              <span>{config.subtitulo_marca}</span>
            </div>

            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-app-text break-words">
              {config.nombre_marca}
            </h1>
            <p className="mt-2 text-sm text-slate-600 break-words">
              Ingresa el código del simulacro compartido por tu tutora en
              WhatsApp para acceder a la sala de espera.
            </p>

            {errorMessage ? (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-800 break-words"
              >
                {errorMessage}
              </p>
            ) : null}

            <form onSubmit={handleSubmit} className="mt-5 space-y-3" noValidate>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={slugCode}
                  onChange={(event) => setSlugCode(event.target.value)}
                  placeholder="Ej. simulacro-semana-6"
                  aria-label="Código del simulacro"
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white pr-4 pl-11 text-base text-slate-900 placeholder:text-slate-400 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-base font-bold text-white transition-colors hover:bg-brand-hover"
              >
                <span>Ingresar al Simulacro</span>
                <ArrowRight className="h-5 w-5" />
              </button>
            </form>
          </div>
        </div>

        <footer className="pt-6 text-center">
          <Link
            href="/admin"
            className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Acceso Tutora (Administración)</span>
          </Link>
        </footer>
      </main>
    </div>
  );
}
