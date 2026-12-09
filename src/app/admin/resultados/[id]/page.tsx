"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowDownUp,
  ArrowLeft,
  Award,
  BarChart2,
  Calculator,
  CheckCircle2,
  Crown,
  Eye,
  FileEdit,
  FileSpreadsheet,
  FileText,
  Lock,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
  Users,
} from "lucide-react";
import { StudentDetailModal } from "@/components/admin/StudentDetailModal";
import {
  classifyCoursePercentage,
  getCourseLevelMeta,
  StudentDiagnosisModal,
} from "@/components/admin/StudentDiagnosisModal";
import { usePlatformConfig } from "@/components/shared/PlatformConfigProvider";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import {
  exportResultsToExcel,
  exportResultsToPdf,
  rankEntregas,
} from "@/lib/exportUtils";
import {
  calculateExamScore,
  calculateUnacPenalty,
  extractUnacScoresFromEntrega,
  isActitudinalQuestion,
  isUnacMultiBloqueSimulacro,
  type UnacMultiBloqueScores,
} from "@/lib/scoreCalculator";
import { createClient } from "@/lib/supabase/client";
import type {
  Bloque,
  EntregaAlumno,
  Pregunta,
  Simulacro,
} from "@/types/database";

type SortKey =
  | "puesto"
  | "nombre"
  | "puntaje"
  | "bloque1"
  | "bloque2"
  | "bloque3"
  | "buenas"
  | "malas"
  | "blancos"
  | "reinicios";

type SortDirection = "asc" | "desc";

type EditableBlockWeights = {
  id: string;
  nombre: string;
  puntos_favor: number;
  puntos_contra: number;
  puntos_blanco: number;
  penalidad_unac: boolean;
};

