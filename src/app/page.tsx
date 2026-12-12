"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Search, ShieldCheck } from "lucide-react";
import { BeeMark } from "@/components/ui/BeeMark";
import {
  BRAND_EVAL,
  BRAND_STUDIOS,
  BRAND_TAGLINE_EVAL,
} from "@/lib/brand";

export default function HomePage() {
  const router = useRouter();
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
      <main className="gpu-smooth animate-page-enter mx-auto flex min-h-[100dvh] w-full max-w-md flex-col justify-between bg-app-bg px-4 py-8 text-app-text shadow-sm">
        <div className="flex flex-1 flex-col justify-center">
          <div className="gpu-smooth animate-card-reveal rounded-2xl border border-slate-200 bg-app-surface p-6 text-center shadow-sm">
            <div className="flex justify-center">
              <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-100 to-violet-100 ring-1 ring-amber-200/70 dark:from-amber-500/15 dark:to-violet-500/15 dark:ring-amber-500/20">
                <BeeMark className="h-14 w-14" animatedWings />
              </div>
            </div>

            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand-soft-text">
              <BeeMark className="h-4 w-4" />
              <span>{BRAND_TAGLINE_EVAL}</span>
            </div>

            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-app-text break-words">
              {BRAND_EVAL}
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
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-base font-bold text-white transition-[background-color,transform] duration-150 hover:bg-brand-hover active:scale-[0.98]"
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
            <span>Acceso {BRAND_STUDIOS}</span>
          </Link>
        </footer>
      </main>
    </div>
  );
}
