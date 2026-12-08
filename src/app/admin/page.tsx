"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BarChart3,
  CalendarClock,
  Check,
  Clock,
  Copy,
  FileEdit,
  GraduationCap,
  LogOut,
  MessageCircle,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { usePlatformConfig } from "@/components/shared/PlatformConfigProvider";
import { createClient } from "@/lib/supabase/client";
import type { Simulacro } from "@/types/database";

type SimulacroStatus = "PROGRAMADO" | "EN CURSO" | "FINALIZADO";

function getSimulacroStatus(
  fechaInicioIso: string,
  duracionMinutos: number,
  nowMs: number
): SimulacroStatus {
  const startMs = new Date(fechaInicioIso).getTime();
  const endMs = startMs + duracionMinutos * 60_000;
  if (nowMs < startMs) return "PROGRAMADO";
  if (nowMs <= endMs) return "EN CURSO";
  return "FINALIZADO";
}

function getStatusBadgeClass(status: SimulacroStatus): string {
  if (status === "EN CURSO") {
    return "bg-emerald-100 text-emerald-800 border-emerald-300";
  }
  if (status === "PROGRAMADO") {
    return "bg-amber-100 text-amber-900 border-amber-300";
  }
  return "bg-slate-200 text-slate-700 border-slate-300";
}

