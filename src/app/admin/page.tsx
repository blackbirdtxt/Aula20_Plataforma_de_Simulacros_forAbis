"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  LogOut,
  Megaphone,
  Plus,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { usePlatformConfig } from "@/components/shared/PlatformConfigProvider";
import { LogoutOverlay } from "@/components/shared/LogoutOverlay";
import { BeeMark } from "@/components/ui/BeeMark";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { WhatsappSupportButton } from "@/components/shared/WhatsappSupportButton";
import { ToastStack, type ToastItem, type ToastTone } from "@/components/ui/ToastPopover";
import { DemoSandboxModal } from "@/components/admin/DemoSpotlightTour";
import { isDemoUser } from "@/lib/demoMode";
import {
  resetLogoutTransitionState,
  setLogoutOverlayActive,
} from "@/lib/authTransition";
import { DashboardKpiStrip } from "@/components/admin/dashboard/DashboardKpiStrip";
import {
  CreateFolderModal,
  DeleteFolderModal,
  FolderStatusOverlay,
} from "@/components/admin/dashboard/FolderModals";
import { FolderFilterBar } from "@/components/admin/dashboard/FolderFilterBar";
import { SimulacroCard } from "@/components/admin/dashboard/SimulacroCard";
import {
  FOLDER_COLORS,
  getEntregasCount,
  getSimulacroStatus,
  toLocalDateKey,
  toLocalDateTimeInputValue,
  type SimulacroWithStats,
} from "@/components/admin/dashboard/dashboardUtils";
import { ensureTutorConfigRow } from "@/lib/platformConfig";
import { BRAND_STUDIOS } from "@/lib/brand";
import { createClient } from "@/lib/supabase/client";
import type { AvisoGlobal, CarpetaSimulacro, Simulacro } from "@/types/database";

const LOAD_TIMEOUT_MS = 8000;
const CONNECTION_RETRY_DELAY_MS = 3000;

