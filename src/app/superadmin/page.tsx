"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Crown,
  Eye,
  FileEdit,
  Inbox,
  Megaphone,
  MessageCircle,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { createClient } from "@/lib/supabase/client";
import type {
  AvisoGlobal,
  ConfiguracionPlataforma,
  EstadoCuentaTutor,
  EstadoFeedback,
  FeedbackTutor,
  PlanTutor,
  Simulacro,
} from "@/types/database";

type SuperadminTab = "resumen" | "tutores" | "auditoria" | "buzon";

type EntregaMini = {
  id: string;
  simulacro_id: string;
};

const ESTADOS_FEEDBACK: EstadoFeedback[] = [
  "Pendiente",
  "En revisión",
  "Implementado",
];

function getDaysUntilExpiration(fechaVencimiento: string | null): number | null {
  if (!fechaVencimiento) return null;
  const target = new Date(`${fechaVencimiento.slice(0, 10)}T23:59:59`);
  if (Number.isNaN(target.getTime())) return null;
  const diffMs = target.getTime() - Date.now();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export default function SuperadminPage() {
  const router = useRouter();
  const [isAuthorized, setIsAuthorized] = useState<boolean | null>(null);
  const [activeTab, setActiveTab] = useState<SuperadminTab>("resumen");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [tutores, setTutores] = useState<ConfiguracionPlataforma[]>([]);
  const [simulacros, setSimulacros] = useState<Simulacro[]>([]);
  const [entregas, setEntregas] = useState<EntregaMini[]>([]);
  const [feedbacks, setFeedbacks] = useState<FeedbackTutor[]>([]);
  const [avisos, setAvisos] = useState<AvisoGlobal[]>([]);

  const [savingTutorId, setSavingTutorId] = useState<string | null>(null);
  const [draftResponses, setDraftResponses] = useState<Record<string, string>>(
    {}
  );
  const [savingFeedbackId, setSavingFeedbackId] = useState<string | null>(null);

  const [avisoTitulo, setAvisoTitulo] = useState("");
  const [avisoMensaje, setAvisoMensaje] = useState("");
  const [isCreatingAviso, setIsCreatingAviso] = useState(false);

  const loadAllData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const superadminEmail =
        process.env.NEXT_PUBLIC_SUPERADMIN_EMAIL?.trim().toLowerCase() ?? "";

      if (
        !user?.email ||
        !superadminEmail ||
        user.email.toLowerCase() !== superadminEmail
      ) {
        setIsAuthorized(false);
        router.replace("/admin");
        return;
      }

      setIsAuthorized(true);

      const [
        { data: tutoresData, error: tutoresError },
        { data: simulacrosData, error: simulacrosError },
        { data: entregasData, error: entregasError },
        { data: feedbackData, error: feedbackError },
        { data: avisosData, error: avisosError },
      ] = await Promise.all([
        supabase
          .from("configuracion_plataforma")
          .select("*")
          .order("updated_at", { ascending: false }),
        supabase
          .from("simulacros")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase.from("entregas_alumnos").select("id, simulacro_id"),
        supabase
          .from("feedback_tutores")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("avisos_globales")
          .select("*")
          .order("created_at", { ascending: false }),
      ]);

      const firstError =
        tutoresError ||
        simulacrosError ||
        entregasError ||
        feedbackError ||
        avisosError;

      if (firstError) {
        setErrorMessage(`Error cargando datos: ${firstError.message}`);
      }

      setTutores(tutoresData ?? []);
      setSimulacros(simulacrosData ?? []);
      setEntregas((entregasData as EntregaMini[] | null) ?? []);
      const loadedFeedback = feedbackData ?? [];
      setFeedbacks(loadedFeedback);
      setDraftResponses(
        Object.fromEntries(
          loadedFeedback.map((f) => [f.id, f.respuesta_admin ?? ""])
        )
      );
      setAvisos(avisosData ?? []);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Error de conexión con Supabase."
      );
    } finally {
      setIsLoading(false);
    }
  }, [router]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadAllData();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadAllData]);

  // Cálculos de métricas por tutor y por simulacro
  const stats = useMemo(() => {
    const entregasPorSimulacro = new Map<string, number>();
    for (const e of entregas) {
      entregasPorSimulacro.set(
        e.simulacro_id,
        (entregasPorSimulacro.get(e.simulacro_id) ?? 0) + 1
      );
    }

    const simulacrosPorTutor = new Map<string, number>();
    const alumnosPorTutor = new Map<string, number>();
    const tutorById = new Map<string, ConfiguracionPlataforma>();

    for (const t of tutores) {
      if (t.tutor_id) {
        tutorById.set(t.tutor_id, t);
      }
    }

    for (const s of simulacros) {
      const key = s.tutor_id ?? "default";
      simulacrosPorTutor.set(key, (simulacrosPorTutor.get(key) ?? 0) + 1);
      const countAlumnos = entregasPorSimulacro.get(s.id) ?? 0;
      alumnosPorTutor.set(key, (alumnosPorTutor.get(key) ?? 0) + countAlumnos);
    }

    const tutoresActivos = tutores.filter((t) => t.estado_cuenta === "activo");
    const basicoCount = tutoresActivos.filter(
      (t) => t.plan === "basico"
    ).length;
    const proCount = tutoresActivos.filter((t) => t.plan !== "basico").length;
    const ingresoMensual = basicoCount * 20 + proCount * 30;

    const proximasAVencer = tutores.filter((t) => {
      const days = getDaysUntilExpiration(t.fecha_vencimiento);
      return days !== null && days <= 5;
    });

    return {
      entregasPorSimulacro,
      simulacrosPorTutor,
      alumnosPorTutor,
      tutorById,
      tutoresActivosCount: tutoresActivos.length,
      basicoCount,
      proCount,
      ingresoMensual,
      proximasAVencer,
    };
  }, [tutores, simulacros, entregas]);

  async function handleUpdateTutor(
    tutor: ConfiguracionPlataforma,
    patch: Partial<{
      plan: PlanTutor;
      estado_cuenta: EstadoCuentaTutor;
      fecha_vencimiento: string | null;
    }>
  ) {
    setSavingTutorId(tutor.id);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("configuracion_plataforma")
        .update({
          ...patch,
          updated_at: new Date().toISOString(),
        })
        .eq("id", tutor.id)
        .select("*")
        .single();

      if (error) {
        setErrorMessage(`Error actualizando tutor: ${error.message}`);
        return;
      }

      if (data) {
        setTutores((prev) =>
          prev.map((item) => (item.id === tutor.id ? data : item))
        );
        setStatusMessage(
          `Cuenta de "${data.nombre_marca}" actualizada correctamente.`
        );
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Error guardando cambios."
      );
    } finally {
      setSavingTutorId(null);
    }
  }

  async function handleSaveFeedback(
    item: FeedbackTutor,
    nextEstado?: EstadoFeedback
  ) {
    setSavingFeedbackId(item.id);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const supabase = createClient();
      const respuesta = (draftResponses[item.id] ?? "").trim() || null;
      const estado = nextEstado ?? item.estado;

      const { data, error } = await supabase
        .from("feedback_tutores")
        .update({
          estado,
          respuesta_admin: respuesta,
        })
        .eq("id", item.id)
        .select("*")
        .single();

      if (error) {
        setErrorMessage(`Error actualizando reporte: ${error.message}`);
        return;
      }

      if (data) {
        setFeedbacks((prev) =>
          prev.map((f) => (f.id === item.id ? data : f))
        );
        setStatusMessage("Respuesta y estado del reporte guardados.");
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Error guardando reporte."
      );
    } finally {
      setSavingFeedbackId(null);
    }
  }

  async function handleCreateAviso(event: FormEvent) {
    event.preventDefault();
    if (!avisoTitulo.trim() || !avisoMensaje.trim()) {
      setErrorMessage("Completa el título y mensaje del aviso global.");
      return;
    }
    setIsCreatingAviso(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("avisos_globales")
        .insert({
          titulo: avisoTitulo.trim(),
          mensaje: avisoMensaje.trim(),
          activo: true,
        })
        .select("*")
        .single();

      if (error) {
        setErrorMessage(`Error publicando aviso: ${error.message}`);
        return;
      }

      if (data) {
        setAvisos((prev) => [data, ...prev]);
        setAvisoTitulo("");
        setAvisoMensaje("");
        setStatusMessage("Aviso global publicado y visible en /admin.");
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Error publicando aviso."
      );
    } finally {
      setIsCreatingAviso(false);
    }
  }

  async function handleToggleAviso(aviso: AvisoGlobal) {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("avisos_globales")
        .update({ activo: !aviso.activo })
        .eq("id", aviso.id)
        .select("*")
        .single();

      if (error) {
        setErrorMessage(`Error cambiando estado del aviso: ${error.message}`);
        return;
      }
      if (data) {
        setAvisos((prev) => prev.map((a) => (a.id === aviso.id ? data : a)));
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Error actualizando aviso."
      );
    }
  }

  async function handleDeleteAviso(avisoId: string) {
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("avisos_globales")
        .delete()
        .eq("id", avisoId);

      if (error) {
        setErrorMessage(`Error eliminando aviso: ${error.message}`);
        return;
      }
      setAvisos((prev) => prev.filter((a) => a.id !== avisoId));
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Error eliminando aviso."
      );
    }
  }

  if (isAuthorized === null || (isLoading && tutores.length === 0)) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-app-bg text-app-text">
        <p className="text-sm font-semibold text-slate-600">
          Verificando acceso de Superadmin...
        </p>
      </div>
    );
  }

  if (!isAuthorized) {
    return null;
  }

  return (
    <div className="min-h-[100dvh] bg-app-bg text-app-text">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-app-surface/95 backdrop-blur dark:border-slate-800">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 hover:bg-slate-100"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Panel Tutor</span>
            </Link>
            <div className="flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-white">
                <Crown className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold text-app-text">
                  Superadmin Total
                </h1>
                <p className="text-xs text-slate-600">
                  Control de suscripciones, auditoría global y soporte
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => void loadAllData()}
              disabled={isLoading}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
              />
              <span>Actualizar</span>
            </button>
          </div>
        </div>

        {/* Navegación de 4 pestañas */}
        <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 pb-3 sm:px-6">
          {[
            { id: "resumen" as const, label: "Resumen de Negocio", icon: BarChart3 },
            { id: "tutores" as const, label: `Gestión de Tutores (${tutores.length})`, icon: Users },
            { id: "auditoria" as const, label: `Auditoría Global (${simulacros.length})`, icon: Eye },
            { id: "buzon" as const, label: `Buzón y Avisos (${feedbacks.length})`, icon: Inbox },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl px-4 text-xs font-bold transition-colors ${
                  active
                    ? "bg-brand text-white shadow-xs"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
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

        {/* TAB 1: RESUMEN DE NEGOCIO */}
        {activeTab === "resumen" ? (
          <div className="space-y-6">
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Tutores Activos
                </p>
                <p className="mt-2 text-3xl font-extrabold text-slate-900">
                  {stats.tutoresActivosCount}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  De {tutores.length} cuentas registradas
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Plan Básico vs. Plan Pro
                </p>
                <p className="mt-2 text-3xl font-extrabold text-slate-900">
                  {stats.basicoCount}{" "}
                  <span className="text-base font-semibold text-slate-400">
                    /
                  </span>{" "}
                  <span className="text-amber-600">{stats.proCount}</span>
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Básico (S/ 20) · Pro (S/ 30)
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Ingreso Mensual Estimado
                </p>
                <p className="mt-2 font-mono text-3xl font-extrabold text-emerald-700">
                  S/ {stats.ingresoMensual}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Calculado sobre cuentas activas
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Próximas a vencer (&le; 5 días)
                </p>
                <p className="mt-2 text-3xl font-extrabold text-amber-600">
                  {stats.proximasAVencer.length}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Requieren seguimiento de cobro
                </p>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
                <h2 className="text-base font-bold text-slate-900">
                  Alerta de Cuentas Próximas a Vencer (&le; 5 días)
                </h2>
              </div>
              {stats.proximasAVencer.length === 0 ? (
                <p className="mt-3 text-sm text-slate-600">
                  No hay cuentas por vencer en los próximos 5 días.
                </p>
              ) : (
                <div className="mt-4 space-y-2.5">
                  {stats.proximasAVencer.map((tutor) => {
                    const days = getDaysUntilExpiration(
                      tutor.fecha_vencimiento
                    );
                    const whatsappText = encodeURIComponent(
                      `Hola ${tutor.nombre_marca}, te recordamos que tu suscripción (${tutor.plan.toUpperCase()}) vence el ${tutor.fecha_vencimiento}. ¿Deseas renovarla para mantener tu acceso activo?`
                    );
                    return (
                      <div
                        key={tutor.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 dark:border-amber-800 dark:bg-amber-950/30"
                      >
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {tutor.nombre_marca}{" "}
                            <span className="font-normal text-slate-600">
                              ({tutor.email_tutor ?? "Sin correo"})
                            </span>
                          </p>
                          <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                            Vence: {tutor.fecha_vencimiento} (
                            {days !== null && days < 0
                              ? `Vencida hace ${Math.abs(days)} día(s)`
                              : `En ${days} día(s)`}
                            )
                          </p>
                        </div>
                        <a
                          href={`https://wa.me/?text=${whatsappText}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          <MessageCircle className="h-4 w-4" />
                          <span>Cobrar / Escribir por WhatsApp</span>
                        </a>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        ) : null}

        {/* TAB 2: GESTIÓN DE TUTORES */}
        {activeTab === "tutores" ? (
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">
                Gestión de Tutores y Suscripciones
              </h2>
              <p className="text-xs text-slate-600">
                Cambia de Plan Básico a Pro, suspende o reactiva cuentas y
                actualiza fechas de vencimiento.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Tutor / Marca</th>
                    <th className="px-4 py-3 text-center">Simulacros</th>
                    <th className="px-4 py-3 text-center">Alumnos</th>
                    <th className="px-4 py-3">Plan</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3">Vencimiento</th>
                    <th className="px-4 py-3">Acción WhatsApp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {tutores.map((tutor) => {
                    const key = tutor.tutor_id ?? tutor.id;
                    const simCount =
                      stats.simulacrosPorTutor.get(key) ??
                      (tutor.id === "default"
                        ? stats.simulacrosPorTutor.get("default") ?? 0
                        : 0);
                    const alumCount =
                      stats.alumnosPorTutor.get(key) ??
                      (tutor.id === "default"
                        ? stats.alumnosPorTutor.get("default") ?? 0
                        : 0);
                    const isSaving = savingTutorId === tutor.id;
                    const whatsappText = encodeURIComponent(
                      `Hola ${tutor.nombre_marca} (${tutor.email_tutor ?? ""}), te escribimos de soporte de la Plataforma de Simulacros respecto a tu suscripción (${tutor.plan.toUpperCase()}).`
                    );

                    return (
                      <tr key={tutor.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <p className="font-bold text-slate-900">
                            {tutor.nombre_marca}
                          </p>
                          <p className="text-xs text-slate-500">
                            {tutor.email_tutor ?? "Sin correo registrado"}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-center font-mono font-bold text-slate-800">
                          {simCount}
                        </td>
                        <td className="px-4 py-3 text-center font-mono font-bold text-slate-800">
                          {alumCount}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            disabled={isSaving}
                            value={tutor.plan}
                            onChange={(e) =>
                              void handleUpdateTutor(tutor, {
                                plan: e.target.value as PlanTutor,
                              })
                            }
                            className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-800"
                          >
                            <option value="basico">Básico (S/ 20)</option>
                            <option value="pro">Pro (S/ 30)</option>
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() =>
                              void handleUpdateTutor(tutor, {
                                estado_cuenta:
                                  tutor.estado_cuenta === "activo"
                                    ? "suspendido"
                                    : "activo",
                              })
                            }
                            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 text-xs font-bold transition-colors ${
                              tutor.estado_cuenta === "activo"
                                ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                                : "bg-red-100 text-red-800 hover:bg-red-200"
                            }`}
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            <span>
                              {tutor.estado_cuenta === "activo"
                                ? "Activo"
                                : "Suspendido"}
                            </span>
                          </button>
                        </td>
                        <td className="px-4 py-3">
                          <input
                            type="date"
                            disabled={isSaving}
                            value={
                              tutor.fecha_vencimiento
                                ? tutor.fecha_vencimiento.slice(0, 10)
                                : ""
                            }
                            onChange={(e) =>
                              void handleUpdateTutor(tutor, {
                                fecha_vencimiento: e.target.value || null,
                              })
                            }
                            className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-800"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <a
                            href={`https://wa.me/?text=${whatsappText}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            <span>Cobrar / Escribir</span>
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {/* TAB 3: AUDITORÍA GLOBAL */}
        {activeTab === "auditoria" ? (
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">
                Auditoría Global de Simulacros ({simulacros.length})
              </h2>
              <p className="text-xs text-slate-600">
                Inspecciona preguntas o resultados de cualquier simulacro creado
                por los tutores.
              </p>
            </div>

            <div className="divide-y divide-slate-200">
              {simulacros.length === 0 ? (
                <p className="p-6 text-center text-sm text-slate-600">
                  No hay simulacros registrados todavía.
                </p>
              ) : (
                simulacros.map((sim) => {
                  const tutorOwner = sim.tutor_id
                    ? stats.tutorById.get(sim.tutor_id)
                    : null;
                  const alumnosCount =
                    stats.entregasPorSimulacro.get(sim.id) ?? 0;

                  return (
                    <div
                      key={sim.id}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-bold text-brand-soft-text">
                            {tutorOwner?.nombre_marca ?? "Tutor principal"}
                          </span>
                          {tutorOwner?.email_tutor ? (
                            <span className="text-xs text-slate-500">
                              {tutorOwner.email_tutor}
                            </span>
                          ) : null}
                          {sim.area ? (
                            <span className="inline-flex w-fit items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                              {sim.area}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1.5 font-bold text-slate-900 break-words">
                          {sim.titulo}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Slug: <span className="font-mono">{sim.slug}</span> ·{" "}
                          {alumnosCount} alumno(s) evaluados
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/admin/editar/${sim.id}`}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-brand-border bg-brand-soft px-3.5 text-xs font-bold text-brand-soft-text hover:opacity-90"
                        >
                          <FileEdit className="h-3.5 w-3.5" />
                          <span>Ver / Editar preguntas</span>
                        </Link>
                        <Link
                          href={`/admin/resultados/${sim.id}`}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-bold text-white hover:bg-slate-800"
                        >
                          <BarChart3 className="h-3.5 w-3.5" />
                          <span>Ver resultados</span>
                        </Link>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        ) : null}

        {/* TAB 4: BUZÓN Y AVISOS GLOBALES */}
        {activeTab === "buzon" ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Columna izquierda: Avisos Globales */}
            <section className="space-y-4 lg:col-span-1">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center gap-2">
                  <Megaphone className="h-5 w-5 text-brand" />
                  <h2 className="text-base font-bold text-slate-900">
                    Publicar Aviso Global
                  </h2>
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Aparecerá como banner informativo en el `/admin` de todos los
                  tutores.
                </p>

                <form
                  onSubmit={(e) => void handleCreateAviso(e)}
                  className="mt-4 space-y-3"
                >
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Título del aviso
                    </label>
                    <input
                      type="text"
                      required
                      value={avisoTitulo}
                      onChange={(e) => setAvisoTitulo(e.target.value)}
                      placeholder="Ej: Nueva actualización disponible"
                      className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Mensaje
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={avisoMensaje}
                      onChange={(e) => setAvisoMensaje(e.target.value)}
                      placeholder="Escribe el comunicado para los tutores..."
                      className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isCreatingAviso}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-bold text-white hover:bg-brand-hover disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    <span>
                      {isCreatingAviso ? "Publicando..." : "Publicar Aviso"}
                    </span>
                  </button>
                </form>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                <h3 className="text-sm font-bold text-slate-900">
                  Avisos publicados ({avisos.length})
                </h3>
                {avisos.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No hay avisos globales publicados.
                  </p>
                ) : (
                  avisos.map((aviso) => (
                    <div
                      key={aviso.id}
                      className="rounded-xl border border-slate-200 p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-bold text-slate-900">
                          {aviso.titulo}
                        </p>
                        <button
                          type="button"
                          onClick={() => void handleDeleteAviso(aviso.id)}
                          className="text-red-600 hover:text-red-800"
                          title="Eliminar aviso"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="text-xs text-slate-600 break-words">
                        {aviso.mensaje}
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleToggleAviso(aviso)}
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          aviso.activo
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {aviso.activo ? "Activo (visible)" : "Inactivo"}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Columna derecha: Buzón de Tutores */}
            <section className="space-y-3 lg:col-span-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-base font-bold text-slate-900">
                  Reportes, Quejas y Sugerencias ({feedbacks.length})
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Responde a los tutores y actualiza el estado de cada solicitud.
                </p>

                <div className="mt-4 space-y-4">
                  {feedbacks.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No hay mensajes en el buzón todavía.
                    </p>
                  ) : (
                    feedbacks.map((item) => (
                      <article
                        key={item.id}
                        className="rounded-xl border border-slate-200 p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-bold text-brand-soft-text">
                              {item.categoria}
                            </span>
                            <span className="text-xs font-bold text-slate-800">
                              {item.nombre_marca ?? "Tutor"} (
                              {item.email_tutor ?? "sin correo"})
                            </span>
                          </div>
                          <select
                            disabled={savingFeedbackId === item.id}
                            value={item.estado}
                            onChange={(e) =>
                              void handleSaveFeedback(
                                item,
                                e.target.value as EstadoFeedback
                              )
                            }
                            className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-800"
                          >
                            {ESTADOS_FEEDBACK.map((est) => (
                              <option key={est} value={est}>
                                {est}
                              </option>
                            ))}
                          </select>
                        </div>

                        <p className="text-sm text-slate-800 whitespace-pre-wrap break-words">
                          {item.mensaje}
                        </p>

                        <div className="flex flex-col gap-2 sm:flex-row">
                          <input
                            type="text"
                            value={draftResponses[item.id] ?? ""}
                            onChange={(e) =>
                              setDraftResponses((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            placeholder="Escribe una respuesta para el tutor..."
                            className="min-h-[42px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
                          />
                          <button
                            type="button"
                            disabled={savingFeedbackId === item.id}
                            onClick={() => void handleSaveFeedback(item)}
                            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                          >
                            <Send className="h-3.5 w-3.5" />
                            <span>
                              {savingFeedbackId === item.id
                                ? "Guardando..."
                                : "Guardar respuesta"}
                            </span>
                          </button>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </div>
            </section>
          </div>
        ) : null}
      </main>
    </div>
  );
}