function AdminResultadosContent() {
  const params = useParams<{ id: string }>();
  const simulacroId = typeof params?.id === "string" ? params.id : "";
  const { config } = usePlatformConfig();

  const [simulacro, setSimulacro] = useState<Simulacro | null>(null);
  const [bloques, setBloques] = useState<Bloque[]>([]);
  const [preguntas, setPreguntas] = useState<Pregunta[]>([]);
  const [entregas, setEntregas] = useState<EntregaAlumno[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isRecalculating, setIsRecalculating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("puesto");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");

  const [selectedEntregaId, setSelectedEntregaId] = useState<string | null>(
    null
  );
  const [diagnosisEntregaId, setDiagnosisEntregaId] = useState<string | null>(
    null
  );

  const [showWeightEditor, setShowWeightEditor] = useState(false);
  const [editableWeights, setEditableWeights] = useState<
    EditableBlockWeights[]
  >([]);

  const [confirmDeleteEntregaId, setConfirmDeleteEntregaId] = useState<
    string | null
  >(null);
  const [deletingEntregaId, setDeletingEntregaId] = useState<string | null>(
    null
  );
  const [showClearAllModal, setShowClearAllModal] = useState(false);
  const [isClearingAll, setIsClearingAll] = useState(false);

  const loadResultados = useCallback(async () => {
    if (!simulacroId) {
      setErrorMessage("Identificador de simulacro no válido.");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const supabase = createClient();

      const { data: simData, error: simError } = await supabase
        .from("simulacros")
        .select("*")
        .eq("id", simulacroId)
        .maybeSingle();

      if (simError) {
        setErrorMessage(`Error cargando simulacro: ${simError.message}`);
        return;
      }
      if (!simData) {
        setErrorMessage("No se encontró el simulacro solicitado.");
        return;
      }

      const [
        { data: bloquesData, error: bloquesError },
        { data: preguntasData, error: preguntasError },
        { data: entregasData, error: entregasError },
      ] = await Promise.all([
        supabase
          .from("bloques")
          .select("*")
          .eq("simulacro_id", simulacroId)
          .order("orden", { ascending: true }),
        supabase
          .from("preguntas")
          .select("*")
          .eq("simulacro_id", simulacroId)
          .order("numero_pregunta", { ascending: true }),
        supabase
          .from("entregas_alumnos")
          .select("*")
          .eq("simulacro_id", simulacroId)
          .order("puntaje_total", { ascending: false }),
      ]);

      if (bloquesError) {
        setErrorMessage(`Error cargando bloques: ${bloquesError.message}`);
        return;
      }
      if (preguntasError) {
        setErrorMessage(`Error cargando preguntas: ${preguntasError.message}`);
        return;
      }
      if (entregasError) {
        setErrorMessage(`Error cargando entregas: ${entregasError.message}`);
        return;
      }

      const loadedBloques = bloquesData ?? [];
      setSimulacro(simData);
      setBloques(loadedBloques);
      setPreguntas(preguntasData ?? []);
      setEntregas(entregasData ?? []);
      setEditableWeights(
        loadedBloques.map((b) => {
          const favor = Number(b.puntos_favor);
          const contra = Number(b.puntos_contra);
          return {
            id: b.id,
            nombre: b.nombre,
            puntos_favor: favor,
            puntos_contra: contra,
            puntos_blanco: Number(b.puntos_blanco),
            penalidad_unac:
              favor > 0 &&
              Math.abs(contra - calculateUnacPenalty(favor)) <= 0.002,
          };
        })
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Error de conexión con Supabase.";
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }, [simulacroId]);

  useEffect(() => {
    const initTimer = window.setTimeout(() => {
      void loadResultados();
    }, 0);
    return () => window.clearTimeout(initTimer);
  }, [loadResultados]);

  // Suscripción Realtime a entregas_alumnos y simulacros
  useEffect(() => {
    if (!simulacroId) return;
    const supabase = createClient();

    const channel = supabase
      .channel(`admin-resultados-live-${simulacroId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "entregas_alumnos",
          filter: `simulacro_id=eq.${simulacroId}`,
        },
        (payload) => {
          const inserted = payload.new as EntregaAlumno;
          if (!inserted?.id) return;
          setEntregas((prev) => {
            if (prev.some((e) => e.id === inserted.id)) {
              return prev.map((e) => (e.id === inserted.id ? inserted : e));
            }
            return [inserted, ...prev];
          });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "entregas_alumnos",
          filter: `simulacro_id=eq.${simulacroId}`,
        },
        (payload) => {
          const updated = payload.new as EntregaAlumno;
          if (!updated?.id) return;
          setEntregas((prev) =>
            prev.map((e) => (e.id === updated.id ? updated : e))
          );
        }
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "entregas_alumnos",
          filter: `simulacro_id=eq.${simulacroId}`,
        },
        (payload) => {
          const deletedId = (payload.old as { id?: string } | null)?.id;
          if (!deletedId) return;
          setEntregas((prev) => prev.filter((e) => e.id !== deletedId));
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "simulacros",
          filter: `id=eq.${simulacroId}`,
        },
        (payload) => {
          const updatedSim = payload.new as Simulacro;
          if (updatedSim?.id) {
            setSimulacro(updatedSim);
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [simulacroId]);

  const rankedList = useMemo(() => rankEntregas(entregas), [entregas]);

  const isMultiBloque = useMemo(
    () => isUnacMultiBloqueSimulacro(preguntas, entregas),
    [preguntas, entregas]
  );

  const unacScoresById = useMemo(() => {
    const map = new Map<string, UnacMultiBloqueScores>();
    if (!isMultiBloque) return map;
    for (const entrega of entregas) {
      const extracted = extractUnacScoresFromEntrega(entrega);
      if (extracted) {
        map.set(entrega.id, extracted);
      } else {
        const computed = calculateExamScore({
          bloques,
          preguntas,
          respuestas: entrega.respuestas ?? {},
        });
        map.set(entrega.id, {
          puntaje_bloque_1:
            computed.puntaje_bloque_1 ?? Number(entrega.puntaje_total),
          puntaje_bloque_2: computed.puntaje_bloque_2 ?? 0,
          puntaje_bloque_3: computed.puntaje_bloque_3 ?? 0,
        });
      }
    }
    return map;
  }, [isMultiBloque, entregas, bloques, preguntas]);

  const kpis = useMemo(() => {
    const totalEntregados = entregas.length;
    if (totalEntregados === 0) {
      return {
        totalEntregados: 0,
        promedio: 0,
        maxima: 0,
        totalReinicios: 0,
        alumnosConAlerta: 0,
      };
    }

    const sum = entregas.reduce(
      (acc, item) => acc + Number(item.puntaje_total),
      0
    );
    const maxima = Math.max(
      ...entregas.map((item) => Number(item.puntaje_total))
    );
    const totalReinicios = entregas.reduce(
      (acc, item) => acc + Number(item.reinicios_antitrampa || 0),
      0
    );
    const alumnosConAlerta = entregas.filter(
      (item) => Number(item.reinicios_antitrampa || 0) > 0
    ).length;

    return {
      totalEntregados,
      promedio: sum / totalEntregados,
      maxima,
      totalReinicios,
      alumnosConAlerta,
    };
  }, [entregas]);

  const top5Errores = useMemo(() => {
    if (entregas.length === 0 || preguntas.length === 0) return [];
    const bloqueNameById = new Map(bloques.map((b) => [b.id, b.nombre]));
    const stats = preguntas
      .filter((p) => !isActitudinalQuestion(p.alternativas))
      .map((p) => {
        let errores = 0;
        for (const entrega of entregas) {
          const marcada = entrega.respuestas?.[String(p.numero_pregunta)] ?? null;
          if (marcada !== null && marcada !== p.clave_correcta) {
            errores += 1;
          }
        }
        const porcentajeError = Math.round((errores / entregas.length) * 100);
        const curso =
          (typeof p.alternativas?._curso === "string" &&
            p.alternativas._curso.trim()) ||
          bloqueNameById.get(p.bloque_id) ||
          "General";
        return {
          id: p.id,
          numero_pregunta: p.numero_pregunta,
          curso,
          clave_correcta: p.clave_correcta,
          errores,
          porcentajeError,
        };
      })
      .filter((item) => item.errores > 0)
      .sort(
        (a, b) =>
          b.errores - a.errores || a.numero_pregunta - b.numero_pregunta
      )
      .slice(0, 5);
    return stats;
  }, [entregas, preguntas, bloques]);

  const isBasico = config.plan === "basico";

  const rendimientoPorCursoSalon = useMemo(() => {
    if (entregas.length === 0 || preguntas.length === 0) return [];
    const bloqueNameById = new Map(bloques.map((b) => [b.id, b.nombre]));
    const courseMap = new Map<
      string,
      { preguntasCount: number; aciertos: number; intentos: number }
    >();

    for (const p of preguntas) {
      if (isActitudinalQuestion(p.alternativas)) continue;
      const curso =
        (typeof p.alternativas?._curso === "string" &&
          p.alternativas._curso.trim()) ||
        bloqueNameById.get(p.bloque_id) ||
        "General";

      const entry = courseMap.get(curso) ?? {
        preguntasCount: 0,
        aciertos: 0,
        intentos: 0,
      };
      entry.preguntasCount += 1;

      for (const entrega of entregas) {
        entry.intentos += 1;
        const marcada = entrega.respuestas?.[String(p.numero_pregunta)] ?? null;
        if (marcada !== null && marcada === p.clave_correcta) {
          entry.aciertos += 1;
        }
      }

      courseMap.set(curso, entry);
    }

    return Array.from(courseMap.entries())
      .map(([curso, data]) => {
        const porcentaje =
          data.intentos > 0
            ? Math.round((data.aciertos / data.intentos) * 100)
            : 0;
        return {
          curso,
          preguntasCount: data.preguntasCount,
          porcentaje,
          nivel: classifyCoursePercentage(porcentaje),
        };
      })
      .sort((a, b) => b.porcentaje - a.porcentaje || a.curso.localeCompare(b.curso));
  }, [entregas, preguntas, bloques]);

  const selectedDiagnosisEntrega = useMemo(
    () => entregas.find((e) => e.id === diagnosisEntregaId) ?? null,
    [entregas, diagnosisEntregaId]
  );

  const filteredAndSorted = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    const filtered = rankedList.filter(({ entrega }) => {
      if (!query) return true;
      return (
        entrega.nombre_completo.toLowerCase().includes(query) ||
        entrega.dni_codigo.toLowerCase().includes(query) ||
        entrega.aula_turno.toLowerCase().includes(query)
      );
    });

    const sorted = [...filtered].sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "puesto":
          cmp = a.puesto - b.puesto;
          break;
        case "nombre":
          cmp = a.entrega.nombre_completo.localeCompare(
            b.entrega.nombre_completo,
            "es"
          );
          break;
        case "puntaje":
          cmp =
            Number(a.entrega.puntaje_total) - Number(b.entrega.puntaje_total);
          break;
        case "bloque1":
          cmp =
            (unacScoresById.get(a.entrega.id)?.puntaje_bloque_1 ??
              Number(a.entrega.puntaje_total)) -
            (unacScoresById.get(b.entrega.id)?.puntaje_bloque_1 ??
              Number(b.entrega.puntaje_total));
          break;
        case "bloque2":
          cmp =
            (unacScoresById.get(a.entrega.id)?.puntaje_bloque_2 ?? 0) -
            (unacScoresById.get(b.entrega.id)?.puntaje_bloque_2 ?? 0);
          break;
        case "bloque3":
          cmp =
            (unacScoresById.get(a.entrega.id)?.puntaje_bloque_3 ?? 0) -
            (unacScoresById.get(b.entrega.id)?.puntaje_bloque_3 ?? 0);
          break;
        case "buenas":
          cmp = a.entrega.total_buenas - b.entrega.total_buenas;
          break;
        case "malas":
          cmp = a.entrega.total_malas - b.entrega.total_malas;
          break;
        case "blancos":
          cmp = a.entrega.total_blancos - b.entrega.total_blancos;
          break;
        case "reinicios":
          cmp =
            a.entrega.reinicios_antitrampa - b.entrega.reinicios_antitrampa;
          break;
      }
      return sortDirection === "asc" ? cmp : -cmp;
    });

    return sorted;
  }, [rankedList, searchTerm, sortKey, sortDirection, unacScoresById]);

  const selectedRanked = useMemo(
    () =>
      rankedList.find((item) => item.entrega.id === selectedEntregaId) ?? null,
    [rankedList, selectedEntregaId]
  );

  function handleSort(nextKey: SortKey) {
    if (sortKey === nextKey) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(nextKey);
      setSortDirection(
        nextKey === "puesto" || nextKey === "nombre" ? "asc" : "desc"
      );
    }
  }

  async function handleRecalculateAll(saveWeightsFirst: boolean) {
    if (!simulacro) return;
    setIsRecalculating(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const supabase = createClient();

      if (saveWeightsFirst) {
        for (const item of editableWeights) {
          const { error: updateBlockError } = await supabase
            .from("bloques")
            .update({
              puntos_favor: item.puntos_favor,
              puntos_contra: item.puntos_contra,
              puntos_blanco: item.puntos_blanco,
            })
            .eq("id", item.id);

          if (updateBlockError) {
            setErrorMessage(
              `Error actualizando bloque "${item.nombre}": ${updateBlockError.message}`
            );
            return;
          }
        }
      }

      // Leer reglas y claves actualizadas directamente desde Supabase
      const [
        { data: freshBloques, error: bloquesError },
        { data: freshPreguntas, error: preguntasError },
        { data: freshEntregas, error: entregasError },
      ] = await Promise.all([
        supabase
          .from("bloques")
          .select("*")
          .eq("simulacro_id", simulacro.id)
          .order("orden", { ascending: true }),
        supabase
          .from("preguntas")
          .select("*")
          .eq("simulacro_id", simulacro.id)
          .order("numero_pregunta", { ascending: true }),
        supabase
          .from("entregas_alumnos")
          .select("*")
          .eq("simulacro_id", simulacro.id),
      ]);

      if (bloquesError || preguntasError || entregasError) {
        setErrorMessage(
          bloquesError?.message ??
            preguntasError?.message ??
            entregasError?.message ??
            "Error leyendo datos para recalcular."
        );
        return;
      }

      const activeBloques = freshBloques ?? [];
      const activePreguntas = freshPreguntas ?? [];
      const activeEntregas = freshEntregas ?? [];

      const updatedEntregas: EntregaAlumno[] = [];

      for (const entrega of activeEntregas) {
        const recalculated = calculateExamScore({
          bloques: activeBloques,
          preguntas: activePreguntas,
          respuestas: entrega.respuestas ?? {},
        });

        const { data: savedRow, error: updateError } = await supabase
          .from("entregas_alumnos")
          .update({
            detalle_bloques: recalculated.detalle_bloques,
            puntaje_total: recalculated.puntaje_total,
            total_buenas: recalculated.total_buenas,
            total_malas: recalculated.total_malas,
            total_blancos: recalculated.total_blancos,
          })
          .eq("id", entrega.id)
          .select("*")
          .single();

        if (updateError) {
          setErrorMessage(
            `Error recalculando entrega de ${entrega.nombre_completo}: ${updateError.message}`
          );
          return;
        }

        if (savedRow) {
          updatedEntregas.push(savedRow);
        }
      }

      setBloques(activeBloques);
      setPreguntas(activePreguntas);
      setEntregas(updatedEntregas);
      setEditableWeights(
        activeBloques.map((b) => {
          const favor = Number(b.puntos_favor);
          const contra = Number(b.puntos_contra);
          return {
            id: b.id,
            nombre: b.nombre,
            puntos_favor: favor,
            puntos_contra: contra,
            puntos_blanco: Number(b.puntos_blanco),
            penalidad_unac:
              favor > 0 &&
              Math.abs(contra - calculateUnacPenalty(favor)) <= 0.002,
          };
        })
      );
      setShowWeightEditor(false);
      setStatusMessage(
        `Recálculo completado para ${updatedEntregas.length} entrega(s) usando las reglas y claves vigentes.`
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Error recalculando puntajes.";
      setErrorMessage(msg);
    } finally {
      setIsRecalculating(false);
    }
  }

  async function handleDeleteEntrega(entrega: EntregaAlumno) {
    setDeletingEntregaId(entrega.id);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("entregas_alumnos")
        .delete()
        .eq("id", entrega.id);

      if (error) {
        setErrorMessage(
          `No se pudo borrar el intento de ${entrega.nombre_completo}: ${error.message}`
        );
        return;
      }

      setEntregas((prev) => prev.filter((item) => item.id !== entrega.id));
      if (selectedEntregaId === entrega.id) {
        setSelectedEntregaId(null);
      }
      setConfirmDeleteEntregaId(null);
      setStatusMessage(
        `Se eliminó el intento de ${entrega.nombre_completo} (${entrega.dni_codigo}).`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Error borrando intento."
      );
    } finally {
      setDeletingEntregaId(null);
    }
  }

  async function handleClearAllEntregas() {
    if (!simulacro) return;
    setIsClearingAll(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("entregas_alumnos")
        .delete()
        .eq("simulacro_id", simulacro.id);

      if (error) {
        setErrorMessage(
          `No se pudieron vaciar los resultados: ${error.message}`
        );
        return;
      }

      setEntregas([]);
      setSelectedEntregaId(null);
      setConfirmDeleteEntregaId(null);
      setShowClearAllModal(false);
      setStatusMessage(
        "Se vaciaron todos los intentos registrados. El simulacro quedó en 0 intentos."
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Error vaciando resultados."
      );
    } finally {
      setIsClearingAll(false);
    }
  }

  return (
    <div className="min-h-[100dvh] bg-app-bg text-app-text">
      {showClearAllModal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-all-results-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-700">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h2
                  id="clear-all-results-title"
                  className="text-lg font-extrabold text-slate-900"
                >
                  ¿Vaciar todos los resultados?
                </h2>
                <p className="mt-1 text-sm text-slate-600 break-words">
                  Se eliminarán de forma permanente los{" "}
                  <strong>{entregas.length}</strong> intento(s) registrados en{" "}
                  <strong>{simulacro?.titulo}</strong>, dejando el simulacro en{" "}
                  <strong>0 intentos</strong> antes de iniciar.
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={isClearingAll}
                onClick={() => setShowClearAllModal(false)}
                className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isClearingAll}
                onClick={() => void handleClearAllEntregas()}
                className="min-h-[48px] rounded-xl bg-red-700 px-5 text-sm font-bold text-white hover:bg-red-800 disabled:opacity-50"
              >
                {isClearingAll ? "Vaciando..." : "Sí, vaciar todos"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <StudentDetailModal
        entrega={selectedRanked?.entrega ?? null}
        puesto={selectedRanked?.puesto ?? null}
        bloques={bloques}
        preguntas={preguntas}
        onClose={() => setSelectedEntregaId(null)}
      />

      <StudentDiagnosisModal
        entrega={selectedDiagnosisEntrega}
        preguntas={preguntas}
        bloques={bloques}
        onClose={() => setDiagnosisEntregaId(null)}
      />

      <header className="sticky top-0 z-20 border-b border-slate-200 bg-app-surface dark:border-slate-800">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/admin"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 transition-opacity hover:opacity-85 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Panel</span>
            </Link>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold tracking-tight text-app-text">
                {simulacro ? simulacro.titulo : "Resultados del Simulacro"}
              </h1>
              <p className="text-xs text-slate-600 break-words dark:text-slate-400">
                Analítica, recálculo retroactivo y actas oficiales Excel / PDF
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {simulacro ? (
              <Link
                href={`/admin/editar/${simulacro.id}`}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 hover:bg-slate-100"
              >
                <FileEdit className="h-4 w-4" />
                <span>Editar examen</span>
              </Link>
            ) : null}

            <button
              type="button"
              disabled={!simulacro || isRecalculating || isLoading}
              onClick={() => void handleRecalculateAll(false)}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-brand-border bg-brand-soft px-4 text-sm font-bold text-brand-soft-text hover:opacity-90 disabled:opacity-50"
            >
              <Calculator className="h-4 w-4" />
              <span>
                {isRecalculating
                  ? "Recalculando..."
                  : "Recalcular Todas las Notas"}
              </span>
            </button>

            <button
              type="button"
              disabled={!simulacro || entregas.length === 0}
              onClick={() => {
                if (!simulacro) return;
                exportResultsToExcel({
                  simulacro,
                  bloques,
                  preguntas,
                  entregas,
                  platformConfig: config,
                });
              }}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>Exportar Excel</span>
            </button>

            <ThemeToggle />

            {isBasico ? (
              <span
                title="Acta PDF oficial disponible en Plan Pro"
                className="inline-flex min-h-[48px] cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-bold text-amber-900 opacity-90"
              >
                <Lock className="h-4 w-4" />
                <span>Acta PDF</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-200/80 px-2 py-0.5 text-[10px] font-extrabold text-amber-950">
                  <Crown className="h-3 w-3" />
                  Plan Pro
                </span>
              </span>
            ) : (
              <button
                type="button"
                disabled={!simulacro || entregas.length === 0}
                onClick={() => {
                  if (!simulacro) return;
                  exportResultsToPdf({
                    simulacro,
                    bloques,
                    preguntas,
                    entregas,
                    platformConfig: config,
                  });
                }}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <FileText className="h-4 w-4" />
                <span>Exportar PDF</span>
              </button>
            )}

            <button
              type="button"
              disabled={!simulacro || entregas.length === 0}
              onClick={() => setShowClearAllModal(true)}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-4 text-sm font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" />
              <span>Vaciar todos los resultados</span>
            </button>
          </div>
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
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <p className="break-words">{statusMessage}</p>
          </div>
        ) : null}

        {/* Tarjetas KPI */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-slate-500">
              <span>Total Entregados</span>
              <Users className="h-5 w-5 text-brand" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-slate-900">
              {kpis.totalEntregados}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Alumnos con examen registrado
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-slate-500">
              <span>Puntaje Promedio</span>
              <Calculator className="h-5 w-5 text-sky-700" />
            </div>
            <p className="mt-2 font-mono text-3xl font-extrabold text-slate-900">
              {isMultiBloque
                ? kpis.promedio.toFixed(2)
                : kpis.promedio.toFixed(3)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {isMultiBloque ? "Media Bloque I" : "Media general"}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-slate-500">
              <span>Nota Máxima</span>
              <Award className="h-5 w-5 text-emerald-700" />
            </div>
            <p className="mt-2 font-mono text-3xl font-extrabold text-emerald-700">
              {isMultiBloque ? kpis.maxima.toFixed(2) : kpis.maxima.toFixed(3)}
            </p>
            <p className="mt-1 text-xs text-slate-500">Primer puesto actual</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-slate-500">
              <span>Alertas Anti-Trampa</span>
              <AlertTriangle className="h-5 w-5 text-amber-600" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-amber-700">
              {kpis.totalReinicios}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              En {kpis.alumnosConAlerta} alumno(s)
            </p>
          </div>
        </section>

        {/* Radar de Fallos: Top 5 Preguntas con Más Errores */}
        {entregas.length > 0 ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BarChart2 className="h-5 w-5 text-red-600" />
                <h2 className="text-base font-bold text-slate-900">
                  Top 5 Preguntas con Más Errores
                </h2>
              </div>
              <span className="text-xs font-medium text-slate-500">
                Prioriza estas preguntas en tu retroalimentación grupal
              </span>
            </div>

            {top5Errores.length === 0 ? (
              <p className="mt-3 text-sm text-slate-600">
                No se registraron respuestas incorrectas en las preguntas
                evaluadas.
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {top5Errores.map((item, idx) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-red-200 bg-red-50/60 p-3.5 dark:border-red-900/50 dark:bg-red-950/20"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-extrabold text-red-800 dark:bg-red-900/60 dark:text-red-200">
                        #{idx + 1} · Preg. {item.numero_pregunta}
                      </span>
                      <span className="font-mono text-sm font-extrabold text-red-700 dark:text-red-300">
                        {item.porcentajeError}% falló
                      </span>
                    </div>
                    <p className="mt-2 truncate text-xs font-semibold text-slate-800">
                      {item.curso}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      Clave correcta:{" "}
                      <strong className="font-mono text-emerald-700 dark:text-emerald-400">
                        {item.clave_correcta}
                      </strong>{" "}
                      ({item.errores}/{entregas.length} alumnos)
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : null}

        {/* Rendimiento por Curso del Salón */}
        {entregas.length > 0 && rendimientoPorCursoSalon.length > 0 ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-brand" />
                <h2 className="text-base font-bold text-slate-900">
                  Rendimiento por Curso del Salón
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
                  Fortaleza (&ge; 70%)
                </span>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
                  En proceso (45% - 69%)
                </span>
                <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-red-800 dark:bg-red-950/60 dark:text-red-200">
                  Debilidad (&lt; 45%)
                </span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              {rendimientoPorCursoSalon.map((item) => {
                const meta = getCourseLevelMeta(item.nivel);
                return (
                  <div
                    key={item.curso}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-800/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {item.curso}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {item.preguntasCount} pregunta(s)
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${meta.badgeClass}`}
                      >
                        {meta.label} · {item.porcentaje}%
                      </span>
                    </div>
                    <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div
                        className={`h-full rounded-full ${meta.barClass}`}
                        style={{ width: `${Math.max(item.porcentaje, 3)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* Editor rápido de pesos por bloque + recálculo en vivo */}
        {bloques.length > 0 ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Reglas de Puntaje Vigentes
                </h2>
                <p className="text-xs text-slate-600 break-words">
                  Ajusta los pesos por bloque si necesitas recalcular todas las
                  notas retroactivamente.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setShowWeightEditor((prev) => !prev)}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <SlidersHorizontal className="h-4 w-4" />
                  <span>
                    {showWeightEditor
                      ? "Ocultar editor de pesos"
                      : "Ajustar pesos y recalcular"}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => void loadResultados()}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
                  />
                  <span>Actualizar</span>
                </button>
              </div>
            </div>

            {showWeightEditor ? (
              <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                {editableWeights.map((item) => (
                  <div
                    key={item.id}
                    className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3"
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 sm:items-end">
                      <div>
                        <p className="text-xs font-bold text-slate-800 break-words">
                          {item.nombre}
                        </p>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-emerald-800">
                          A favor
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={item.puntos_favor}
                          onChange={(event) => {
                            const parsed = Number.parseFloat(event.target.value);
                            const nextFavor = Number.isFinite(parsed)
                              ? parsed
                              : 0;
                            setEditableWeights((prev) =>
                              prev.map((w) =>
                                w.id === item.id
                                  ? {
                                      ...w,
                                      puntos_favor: nextFavor,
                                      puntos_contra: w.penalidad_unac
                                        ? calculateUnacPenalty(nextFavor)
                                        : w.puntos_contra,
                                    }
                                  : w
                              )
                            );
                          }}
                          className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-red-800">
                          En contra
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={item.puntos_contra}
                          onChange={(event) => {
                            const parsed = Number.parseFloat(event.target.value);
                            setEditableWeights((prev) =>
                              prev.map((w) =>
                                w.id === item.id
                                  ? {
                                      ...w,
                                      puntos_contra: Number.isFinite(parsed)
                                        ? parsed
                                        : 0,
                                      penalidad_unac: false,
                                    }
                                  : w
                              )
                            );
                          }}
                          className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          En blanco
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={item.puntos_blanco}
                          onChange={(event) => {
                            const parsed = Number.parseFloat(event.target.value);
                            setEditableWeights((prev) =>
                              prev.map((w) =>
                                w.id === item.id
                                  ? {
                                      ...w,
                                      puntos_blanco: Number.isFinite(parsed)
                                        ? parsed
                                        : 0,
                                    }
                                  : w
                              )
                            );
                          }}
                          className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100">
                        <input
                          type="checkbox"
                          checked={item.penalidad_unac}
                          onChange={(event) => {
                            const checked = event.target.checked;
                            setEditableWeights((prev) =>
                              prev.map((w) =>
                                w.id === item.id
                                  ? {
                                      ...w,
                                      penalidad_unac: checked,
                                      puntos_contra: checked
                                        ? calculateUnacPenalty(w.puntos_favor)
                                        : w.puntos_contra,
                                    }
                                  : w
                              )
                            );
                          }}
                          className="h-4 w-4 accent-brand"
                        />
                        <span>Penalidad UNAC (-25% del peso)</span>
                      </label>
                    </div>
                  </div>
                ))}

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={isRecalculating}
                    onClick={() => void handleRecalculateAll(true)}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-bold text-white hover:bg-brand-hover disabled:opacity-50"
                  >
                    <Calculator className="h-4 w-4" />
                    <span>
                      {isRecalculating
                        ? "Aplicando y recalculando..."
                        : "Guardar Pesos y Recalcular Notas"}
                    </span>
                  </button>
                </div>
              </div>
            ) : null}
          </section>
        ) : null}

        {/* Tabla General Ordenable */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Ranking y Entregas ({filteredAndSorted.length})
              </h2>
              <p className="text-xs text-slate-600">
                Haz clic en cualquier encabezado para ordenar o en &quot;Ver
                detalle&quot; para inspeccionar pregunta por pregunta.
                {isMultiBloque
                  ? " Los puntajes ≥ 50.00 pts por bloque UNAC se resaltan en verde."
                  : ""}
              </p>
            </div>

            <div className="relative w-full sm:w-80">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Buscar alumno, DNI o aula..."
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white pr-3 pl-10 text-sm text-slate-900 focus:border-brand focus:outline-none"
              />
            </div>
          </div>

          {isLoading ? (
            <div className="py-10 text-center text-sm text-slate-600">
              Cargando entregas y calificaciones...
            </div>
          ) : filteredAndSorted.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-600 break-words">
              {entregas.length === 0
                ? "Todavía no hay entregas registradas en este simulacro."
                : "Ningún alumno coincide con tu búsqueda."}
            </div>
          ) : (
            <>
              {/* Vista móvil en tarjetas */}
              <div className="mt-4 space-y-3 md:hidden">
                {filteredAndSorted.map(({ puesto, entrega }) => {
                  const multiScores = isMultiBloque
                    ? unacScoresById.get(entrega.id)
                    : undefined;
                  return (
                    <div
                      key={entrega.id}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="inline-flex rounded-lg bg-brand px-2 py-0.5 text-xs font-extrabold text-white">
                            #{puesto}
                          </span>
                          <p className="mt-1 font-bold text-slate-900 break-words">
                            {entrega.nombre_completo}
                          </p>
                          {entrega.ingreso_tardio ? (
                            <span className="mt-1 inline-flex items-center rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                              A deshora (+{entrega.minutos_retraso ?? 0} min)
                            </span>
                          ) : null}
                          <p className="text-xs text-slate-600 break-words">
                            {entrega.dni_codigo} · {entrega.aula_turno}
                          </p>
                        </div>
                        {!isMultiBloque ? (
                          <span className="shrink-0 font-mono text-lg font-extrabold text-brand">
                            {Number(entrega.puntaje_total).toFixed(3)}
                          </span>
                        ) : null}
                      </div>

                      {multiScores ? (
                        <div className="mt-3 grid grid-cols-3 gap-2">
                          {[
                            {
                              label: "Bloque I",
                              sub: "Ing./Cienc.",
                              val: multiScores.puntaje_bloque_1,
                            },
                            {
                              label: "Bloque II",
                              sub: "Empresariales",
                              val: multiScores.puntaje_bloque_2,
                            },
                            {
                              label: "Bloque III",
                              sub: "Salud/Educ.",
                              val: multiScores.puntaje_bloque_3,
                            },
                          ].map((b) => {
                            const reached = b.val >= 50;
                            return (
                              <div
                                key={b.label}
                                className={`rounded-lg border p-2 text-center ${
                                  reached
                                    ? "border-emerald-300 bg-emerald-100 text-emerald-900"
                                    : "border-slate-200 bg-white text-slate-800"
                                }`}
                              >
                                <p className="text-[10px] font-bold uppercase">
                                  {b.label}
                                </p>
                                <p className="text-[9px] opacity-75">{b.sub}</p>
                                <p className="mt-0.5 font-mono text-sm font-extrabold">
                                  {b.val.toFixed(2)}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      ) : null}

                      <div className="mt-2.5 flex flex-wrap gap-3 text-xs font-semibold">
                        <span className="text-emerald-700">
                          B: {entrega.total_buenas}
                        </span>
                        <span className="text-red-700">
                          M: {entrega.total_malas}
                        </span>
                        <span className="text-slate-600">
                          Bl: {entrega.total_blancos}
                        </span>
                        <span
                          className={
                            entrega.reinicios_antitrampa > 0
                              ? "text-amber-700"
                              : "text-slate-600"
                          }
                        >
                          Reinicios: {entrega.reinicios_antitrampa}
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedEntregaId(entrega.id)}
                          className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-800 hover:bg-slate-100"
                        >
                          <Eye className="h-4 w-4" />
                          <span>Ver detalle</span>
                        </button>
                        {isBasico ? (
                          <span className="inline-flex min-h-[48px] cursor-not-allowed items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 text-xs font-bold text-amber-900 opacity-90">
                            <Lock className="h-3.5 w-3.5" />
                            <span>Diagnóstico</span>
                            <span className="rounded-full bg-amber-200/80 px-1.5 py-0.5 text-[10px]">
                              Plan Pro
                            </span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDiagnosisEntregaId(entrega.id)}
                            className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-brand-border bg-brand-soft px-3 text-xs font-bold text-brand-soft-text hover:opacity-90"
                          >
                            <Activity className="h-4 w-4" />
                            <span>Ver Diagnóstico</span>
                          </button>
                        )}
                        {confirmDeleteEntregaId === entrega.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingEntregaId === entrega.id}
                              onClick={() => void handleDeleteEntrega(entrega)}
                              className="min-h-[48px] rounded-xl bg-red-700 px-3 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-50"
                            >
                              {deletingEntregaId === entrega.id
                                ? "Borrando..."
                                : "Confirmar"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteEntregaId(null)}
                              className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteEntregaId(entrega.id)}
                            className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 text-xs font-bold text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                            <span>Borrar intento</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Vista escritorio en tabla */}
              <div className="mt-4 hidden overflow-x-auto rounded-xl border border-slate-200 md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-700">
                    <tr>
                      <th className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => handleSort("puesto")}
                          className="inline-flex min-h-[48px] items-center gap-1 font-bold hover:text-brand"
                        >
                          <span>Puesto</span>
                          <ArrowDownUp className="h-3.5 w-3.5" />
                        </button>
                      </th>
                      <th className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => handleSort("nombre")}
                          className="inline-flex min-h-[48px] items-center gap-1 font-bold hover:text-brand"
                        >
                          <span>Nombre</span>
                          <ArrowDownUp className="h-3.5 w-3.5" />
                        </button>
                      </th>
                      <th className="px-3 py-3">DNI/Código</th>
                      <th className="px-3 py-3">Aula/Turno</th>
                      {isMultiBloque ? (
                        <>
                          <th className="px-3 py-3">
                            <button
                              type="button"
                              onClick={() => handleSort("bloque1")}
                              className="inline-flex min-h-[48px] items-center gap-1 text-left font-bold hover:text-brand"
                            >
                              <span>Bloque I (Ing./Cienc.)</span>
                              <ArrowDownUp className="h-3.5 w-3.5 shrink-0" />
                            </button>
                          </th>
                          <th className="px-3 py-3">
                            <button
                              type="button"
                              onClick={() => handleSort("bloque2")}
                              className="inline-flex min-h-[48px] items-center gap-1 text-left font-bold hover:text-brand"
                            >
                              <span>Bloque II (Empresariales)</span>
                              <ArrowDownUp className="h-3.5 w-3.5 shrink-0" />
                            </button>
                          </th>
                          <th className="px-3 py-3">
                            <button
                              type="button"
                              onClick={() => handleSort("bloque3")}
                              className="inline-flex min-h-[48px] items-center gap-1 text-left font-bold hover:text-brand"
                            >
                              <span>Bloque III (Salud/Educ.)</span>
                              <ArrowDownUp className="h-3.5 w-3.5 shrink-0" />
                            </button>
                          </th>
                        </>
                      ) : (
                        <th className="px-3 py-3">
                          <button
                            type="button"
                            onClick={() => handleSort("puntaje")}
                            className="inline-flex min-h-[48px] items-center gap-1 font-bold hover:text-brand"
                          >
                            <span>Puntaje</span>
                            <ArrowDownUp className="h-3.5 w-3.5" />
                          </button>
                        </th>
                      )}
                      <th className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => handleSort("buenas")}
                          className="inline-flex min-h-[48px] items-center gap-1 font-bold hover:text-brand"
                        >
                          <span>Buenas</span>
                          <ArrowDownUp className="h-3.5 w-3.5" />
                        </button>
                      </th>
                      <th className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => handleSort("malas")}
                          className="inline-flex min-h-[48px] items-center gap-1 font-bold hover:text-brand"
                        >
                          <span>Malas</span>
                          <ArrowDownUp className="h-3.5 w-3.5" />
                        </button>
                      </th>
                      <th className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => handleSort("blancos")}
                          className="inline-flex min-h-[48px] items-center gap-1 font-bold hover:text-brand"
                        >
                          <span>Blancos</span>
                          <ArrowDownUp className="h-3.5 w-3.5" />
                        </button>
                      </th>
                      <th className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => handleSort("reinicios")}
                          className="inline-flex min-h-[48px] items-center gap-1 font-bold hover:text-brand"
                        >
                          <span>Reinicios</span>
                          <ArrowDownUp className="h-3.5 w-3.5" />
                        </button>
                      </th>
                      <th className="px-3 py-3 text-right">Detalle</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {filteredAndSorted.map(({ puesto, entrega }) => {
                      const multiScores = isMultiBloque
                        ? unacScoresById.get(entrega.id)
                        : undefined;
                      return (
                        <tr key={entrega.id} className="hover:bg-slate-50">
                          <td className="px-3 py-3 font-extrabold text-brand">
                            #{puesto}
                          </td>
                          <td className="px-3 py-3 font-semibold text-slate-900 break-words">
                            <div>{entrega.nombre_completo}</div>
                            {entrega.ingreso_tardio ? (
                              <span className="mt-1 inline-flex items-center rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                                A deshora (+{entrega.minutos_retraso ?? 0} min)
                              </span>
                            ) : null}
                          </td>
                          <td className="px-3 py-3 font-mono text-xs text-slate-700">
                            {entrega.dni_codigo}
                          </td>
                          <td className="px-3 py-3 text-slate-700 break-words">
                            {entrega.aula_turno}
                          </td>
                          {isMultiBloque && multiScores ? (
                            <>
                              {(
                                [
                                  multiScores.puntaje_bloque_1,
                                  multiScores.puntaje_bloque_2,
                                  multiScores.puntaje_bloque_3,
                                ] as const
                              ).map((scoreVal, idx) => {
                                const reached = scoreVal >= 50;
                                return (
                                  <td key={idx} className="px-3 py-3">
                                    <span
                                      className={`inline-flex items-center rounded-lg px-2.5 py-1 font-mono text-xs font-extrabold ${
                                        reached
                                          ? "border border-emerald-300 bg-emerald-100 text-emerald-900"
                                          : "bg-slate-100 text-slate-700"
                                      }`}
                                    >
                                      {scoreVal.toFixed(2)}
                                    </span>
                                  </td>
                                );
                              })}
                            </>
                          ) : (
                            <td className="px-3 py-3 font-mono font-extrabold text-slate-900">
                              {Number(entrega.puntaje_total).toFixed(3)}
                            </td>
                          )}
                          <td className="px-3 py-3 font-semibold text-emerald-700">
                            {entrega.total_buenas}
                          </td>
                          <td className="px-3 py-3 font-semibold text-red-700">
                            {entrega.total_malas}
                          </td>
                          <td className="px-3 py-3 font-semibold text-slate-600">
                            {entrega.total_blancos}
                          </td>
                          <td className="px-3 py-3">
                            {entrega.reinicios_antitrampa > 0 ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                {entrega.reinicios_antitrampa}
                              </span>
                            ) : (
                              <span className="text-xs font-semibold text-slate-500">
                                0
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-right">
                            <div className="inline-flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedEntregaId(entrega.id)}
                                className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 hover:bg-slate-100"
                              >
                                <Eye className="h-4 w-4" />
                                <span>Inspeccionar</span>
                              </button>
                              {isBasico ? (
                                <span
                                  title="Diagnóstico individual disponible en Plan Pro"
                                  className="inline-flex min-h-[48px] cursor-not-allowed items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 text-xs font-bold text-amber-900 opacity-90"
                                >
                                  <Lock className="h-3.5 w-3.5" />
                                  <span>Diagnóstico</span>
                                  <span className="rounded-full bg-amber-200/80 px-1.5 py-0.5 text-[10px]">
                                    Plan Pro
                                  </span>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDiagnosisEntregaId(entrega.id)
                                  }
                                  className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-brand-border bg-brand-soft px-3 text-xs font-bold text-brand-soft-text hover:opacity-90"
                                >
                                  <Activity className="h-4 w-4" />
                                  <span>Ver Diagnóstico</span>
                                </button>
                              )}
                              {confirmDeleteEntregaId === entrega.id ? (
                                <div className="inline-flex items-center gap-1 rounded-xl border border-red-300 bg-red-50 px-2 py-1">
                                  <button
                                    type="button"
                                    disabled={deletingEntregaId === entrega.id}
                                    onClick={() =>
                                      void handleDeleteEntrega(entrega)
                                    }
                                    className="min-h-[38px] rounded-lg bg-red-700 px-2.5 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-50"
                                  >
                                    {deletingEntregaId === entrega.id
                                      ? "..."
                                      : "Confirmar"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmDeleteEntregaId(null)
                                    }
                                    className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-700"
                                  >
                                    No
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  title="Borrar intento"
                                  aria-label={`Borrar intento de ${entrega.nombre_completo}`}
                                  onClick={() =>
                                    setConfirmDeleteEntregaId(entrega.id)
                                  }
                                  className="inline-flex min-h-[48px] items-center justify-center gap-1 rounded-xl border border-red-200 bg-white px-3 text-xs font-bold text-red-700 hover:bg-red-50"
                                >
                                  <Trash2 className="h-4 w-4" />
                                  <span>Borrar intento</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
}

export default function AdminResultadosPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[100dvh] items-center justify-center bg-slate-100 text-sm font-semibold text-slate-700">
          Cargando panel de resultados...
        </div>
      }
    >
      <AdminResultadosContent />
    </Suspense>
  );
}