function withTimeout<T>(promise: PromiseLike<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(
        new Error("Tiempo de espera agotado al contactar con el servidor.")
      );
    }, ms);
    Promise.resolve(promise).then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const { config, refreshConfig } = usePlatformConfig();
  const [simulacros, setSimulacros] = useState<SimulacroWithStats[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedInviteId, setCopiedInviteId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(0);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFechaInicio, setEditFechaInicio] = useState("");
  const [editDuracion, setEditDuracion] = useState("180");
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isDeletingId, setIsDeletingId] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [avisosActivos, setAvisosActivos] = useState<AvisoGlobal[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [showDemoSandboxNotice, setShowDemoSandboxNotice] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((message: string, tone: ToastTone = "success") => {
    setToasts((prev) => [
      ...prev.slice(-2),
      { id: Date.now() + Math.random(), message, tone },
    ]);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Carpetas estilo Classroom
  const [carpetas, setCarpetas] = useState<CarpetaSimulacro[]>([]);
  const [selectedFolderFilter, setSelectedFolderFilter] =
    useState<string>("all");
  const [showCreateFolderModal, setShowCreateFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderColor, setNewFolderColor] = useState(FOLDER_COLORS[0].value);
  const [folderToDelete, setFolderToDelete] =
    useState<CarpetaSimulacro | null>(null);
  const [folderActionStatus, setFolderActionStatus] = useState<{
    message: string;
  } | null>(null);
  const [movingFolderSimId, setMovingFolderSimId] = useState<string | null>(
    null
  );

  // Indexador instantáneo en memoria
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSalonFilter, setSelectedSalonFilter] = useState("all");
  const [selectedDateFilter, setSelectedDateFilter] = useState("");

  const superadminEmail =
    process.env.NEXT_PUBLIC_SUPERADMIN_EMAIL?.trim().toLowerCase() ?? "";
  const isSuperadmin = Boolean(
    superadminEmail && userEmail && userEmail.toLowerCase() === superadminEmail
  );

  const loadSimulacros = useCallback(async (silent = false) => {
    if (!silent) {
      setIsLoading(true);
    }
    setLoadError(null);
    setErrorMessage(null);
    try {
      const supabase = createClient();

      const authResult = await withTimeout(
        supabase.auth.getUser(),
        LOAD_TIMEOUT_MS
      );

      if (authResult.error) {
        const raw = authResult.error.message?.toLowerCase() ?? "";
        const isSessionError =
          raw.includes("jwt") ||
          raw.includes("refresh") ||
          raw.includes("expired") ||
          raw.includes("session") ||
          authResult.error.status === 401;
        setLoadError(
          isSessionError
            ? "Tu sesión expiró o no pudo validarse. Vuelve a iniciar sesión para continuar."
            : `No se pudo verificar tu sesión: ${authResult.error.message}`
        );
        return;
      }

      const user = authResult.data.user;

      setUserId(user?.id ?? null);
      setUserEmail(user?.email ?? null);
      setIsDemo(isDemoUser(user));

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

      const carpetasPromise = user?.id
        ? supabase
            .from("carpetas_simulacros")
            .select("*")
            .eq("tutor_id", user.id)
            .order("nombre", { ascending: true })
        : Promise.resolve({ data: [] as CarpetaSimulacro[], error: null });

      const [simulacrosRes, avisosRes, carpetasRes] = await withTimeout(
        Promise.all([
          query,
          supabase
            .from("avisos_globales")
            .select("*")
            .eq("activo", true)
            .order("created_at", { ascending: false }),
          carpetasPromise,
        ]),
        LOAD_TIMEOUT_MS
      );

      const firstError =
        simulacrosRes.error || avisosRes.error || carpetasRes.error;

      if (firstError) {
        setLoadError(
          `No pudimos cargar tus simulacros y carpetas: ${firstError.message}`
        );
        return;
      }

      setSimulacros(simulacrosRes.data ?? []);
      setAvisosActivos(avisosRes.data ?? []);
      setCarpetas(carpetasRes.data ?? []);
      setNowMs(Date.now());
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Error de conexión con Supabase.";
      setLoadError(msg);
    } finally {
      if (!silent) {
        setIsLoading(false);
      }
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

  // Reintento automático cuando falla la conexión con Supabase
  useEffect(() => {
    if (!loadError) return;
    const retryTimer = window.setTimeout(() => {
      void loadSimulacros(true);
    }, CONNECTION_RETRY_DELAY_MS);
    return () => window.clearTimeout(retryTimer);
  }, [loadError, loadSimulacros]);

  // Suscripción Realtime a entregas_alumnos y simulacros
  useEffect(() => {
    const supabase = createClient();
    let refreshTimer: number | null = null;

    const scheduleRefresh = () => {
      if (refreshTimer !== null) {
        window.clearTimeout(refreshTimer);
      }
      refreshTimer = window.setTimeout(() => {
        void loadSimulacros(true);
      }, 400);
    };

    const channel = supabase
      .channel("admin-dashboard-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "simulacros" },
        scheduleRefresh
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "entregas_alumnos" },
        scheduleRefresh
      )
      .subscribe();

    return () => {
      if (refreshTimer !== null) {
        window.clearTimeout(refreshTimer);
      }
      void supabase.removeChannel(channel);
    };
  }, [loadSimulacros]);

  async function handleCopyLink(simulacro: Simulacro) {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const directUrl = `${origin}/simulacro/${simulacro.slug}`;
    try {
      await navigator.clipboard.writeText(directUrl);
      setCopiedId(simulacro.id);
      pushToast("Enlace de AbiBee Eval copiado al portapapeles.", "success");
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === simulacro.id ? null : prev));
      }, 2200);
    } catch {
      pushToast(
        `No se pudo copiar automáticamente. Enlace: ${directUrl}`,
        "error"
      );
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
      pushToast(
        "Invitación de WhatsApp copiada. Pégala en tu grupo de alumnos.",
        "success"
      );
      window.setTimeout(() => {
        setCopiedInviteId((prev) => (prev === simulacro.id ? null : prev));
      }, 2500);
    } catch {
      pushToast(
        `No se pudo copiar automáticamente. Enlace: ${directUrl}`,
        "error"
      );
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
      pushToast("Ingresa una fecha y hora de inicio válidas.", "error");
      return;
    }
    if (!Number.isFinite(parsedDuration) || parsedDuration < 1) {
      setErrorMessage("La duración debe ser al menos 1 minuto.");
      pushToast("La duración debe ser al menos 1 minuto.", "error");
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
        pushToast("No se pudo actualizar el horario.", "error");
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
        pushToast("Horario del simulacro actualizado con éxito.", "success");
      }
      setEditingId(null);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Error guardando cambios.";
      setErrorMessage(msg);
      pushToast("No se pudo actualizar el horario.", "error");
    } finally {
      setIsSavingEdit(false);
    }
  }

  async function handleDeleteSimulacro(simulacroId: string) {
    // Protección Sandbox en modo Demo: nada se borra permanentemente.
    if (isDemo) {
      setConfirmDeleteId(null);
      setShowDemoSandboxNotice(true);
      return;
    }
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

  function handleSignOut() {
    setLogoutOverlayActive(true);
    setIsLoggingOut(true);
  }

  async function handleCreateFolder(event: React.FormEvent) {
    event.preventDefault();
    const trimmedName = newFolderName.trim();
    if (!trimmedName) {
      setErrorMessage("Ingresa un nombre para la carpeta.");
      return;
    }
    if (!userId) {
      setErrorMessage("No se detectó la sesión del tutor.");
      return;
    }

    setShowCreateFolderModal(false);
    setErrorMessage(null);
    setFolderActionStatus({ message: `Creando carpeta ${trimmedName}...` });
    const startedAt = Date.now();

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("carpetas_simulacros")
        .insert({
          tutor_id: userId,
          nombre: trimmedName,
          color: newFolderColor,
        })
        .select("*")
        .single();

      const elapsed = Date.now() - startedAt;
      if (elapsed < 720) {
        await new Promise((resolve) => setTimeout(resolve, 720 - elapsed));
      }

      if (error) {
        setErrorMessage(`No se pudo crear la carpeta: ${error.message}`);
        return;
      }

      if (data) {
        setCarpetas((prev) =>
          [...prev, data].sort((a, b) => a.nombre.localeCompare(b.nombre))
        );
        setSelectedFolderFilter(data.id);
        pushToast(`Carpeta "${data.nombre}" creada con éxito.`, "success");
      }
      setNewFolderName("");
      setNewFolderColor(FOLDER_COLORS[0].value);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Error creando carpeta."
      );
      pushToast("No se pudo crear la carpeta.", "error");
    } finally {
      setFolderActionStatus(null);
    }
  }

  async function handleConfirmDeleteFolder() {
    if (!folderToDelete) return;
    const targetFolder = folderToDelete;
    setFolderToDelete(null);
    setErrorMessage(null);
    setFolderActionStatus({
      message: `Eliminando carpeta ${targetFolder.nombre}...`,
    });
    const startedAt = Date.now();

    try {
      const supabase = createClient();
      await supabase
        .from("simulacros")
        .update({ carpeta_id: null })
        .eq("carpeta_id", targetFolder.id);

      const { error } = await supabase
        .from("carpetas_simulacros")
        .delete()
        .eq("id", targetFolder.id);

      const elapsed = Date.now() - startedAt;
      if (elapsed < 720) {
        await new Promise((resolve) => setTimeout(resolve, 720 - elapsed));
      }

      if (error) {
        setErrorMessage(`No se pudo eliminar la carpeta: ${error.message}`);
        return;
      }

      setCarpetas((prev) => prev.filter((c) => c.id !== targetFolder.id));
      setSimulacros((prev) =>
        prev.map((s) =>
          s.carpeta_id === targetFolder.id ? { ...s, carpeta_id: null } : s
        )
      );
      if (selectedFolderFilter === targetFolder.id) {
        setSelectedFolderFilter("all");
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Error eliminando carpeta."
      );
    } finally {
      setFolderActionStatus(null);
    }
  }

  async function handleMoveSimulacroToFolder(
    simulacroId: string,
    nextCarpetaId: string
  ) {
    const normalizedFolderId = nextCarpetaId || null;
    setMovingFolderSimId(simulacroId);
    setErrorMessage(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("simulacros")
        .update({ carpeta_id: normalizedFolderId })
        .eq("id", simulacroId);

      if (error) {
        setErrorMessage(
          `No se pudo mover el simulacro de carpeta: ${error.message}`
        );
        return;
      }

      setSimulacros((prev) =>
        prev.map((s) =>
          s.id === simulacroId ? { ...s, carpeta_id: normalizedFolderId } : s
        )
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Error moviendo simulacro."
      );
    } finally {
      setMovingFolderSimId(null);
    }
  }

  function handleOpenCreateFolder() {
    setNewFolderName("");
    setNewFolderColor(FOLDER_COLORS[0].value);
    setShowCreateFolderModal(true);
  }

  function handleClearFilters() {
    setSelectedFolderFilter("all");
    setSearchQuery("");
    setSelectedSalonFilter("all");
    setSelectedDateFilter("");
  }

  const folderMap = useMemo(() => {
    const map = new Map<string, CarpetaSimulacro>();
    for (const c of carpetas) {
      map.set(c.id, c);
    }
    return map;
  }, [carpetas]);

  const folderCounts = useMemo(() => {
    const counts = new Map<string, number>();
    let sinCarpeta = 0;
    for (const s of simulacros) {
      if (s.carpeta_id && folderMap.has(s.carpeta_id)) {
        counts.set(s.carpeta_id, (counts.get(s.carpeta_id) ?? 0) + 1);
      } else {
        sinCarpeta += 1;
      }
    }
    return { counts, sinCarpeta };
  }, [simulacros, folderMap]);

  const availableSalones = useMemo(() => {
    const set = new Set<string>();
    for (const s of simulacros) {
      const trimmed = s.salon?.trim();
      if (trimmed) set.add(trimmed);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [simulacros]);

  const hasActiveFilters = Boolean(
    selectedFolderFilter !== "all" ||
      searchQuery.trim() ||
      selectedSalonFilter !== "all" ||
      selectedDateFilter
  );

  const filteredSimulacros = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return simulacros.filter((s) => {
      const validFolderId =
        s.carpeta_id && folderMap.has(s.carpeta_id) ? s.carpeta_id : null;

      if (selectedFolderFilter === "none" && validFolderId !== null) {
        return false;
      }
      if (
        selectedFolderFilter !== "all" &&
        selectedFolderFilter !== "none" &&
        validFolderId !== selectedFolderFilter
      ) {
        return false;
      }

      if (selectedSalonFilter !== "all") {
        if ((s.salon?.trim() ?? "") !== selectedSalonFilter) return false;
      }

      if (selectedDateFilter) {
        if (toLocalDateKey(s.fecha_inicio) !== selectedDateFilter) return false;
      }

      if (q) {
        const folderName = validFolderId
          ? (folderMap.get(validFolderId)?.nombre.toLowerCase() ?? "")
          : "";
        const titleMatch = s.titulo.toLowerCase().includes(q);
        const salonMatch = (s.salon ?? "").toLowerCase().includes(q);
        const folderMatch = folderName.includes(q);
        if (!titleMatch && !salonMatch && !folderMatch) return false;
      }

      return true;
    });
  }, [
    simulacros,
    folderMap,
    selectedFolderFilter,
    selectedSalonFilter,
    selectedDateFilter,
    searchQuery,
  ]);

  // Anclas estables para el Tour Guiado (elementos reales del dashboard).
  const firstVisibleCardId = filteredSimulacros[0]?.id ?? null;

  const resultsAnchorId = useMemo(() => {
    const withEntregas = simulacros.find((s) => getEntregasCount(s) > 0);
    return (withEntregas ?? simulacros[0])?.id ?? null;
  }, [simulacros]);

  const copyAnchorId = useMemo(() => {
    const activeOrScheduled = simulacros.find(
      (s) =>
        getSimulacroStatus(
          s.fecha_inicio,
          s.duracion_minutos,
          nowMs,
          s.modalidad
        ) !== "FINALIZADO"
    );
    return (activeOrScheduled ?? simulacros[0])?.id ?? null;
  }, [simulacros, nowMs]);

  const kpiSummary = useMemo(() => {
    let activosYProgramados = 0;
    let enCursoCount = 0;
    let totalEvaluaciones = 0;

    for (const s of simulacros) {
      const status = getSimulacroStatus(
        s.fecha_inicio,
        s.duracion_minutos,
        nowMs,
        s.modalidad
      );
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
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-100 to-violet-100 ring-1 ring-amber-200/70 dark:from-amber-500/15 dark:to-violet-500/15 dark:ring-amber-500/20">
                <BeeMark className="h-7 w-7" />
              </div>
              <span className="text-base font-bold text-app-text">
                {BRAND_STUDIOS}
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

        <main className="gpu-smooth animate-page-enter mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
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
        <LogoutOverlay
          open={isLoggingOut}
          onFinished={() => {
            setIsLoggingOut(false);
            resetLogoutTransitionState();
            router.replace("/login");
            router.refresh();
          }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-app-bg text-app-text">
      <main className="gpu-smooth animate-page-enter mx-auto max-w-6xl px-4 py-6 pb-16 sm:px-6">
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
              className="btn-tactile inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:opacity-85 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <RefreshCw
                className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
              />
              <span>Actualizar</span>
            </button>
            <Link
              href="/admin/crear"
              data-tour="new-simulacro-btn"
              className="btn-tactile inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-bold text-white hover:bg-brand-hover"
            >
              <Plus className="h-4 w-4" />
              <span>Nuevo Simulacro</span>
            </Link>
          </div>
        </header>

        <DashboardKpiStrip
          totalSimulacros={kpiSummary.totalSimulacros}
          activosYProgramados={kpiSummary.activosYProgramados}
          enCursoCount={kpiSummary.enCursoCount}
          totalEvaluaciones={kpiSummary.totalEvaluaciones}
        />

        {loadError ? (
          <div
            role="alert"
            className="mb-5 flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100 sm:flex-row sm:items-start"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-300" />
            <div className="min-w-0 flex-1">
              <p className="font-bold">Problema de conexión con el servidor</p>
              <p className="mt-0.5 break-words">{loadError}</p>
              <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                Reintentando automáticamente en 3 segundos...
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadSimulacros()}
              disabled={isLoading}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-amber-400 bg-white px-4 text-sm font-bold text-amber-900 transition-opacity hover:bg-amber-100 disabled:opacity-50 dark:border-amber-700 dark:bg-amber-900/40 dark:text-amber-100"
            >
              <RefreshCw
                className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
              />
              <span>Reintentar conexión</span>
            </button>
          </div>
        ) : null}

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
          loadError ? null : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center shadow-xs dark:border-slate-700 dark:bg-slate-900">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand">
              <BeeMark className="h-10 w-10" animatedWings />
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
              className="mt-6 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-bold text-white transition-[background-color,transform] duration-150 hover:bg-brand-hover active:scale-[0.98]"
            >
              <Plus className="h-4 w-4" />
              <span>Crear Primer Simulacro</span>
            </Link>
          </div>
          )
        ) : (
          <div className="render-isolate space-y-4">
            <FolderFilterBar
              carpetas={carpetas}
              folderCounts={folderCounts}
              simulacrosCount={simulacros.length}
              selectedFolderFilter={selectedFolderFilter}
              onSelectFolder={setSelectedFolderFilter}
              onRequestDeleteFolder={setFolderToDelete}
              onOpenCreateFolder={handleOpenCreateFolder}
              searchQuery={searchQuery}
              onChangeSearchQuery={setSearchQuery}
              selectedSalonFilter={selectedSalonFilter}
              onChangeSalonFilter={setSelectedSalonFilter}
              availableSalones={availableSalones}
              selectedDateFilter={selectedDateFilter}
              onChangeDateFilter={setSelectedDateFilter}
              hasActiveFilters={hasActiveFilters}
              filteredCount={filteredSimulacros.length}
              onClearFilters={handleClearFilters}
            />

            {filteredSimulacros.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center dark:border-slate-700 dark:bg-slate-900">
                <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  No se encontraron simulacros con los filtros actuales.
                </p>
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-bold text-white hover:bg-brand-hover"
                >
                  Limpiar filtros
                </button>
              </div>
            ) : (
              filteredSimulacros.map((simulacro) => {
                const assignedFolder = simulacro.carpeta_id
                  ? folderMap.get(simulacro.carpeta_id)
                  : undefined;
                return (
                  <SimulacroCard
                    key={simulacro.id}
                    simulacro={simulacro}
                    nowMs={nowMs}
                    assignedFolder={assignedFolder}
                    carpetas={carpetas}
                    isEditing={editingId === simulacro.id}
                    editFechaInicio={editFechaInicio}
                    editDuracion={editDuracion}
                    isSavingEdit={isSavingEdit}
                    isConfirmingDelete={confirmDeleteId === simulacro.id}
                    isDeleting={isDeletingId === simulacro.id}
                    isCopied={copiedId === simulacro.id}
                    isInviteCopied={copiedInviteId === simulacro.id}
                    isMoving={movingFolderSimId === simulacro.id}
                    isFirstCard={simulacro.id === firstVisibleCardId}
                    isResultsAnchor={simulacro.id === resultsAnchorId}
                    isCopyAnchor={simulacro.id === copyAnchorId}
                    onCopyLink={handleCopyLink}
                    onCopyWhatsappInvite={handleCopyWhatsappInvite}
                    onStartQuickEdit={startQuickEdit}
                    onCancelQuickEdit={() => setEditingId(null)}
                    onChangeEditFechaInicio={setEditFechaInicio}
                    onChangeEditDuracion={setEditDuracion}
                    onSaveQuickEdit={handleSaveQuickEdit}
                    onRequestDelete={setConfirmDeleteId}
                    onCancelDelete={() => setConfirmDeleteId(null)}
                    onConfirmDelete={handleDeleteSimulacro}
                    onMoveToFolder={handleMoveSimulacroToFolder}
                  />
                );
              })
            )}
          </div>
        )}
      </main>

      <CreateFolderModal
        open={showCreateFolderModal}
        folderName={newFolderName}
        onChangeFolderName={setNewFolderName}
        color={newFolderColor}
        onChangeColor={setNewFolderColor}
        onSubmit={handleCreateFolder}
        onClose={() => setShowCreateFolderModal(false)}
      />

      <DeleteFolderModal
        folder={folderToDelete}
        onCancel={() => setFolderToDelete(null)}
        onConfirm={() => void handleConfirmDeleteFolder()}
      />

      <FolderStatusOverlay message={folderActionStatus?.message ?? null} />

      <DemoSandboxModal
        open={showDemoSandboxNotice}
        onClose={() => setShowDemoSandboxNotice(false)}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />

      <LogoutOverlay
        open={isLoggingOut}
        onFinished={() => {
          setIsLoggingOut(false);
          resetLogoutTransitionState();
          router.replace("/login");
          router.refresh();
        }}
      />
    </div>
  );
}