function formatDateTimePeru(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat("es-PE", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function toLocalDateTimeInputValue(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const { config, refreshConfig } = usePlatformConfig();
  const [simulacros, setSimulacros] = useState<Simulacro[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedInviteId, setCopiedInviteId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(0);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFechaInicio, setEditFechaInicio] = useState("");
  const [editDuracion, setEditDuracion] = useState("180");
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isDeletingId, setIsDeletingId] = useState<string | null>(null);

  const loadSimulacros = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      let query = supabase
        .from("simulacros")
        .select("*")
        .order("fecha_inicio", { ascending: false });

      if (user?.id) {
        query = query.or(`tutor_id.eq.${user.id},tutor_id.is.null`);
      }

      const { data, error } = await query;

      if (error) {
        setErrorMessage(`Error cargando simulacros: ${error.message}`);
        return;
      }

      setSimulacros(data ?? []);
      setNowMs(Date.now());
      if (user?.id) {
        void refreshConfig(user.id);
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Error de conexión con Supabase.";
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }, [refreshConfig]);

  useEffect(() => {
    const initTimer = window.setTimeout(() => {
      setNowMs(Date.now());
      void loadSimulacros();
    }, 0);
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(interval);
    };
  }, [loadSimulacros]);

  async function handleCopyLink(simulacro: Simulacro) {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const directUrl = `${origin}/simulacro/${simulacro.slug}`;
    try {
      await navigator.clipboard.writeText(directUrl);
      setCopiedId(simulacro.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === simulacro.id ? null : prev));
      }, 2200);
    } catch {
      setErrorMessage(`Copia manualmente el enlace: ${directUrl}`);
    }
  }

  async function handleCopyWhatsappInvite(simulacro: Simulacro) {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const directUrl = `${origin}/simulacro/${simulacro.slug}`;
    const startDate = new Date(simulacro.fecha_inicio);
    const fechaTexto = Number.isNaN(startDate.getTime())
      ? simulacro.fecha_inicio
      : new Intl.DateTimeFormat("es-PE", {
          weekday: "long",
          day: "2-digit",
          month: "long",
          year: "numeric",
        }).format(startDate);
    const horaTexto = Number.isNaN(startDate.getTime())
      ? ""
      : new Intl.DateTimeFormat("es-PE", {
          hour: "2-digit",
          minute: "2-digit",
        }).format(startDate);

    const message = [
      `📝 *${config.nombre_marca} — Invitación a Simulacro*`,
      ``,
      `📚 *Examen:* ${simulacro.titulo}`,
      `📅 *Fecha:* ${fechaTexto}`,
      horaTexto ? `⏰ *Hora de inicio:* ${horaTexto}` : null,
      `⏱️ *Duración:* ${simulacro.duracion_minutos} minutos`,
      ``,
      `⚠️ *Importante antes de ingresar:*`,
      `Activa el modo *No Molestar* en tu celular y no salgas de la pestaña durante la evaluación (el sistema anti-trampa reinicia el examen si cambias de app).`,
      ``,
      `🔗 *Enlace directo:* ${directUrl}`,
    ]
      .filter((line): line is string => line !== null)
      .join("\n");

    try {
      await navigator.clipboard.writeText(message);
      setCopiedInviteId(simulacro.id);
      window.setTimeout(() => {
        setCopiedInviteId((prev) => (prev === simulacro.id ? null : prev));
      }, 2500);
    } catch {
      setErrorMessage(`No se pudo copiar automáticamente. Enlace: ${directUrl}`);
    }
  }

  function startQuickEdit(simulacro: Simulacro) {
    setEditingId(simulacro.id);
    setEditFechaInicio(toLocalDateTimeInputValue(simulacro.fecha_inicio));
    setEditDuracion(String(simulacro.duracion_minutos));
    setErrorMessage(null);
  }

  async function handleSaveQuickEdit(simulacroId: string) {
    const parsedDate = new Date(editFechaInicio);
    const parsedDuration = Number.parseInt(editDuracion, 10);

    if (Number.isNaN(parsedDate.getTime())) {
      setErrorMessage("Ingresa una fecha y hora de inicio válidas.");
      return;
    }
    if (!Number.isFinite(parsedDuration) || parsedDuration < 1) {
      setErrorMessage("La duración debe ser al menos 1 minuto.");
      return;
    }

    setIsSavingEdit(true);
    setErrorMessage(null);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("simulacros")
        .update({
          fecha_inicio: parsedDate.toISOString(),
          duracion_minutos: parsedDuration,
        })
        .eq("id", simulacroId)
        .select("*")
        .single();

      if (error) {
        setErrorMessage(`No se pudo actualizar el horario: ${error.message}`);
        return;
      }

      if (data) {
        setSimulacros((prev) =>
          prev.map((item) => (item.id === simulacroId ? data : item))
        );
      }
      setEditingId(null);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Error guardando cambios.";
      setErrorMessage(msg);
    } finally {
      setIsSavingEdit(false);
    }
  }

  async function handleDeleteSimulacro(simulacroId: string) {
    setIsDeletingId(simulacroId);
    setErrorMessage(null);
    try {
      const supabase = createClient();
      // Eliminar registros hijos explícitamente además de ON DELETE CASCADE
      await supabase
        .from("entregas_alumnos")
        .delete()
        .eq("simulacro_id", simulacroId);
      await supabase
        .from("padron_habilitados")
        .delete()
        .eq("simulacro_id", simulacroId);
      await supabase
        .from("preguntas")
        .delete()
        .eq("simulacro_id", simulacroId);
      await supabase
        .from("bloques")
        .delete()
        .eq("simulacro_id", simulacroId);

      const { error } = await supabase
        .from("simulacros")
        .delete()
        .eq("id", simulacroId);

      if (error) {
        setErrorMessage(`No se pudo eliminar el simulacro: ${error.message}`);
        return;
      }

      setSimulacros((prev) => prev.filter((item) => item.id !== simulacroId));
      setConfirmDeleteId(null);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Error eliminando simulacro.";
      setErrorMessage(msg);
    } finally {
      setIsDeletingId(null);
    }
  }

  async function handleSignOut() {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } finally {
      router.replace("/admin/login");
      router.refresh();
    }
  }

  return (
    <div className="min-h-[100dvh] bg-app-bg text-app-text">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-app-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-white">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-app-text">
                {config.nombre_marca} — Panel de Simulacros
              </h1>
              <p className="text-xs text-slate-600">
                {config.subtitulo_marca} · Administración y actas de resultados
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/personalizacion"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-brand-border bg-brand-soft px-4 py-2.5 text-sm font-semibold text-brand-soft-text transition-colors hover:opacity-90"
            >
              <Palette className="h-4 w-4" />
              <span>Colores y Avatar</span>
            </Link>
            <Link
              href="/admin/crear"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
            >
              <Plus className="h-4 w-4" />
              <span>Nuevo Simulacro</span>
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100"
            >
              <LogOut className="h-4 w-4" />
              <span>Salir</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Simulacros Programados y Recientes
            </h2>
            <p className="text-sm text-slate-600">
              Copia el enlace de WhatsApp para tus alumnos o ajusta la hora de
              inicio en tiempo real.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadSimulacros()}
            disabled={isLoading}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
            <span>Actualizar</span>
          </button>
        </div>

        {errorMessage ? (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <p className="break-words">{errorMessage}</p>
          </div>
        ) : null}

        {isLoading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600 shadow-sm">
            Cargando simulacros...
          </div>
        ) : simulacros.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-sm">
            <p className="text-base font-semibold text-slate-800">
              Todavía no has creado ningún simulacro.
            </p>
            <p className="mt-1 text-sm text-slate-600 break-words">
              Crea tu primer simulacro importando PDFs de examen y claves en
              segundos.
            </p>
            <Link
              href="/admin/crear"
              className="mt-5 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white hover:bg-brand-hover"
            >
              <Plus className="h-4 w-4" />
              <span>Crear Primer Simulacro</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {simulacros.map((simulacro) => {
              const status = getSimulacroStatus(
                simulacro.fecha_inicio,
                simulacro.duracion_minutos,
                nowMs
              );
              const isEditing = editingId === simulacro.id;
              const isConfirmingDelete = confirmDeleteId === simulacro.id;

              return (
                <article
                  key={simulacro.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${getStatusBadgeClass(
                            status
                          )}`}
                        >
                          {status}
                        </span>
                        {simulacro.area ? (
                          <span className="inline-flex items-center rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand-soft-text">
                            {simulacro.area}
                          </span>
                        ) : null}
                        {simulacro.restringir_padron ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Con padrón
                          </span>
                        ) : null}
                      </div>

                      <h3 className="mt-2 text-lg font-bold text-slate-900 break-words">
                        {simulacro.titulo}
                      </h3>

                      <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarClock className="h-4 w-4 text-slate-400" />
                          <span>
                            Inicio: {formatDateTimePeru(simulacro.fecha_inicio)}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="h-4 w-4 text-slate-400" />
                          <span>{simulacro.duracion_minutos} min</span>
                        </span>
                        <span className="font-mono text-xs text-slate-500 break-all">
                          /simulacro/{simulacro.slug}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopyLink(simulacro)}
                        className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                      >
                        {copiedId === simulacro.id ? (
                          <>
                            <Check className="h-4 w-4 text-emerald-700" />
                            <span className="text-emerald-800">
                              Enlace copiado
                            </span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-4 w-4" />
                            <span>Copiar enlace</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleCopyWhatsappInvite(simulacro)}
                        className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 text-sm font-semibold text-emerald-900 hover:bg-emerald-100"
                      >
                        {copiedInviteId === simulacro.id ? (
                          <>
                            <Check className="h-4 w-4 text-emerald-700" />
                            <span>Invitación copiada</span>
                          </>
                        ) : (
                          <>
                            <MessageCircle className="h-4 w-4 text-emerald-700" />
                            <span>Copiar invitación WhatsApp</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          isEditing
                            ? setEditingId(null)
                            : startQuickEdit(simulacro)
                        }
                        className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                      >
                        <Pencil className="h-4 w-4" />
                        <span>Editar horario</span>
                      </button>

                      <Link
                        href={`/admin/editar/${simulacro.id}`}
                        className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-brand-border bg-brand-soft px-4 text-sm font-semibold text-brand-soft-text hover:opacity-90"
                      >
                        <FileEdit className="h-4 w-4" />
                        <span>Editar examen</span>
                      </Link>

                      <Link
                        href={`/admin/resultados/${simulacro.id}`}
                        className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800"
                      >
                        <BarChart3 className="h-4 w-4" />
                        <span>Resultados</span>
                      </Link>

                      {isConfirmingDelete ? (
                        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-2.5 py-1">
                          <span className="text-xs font-bold text-red-900">
                            ¿Eliminar simulacro y resultados?
                          </span>
                          <button
                            type="button"
                            disabled={isDeletingId === simulacro.id}
                            onClick={() =>
                              void handleDeleteSimulacro(simulacro.id)
                            }
                            className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-red-700 px-3 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-50"
                          >
                            {isDeletingId === simulacro.id
                              ? "Eliminando..."
                              : "Confirmar"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(simulacro.id)}
                          title="Eliminar simulacro"
                          className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white px-3.5 text-sm font-semibold text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                          <span>Eliminar</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="mt-4 rounded-xl border border-brand-border bg-brand-soft p-4">
                      <p className="text-sm font-bold text-brand-soft-text">
                        Edición rápida de inicio y duración
                      </p>
                      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-slate-700">
                            Fecha y hora de inicio
                          </label>
                          <input
                            type="datetime-local"
                            value={editFechaInicio}
                            onChange={(event) =>
                              setEditFechaInicio(event.target.value)
                            }
                            className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-slate-700">
                            Duración (minutos)
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={editDuracion}
                            onChange={(event) =>
                              setEditDuracion(event.target.value)
                            }
                            className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
                          />
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={isSavingEdit}
                            onClick={() =>
                              void handleSaveQuickEdit(simulacro.id)
                            }
                            className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
                          >
                            {isSavingEdit ? "Guardando..." : "Guardar"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
