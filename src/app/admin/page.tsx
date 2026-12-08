"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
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
  Layers,
  LogOut,
  Megaphone,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { usePlatformConfig } from "@/components/shared/PlatformConfigProvider";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { WhatsappSupportButton } from "@/components/shared/WhatsappSupportButton";
import { ensureTutorConfigRow } from "@/lib/platformConfig";
import { createClient } from "@/lib/supabase/client";
import type { AvisoGlobal, Simulacro } from "@/types/database";

type SimulacroWithStats = Simulacro & {
  entregas_alumnos?: Array<{ count: number }>;
};

function getEntregasCount(simulacro: SimulacroWithStats): number {
  const raw = simulacro.entregas_alumnos?.[0]?.count;
  return typeof raw === "number" && Number.isFinite(raw) ? raw : 0;
}

function getScoringSystemLabel(area: string | null): string {
  const normalized = (area ?? "").toUpperCase();
  if (normalized.includes("UNAC") || normalized.includes("MULTI-BLOQUE")) {
    return "UNAC — Multi-Bloque";
  }
  if (
    normalized.includes("UNMSM") ||
    normalized.includes("CEPREUNMSM") ||
    normalized.includes("ÁREA ")
  ) {
    return "UNMSM";
  }
  return "Libre";
}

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
    return "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800";
  }
  if (status === "PROGRAMADO") {
    return "bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800";
  }
  return "bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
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
  const [simulacros, setSimulacros] = useState<SimulacroWithStats[]>([]);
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
  const [avisosActivos, setAvisosActivos] = useState<AvisoGlobal[]>([]);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  const superadminEmail =
    process.env.NEXT_PUBLIC_SUPERADMIN_EMAIL?.trim().toLowerCase() ?? "";
  const isSuperadmin = Boolean(
    superadminEmail && userEmail && userEmail.toLowerCase() === superadminEmail
  );

  const loadSimulacros = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      setUserEmail(user?.email ?? null);

      if (user?.id) {
        await ensureTutorConfigRow({ id: user.id, email: user.email });
        await refreshConfig(user.id);
      }

      let query = supabase
        .from("simulacros")
        .select("*, entregas_alumnos(count)")
        .order("fecha_inicio", { ascending: false });

      if (user?.id) {
        query = query.or(`tutor_id.eq.${user.id},tutor_id.is.null`);
      }

      const [{ data, error }, { data: avisosData }] = await Promise.all([
        query,
        supabase
          .from("avisos_globales")
          .select("*")
          .eq("activo", true)
          .order("created_at", { ascending: false }),
      ]);

      if (error) {
        setErrorMessage(`Error cargando simulacros: ${error.message}`);
        return;
      }

      setSimulacros(data ?? []);
      setAvisosActivos(avisosData ?? []);
      setNowMs(Date.now());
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
          prev.map((item) =>
            item.id === simulacroId
              ? { ...data, entregas_alumnos: item.entregas_alumnos }
              : item
          )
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

  const kpiSummary = useMemo(() => {
    let activosYProgramados = 0;
    let enCursoCount = 0;
    let totalEvaluaciones = 0;

    for (const s of simulacros) {
      const status = getSimulacroStatus(s.fecha_inicio, s.duracion_minutos, nowMs);
      if (status === "EN CURSO") {
        enCursoCount += 1;
        activosYProgramados += 1;
      } else if (status === "PROGRAMADO") {
        activosYProgramados += 1;
      }
      totalEvaluaciones += getEntregasCount(s);
    }

    return {
      totalSimulacros: simulacros.length,
      activosYProgramados,
      enCursoCount,
      totalEvaluaciones,
    };
  }, [simulacros, nowMs]);

  if (config.estado_cuenta === "suspendido" && !isSuperadmin) {
    return (
      <div className="min-h-[100dvh] bg-app-bg text-app-text">
        <header className="border-b border-slate-200 bg-app-surface/95 px-4 py-3 dark:border-slate-800">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-white">
                <GraduationCap className="h-5 w-5" />
              </div>
              <span className="text-base font-bold text-app-text">
                {config.nombre_marca}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100"
              >
                <LogOut className="h-4 w-4" />
                <span>Salir</span>
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
            <ShieldAlert className="h-8 w-8" />
          </div>
          <h1 className="mt-5 text-2xl font-extrabold text-slate-900">
            Suscripción vencida o cuenta suspendida
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Tu acceso al panel de administración se encuentra temporalmente
            pausado.{" "}
            <strong className="text-slate-800">
              Todos tus simulacros, preguntas y resultados están intactos y
              seguros.
            </strong>{" "}
            Para reactivar tu cuenta o renovar tu plan, escríbenos directamente
            por WhatsApp.
          </p>
          {config.fecha_vencimiento ? (
            <p className="mt-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
              Fecha de vencimiento registrada: {config.fecha_vencimiento}
            </p>
          ) : null}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <WhatsappSupportButton label="Renovar / Soporte Técnico (WhatsApp)" />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-app-bg text-app-text">
      <main className="mx-auto max-w-6xl px-4 py-6 pb-16 sm:px-6">
        {avisosActivos.length > 0 ? (
          <div className="mb-6 space-y-2.5">
            {avisosActivos.map((aviso) => (
              <div
                key={aviso.id}
                className="flex items-start gap-3 rounded-2xl border border-brand-border bg-brand-soft p-4 text-brand-soft-text"
              >
                <Megaphone className="mt-0.5 h-5 w-5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold">{aviso.titulo}</p>
                  <p className="mt-0.5 text-sm opacity-90 break-words">
                    {aviso.mensaje}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {/* Cabecera de Página Unificada */}
        <header className="mb-6 flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-app-text">
              Mis Simulacros
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Administra tus exámenes, enlaces de acceso y actas de resultados.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadSimulacros()}
              disabled={isLoading}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition-opacity hover:opacity-85 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <RefreshCw
                className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
              />
              <span>Actualizar</span>
            </button>
            <Link
              href="/admin/crear"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-bold text-white transition-opacity hover:bg-brand-hover"
            >
              <Plus className="h-4 w-4" />
              <span>Nuevo Simulacro</span>
            </Link>
          </div>
        </header>

        {/* Banda de Métricas Rápidas (KPI Strip) */}
        <section
          aria-label="Resumen de actividad"
          className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Simulacros Creados
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand">
                <Layers className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 font-mono text-2xl font-extrabold text-slate-900 dark:text-slate-100">
              {kpiSummary.totalSimulacros}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Activos / Programados
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                <CalendarClock className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2.5">
              <p className="font-mono text-2xl font-extrabold text-slate-900 dark:text-slate-100">
                {kpiSummary.activosYProgramados}
              </p>
              {kpiSummary.enCursoCount > 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  {kpiSummary.enCursoCount} en curso
                </span>
              ) : null}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Evaluaciones Rendidas
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <Users className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 font-mono text-2xl font-extrabold text-slate-900 dark:text-slate-100">
              {kpiSummary.totalEvaluaciones}
            </p>
          </div>
        </section>

        {errorMessage ? (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
            <p className="break-words">{errorMessage}</p>
          </div>
        ) : null}

        {isLoading ? (
          <div className="space-y-3" role="status" aria-live="polite">
            <p className="text-xs font-semibold text-slate-500">
              Sincronizando simulacros...
            </p>
            <div className="h-36 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900" />
            <div className="h-36 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900" />
          </div>
        ) : simulacros.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center shadow-xs dark:border-slate-700 dark:bg-slate-900">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand">
              <GraduationCap className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-slate-100">
              Todavía no has creado ningún simulacro
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600 break-words dark:text-slate-400">
              Crea tu primer simulacro importando PDFs de examen y claves en
              segundos para compartirlo con tus alumnos.
            </p>
            <Link
              href="/admin/crear"
              className="mt-6 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-bold text-white transition-opacity hover:bg-brand-hover"
            >
              <Plus className="h-4 w-4" />
              <span>Crear Primer Simulacro</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {simulacros.map((simulacro, index) => {
              const status = getSimulacroStatus(
                simulacro.fecha_inicio,
                simulacro.duracion_minutos,
                nowMs
              );
              const isEditing = editingId === simulacro.id;
              const isConfirmingDelete = confirmDeleteId === simulacro.id;
              const entregasCount = getEntregasCount(simulacro);
              const scoringLabel = getScoringSystemLabel(simulacro.area);

              return (
                <article
                  key={simulacro.id}
                  className={`card-hover-lift rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:border-brand-border dark:border-slate-800 dark:bg-slate-900 ${
                    index < 8 ? "animate-fade-in-up" : ""
                  }`}
                >
                  <div className="flex flex-col gap-4">
                    {/* Fila superior: estado, sistema de calificación y contador */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold ${getStatusBadgeClass(
                            status
                          )}`}
                        >
                          {status === "EN CURSO" ? (
                            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                          ) : null}
                          {status === "EN CURSO"
                            ? "En curso"
                            : status === "PROGRAMADO"
                              ? "Programado"
                              : "Finalizado"}
                        </span>

                        <span className="inline-flex items-center rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand-soft-text">
                          {scoringLabel}
                        </span>

                        {simulacro.area &&
                        simulacro.area.trim() !== scoringLabel ? (
                          <span className="inline-flex w-fit items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            {simulacro.area}
                          </span>
                        ) : null}

                        {simulacro.restringir_padron ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Con padrón
                          </span>
                        ) : null}
                      </div>

                      <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-0.5 font-mono text-xs font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        <Users className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                        <span>
                          {entregasCount}{" "}
                          {entregasCount === 1 ? "alumno" : "alumnos"}
                        </span>
                      </span>
                    </div>

                    {/* Bloque central: título y metadatos */}
                    <div className="min-w-0">
                      <h2 className="text-lg font-bold tracking-tight text-slate-900 break-words dark:text-slate-100">
                        {simulacro.titulo}
                      </h2>

                      <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-slate-600 dark:text-slate-400">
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
                        <span className="font-mono text-xs text-slate-500 break-all dark:text-slate-400">
                          /simulacro/{simulacro.slug}
                        </span>
                      </div>
                    </div>

                    {/* Barra inferior de acciones dividida lógicamente */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/admin/resultados/${simulacro.id}`}
                          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90 dark:bg-slate-100 dark:text-slate-900"
                        >
                          <BarChart3 className="h-4 w-4" />
                          <span>Resultados</span>
                        </Link>

                        <button
                          type="button"
                          onClick={() => void handleCopyWhatsappInvite(simulacro)}
                          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 text-sm font-semibold text-emerald-900 transition-opacity hover:opacity-90 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
                        >
                          {copiedInviteId === simulacro.id ? (
                            <>
                              <Check className="h-4 w-4 text-emerald-700 dark:text-emerald-300" />
                              <span>Invitación copiada</span>
                            </>
                          ) : (
                            <>
                              <MessageCircle className="h-4 w-4 text-emerald-700 dark:text-emerald-300" />
                              <span>Invitación WhatsApp</span>
                            </>
                          )}
                        </button>

                        <Link
                          href={`/admin/editar/${simulacro.id}`}
                          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-brand-border bg-brand-soft px-3.5 text-sm font-semibold text-brand-soft-text transition-opacity hover:opacity-90"
                        >
                          <FileEdit className="h-4 w-4" />
                          <span>Editar examen</span>
                        </Link>

                        <button
                          type="button"
                          onClick={() =>
                            isEditing
                              ? setEditingId(null)
                              : startQuickEdit(simulacro)
                          }
                          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 transition-opacity hover:opacity-85 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <Pencil className="h-4 w-4" />
                          <span>Horario</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleCopyLink(simulacro)}
                          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 transition-opacity hover:opacity-85 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          {copiedId === simulacro.id ? (
                            <>
                              <Check className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                              <span className="text-emerald-800 dark:text-emerald-300">
                                Copiado
                              </span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-4 w-4" />
                              <span>Copiar enlace</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="flex items-center">
                        {isConfirmingDelete ? (
                          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-2.5 py-1 dark:border-red-800 dark:bg-red-950/40">
                            <span className="text-xs font-bold text-red-900 dark:text-red-200">
                              ¿Eliminar simulacro?
                            </span>
                            <button
                              type="button"
                              disabled={isDeletingId === simulacro.id}
                              onClick={() =>
                                void handleDeleteSimulacro(simulacro.id)
                              }
                              className="inline-flex min-h-[38px] items-center justify-center rounded-lg bg-red-700 px-3 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-50"
                            >
                              {isDeletingId === simulacro.id
                                ? "Eliminando..."
                                : "Confirmar"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              aria-label="Cancelar eliminación"
                              className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(simulacro.id)}
                            title="Eliminar simulacro"
                            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white px-3.5 text-sm font-semibold text-red-700 transition-opacity hover:opacity-85 dark:border-red-900/60 dark:bg-slate-900 dark:text-red-400"
                          >
                            <Trash2 className="h-4 w-4" />
                            <span>Eliminar</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="mt-4 rounded-xl border border-brand-border bg-brand-soft p-4">
                      <p className="text-sm font-bold text-brand-soft-text">
                        Edición rápida de inicio y duración
                      </p>
                      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                            Fecha y hora de inicio
                          </label>
                          <input
                            type="datetime-local"
                            value={editFechaInicio}
                            onChange={(event) =>
                              setEditFechaInicio(event.target.value)
                            }
                            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                            Duración (minutos)
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={editDuracion}
                            onChange={(event) =>
                              setEditDuracion(event.target.value)
                            }
                            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                          />
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={isSavingEdit}
                            onClick={() =>
                              void handleSaveQuickEdit(simulacro.id)
                            }
                            className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
                          >
                            {isSavingEdit ? "Guardando..." : "Guardar"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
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
