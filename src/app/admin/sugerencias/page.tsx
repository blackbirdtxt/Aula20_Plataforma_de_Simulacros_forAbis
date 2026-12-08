"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  MessageSquarePlus,
  RefreshCw,
  Send,
} from "lucide-react";
import { usePlatformConfig } from "@/components/shared/PlatformConfigProvider";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { WhatsappSupportButton } from "@/components/shared/WhatsappSupportButton";
import { createClient } from "@/lib/supabase/client";
import type {
  CategoriaFeedback,
  EstadoFeedback,
  FeedbackTutor,
} from "@/types/database";

const CATEGORIAS: CategoriaFeedback[] = [
  "Error / Bug",
  "Sugerencia",
  "Consulta",
];

function getEstadoBadgeClass(estado: EstadoFeedback): string {
  if (estado === "Implementado") {
    return "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-900/50 dark:text-emerald-200 dark:border-emerald-700";
  }
  if (estado === "En revisión") {
    return "bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-900/50 dark:text-sky-200 dark:border-sky-700";
  }
  return "bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-900/50 dark:text-amber-200 dark:border-amber-700";
}

function getCategoriaBadgeClass(categoria: CategoriaFeedback): string {
  if (categoria === "Error / Bug") {
    return "bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-200";
  }
  if (categoria === "Sugerencia") {
    return "bg-brand-soft text-brand-soft-text";
  }
  return "bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200";
}

export default function AdminSugerenciasPage() {
  const { config } = usePlatformConfig();
  const [items, setItems] = useState<FeedbackTutor[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [categoria, setCategoria] = useState<CategoriaFeedback>("Sugerencia");
  const [mensaje, setMensaje] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadFeedback = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      let query = supabase
        .from("feedback_tutores")
        .select("*")
        .order("created_at", { ascending: false });

      if (user?.id) {
        query = query.eq("tutor_id", user.id);
      }

      const { data, error } = await query;
      if (error) {
        setErrorMessage(`Error cargando publicaciones: ${error.message}`);
        return;
      }
      setItems(data ?? []);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Error de conexión con Supabase."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadFeedback();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadFeedback]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = mensaje.trim();
    if (trimmed.length < 5) {
      setErrorMessage("Escribe al menos 5 caracteres para enviar tu reporte.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setErrorMessage("Tu sesión expiró. Inicia sesión nuevamente.");
        return;
      }

      const { data, error } = await supabase
        .from("feedback_tutores")
        .insert({
          tutor_id: user.id,
          email_tutor: user.email ?? config.email_tutor ?? null,
          nombre_marca: config.nombre_marca,
          categoria,
          mensaje: trimmed,
          estado: "Pendiente",
        })
        .select("*")
        .single();

      if (error) {
        setErrorMessage(`No se pudo enviar: ${error.message}`);
        return;
      }

      if (data) {
        setItems((prev) => [data, ...prev]);
      }
      setMensaje("");
      setStatusMessage(
        "¡Gracias! Tu publicación fue enviada y será revisada por el administrador."
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Error enviando publicación."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-[100dvh] bg-app-bg text-app-text">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-app-surface/95 backdrop-blur dark:border-slate-800">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 hover:bg-slate-100"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Volver</span>
            </Link>
            <div>
              <h1 className="text-lg font-bold text-app-text">
                Reportes y Mejoras
              </h1>
              <p className="text-xs text-slate-600">
                Buzón directo de fallos, consultas y sugerencias de tutores
              </p>
            </div>
          </div>

          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-6 pb-24 sm:px-6">
        {errorMessage ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <p className="break-words">{errorMessage}</p>
          </div>
        ) : null}

        {statusMessage ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
          >
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <p className="break-words">{statusMessage}</p>
          </div>
        ) : null}

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <MessageSquarePlus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Nueva publicación
              </h2>
              <p className="text-xs text-slate-600">
                Cuéntanos si encontraste un problema o qué mejora te ayudaría en
                tus simulacros.
              </p>
            </div>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600">
                Categoría
              </label>
              <div className="flex flex-wrap gap-2">
                {CATEGORIAS.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoria(cat)}
                    className={`min-h-[44px] rounded-xl border px-4 text-xs font-bold transition-colors ${
                      categoria === cat
                        ? "border-brand bg-brand text-white"
                        : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="feedback-mensaje"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600"
              >
                Detalle del reporte o sugerencia
              </label>
              <textarea
                id="feedback-mensaje"
                rows={4}
                required
                value={mensaje}
                onChange={(e) => setMensaje(e.target.value)}
                placeholder="Describe qué sucedió, en qué pantalla o qué función nueva necesitas..."
                className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-brand focus:outline-none dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-bold text-white hover:bg-brand-hover disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                <span>{isSubmitting ? "Enviando..." : "Enviar publicación"}</span>
              </button>
            </div>
          </form>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Historial de tus publicaciones ({items.length})
            </h2>
            <button
              type="button"
              onClick={() => void loadFeedback()}
              disabled={isLoading}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
              />
              <span>Actualizar</span>
            </button>
          </div>

          {isLoading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
              Cargando publicaciones...
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
              Aún no has enviado reportes ni sugerencias.
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item) => (
                <article
                  key={item.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${getCategoriaBadgeClass(
                          item.categoria
                        )}`}
                      >
                        {item.categoria}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${getEstadoBadgeClass(
                          item.estado
                        )}`}
                      >
                        {item.estado}
                      </span>
                    </div>
                    <span className="text-xs text-slate-500">
                      {new Intl.DateTimeFormat("es-PE", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(new Date(item.created_at))}
                    </span>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-slate-800 whitespace-pre-wrap break-words">
                    {item.mensaje}
                  </p>

                  {item.respuesta_admin ? (
                    <div className="mt-3 rounded-xl border border-brand-border bg-brand-soft/60 p-3.5">
                      <p className="text-xs font-extrabold uppercase tracking-wide text-brand-soft-text">
                        Respuesta del Administrador
                      </p>
                      <p className="mt-1 text-sm text-slate-800 whitespace-pre-wrap break-words dark:text-slate-100">
                        {item.respuesta_admin}
                      </p>
                    </div>
                  ) : null}
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      <WhatsappSupportButton floating />
    </div>
  );
}
