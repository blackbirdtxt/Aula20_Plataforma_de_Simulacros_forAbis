"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { StudentDetailModal } from "@/components/admin/StudentDetailModal";
import {
  classifyCoursePercentage,
  StudentDiagnosisModal,
} from "@/components/admin/StudentDiagnosisModal";
import { ClearAllResultsModal } from "@/components/admin/resultados/ClearAllResultsModal";
import { PesosEditorSection } from "@/components/admin/resultados/PesosEditorSection";
import { RankingSection } from "@/components/admin/resultados/RankingSection";
import { RendimientoCursosSection } from "@/components/admin/resultados/RendimientoCursosSection";
import { ResultadosHeader } from "@/components/admin/resultados/ResultadosHeader";
import { ResultadosKpiCards } from "@/components/admin/resultados/ResultadosKpiCards";
import { TopErroresSection } from "@/components/admin/resultados/TopErroresSection";
import { useEntregasRealtime } from "@/components/admin/resultados/useEntregasRealtime";
import type {
  EditableBlockWeights,
  SortDirection,
  SortKey,
} from "@/components/admin/resultados/types";
import { usePlatformConfig } from "@/components/shared/PlatformConfigProvider";
import { SaveSuccessModal } from "@/components/ui/SaveSuccessModal";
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
  const [weightsSavedModalMessage, setWeightsSavedModalMessage] = useState<
    string | null
  >(null);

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
  useEntregasRealtime(simulacroId, setEntregas, setSimulacro);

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
      if (saveWeightsFirst) {
        setWeightsSavedModalMessage(
          `¡Pesos guardados y notas recalculadas para ${updatedEntregas.length} entrega(s)!`
        );
      }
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
      <ClearAllResultsModal
        open={showClearAllModal}
        entregasCount={entregas.length}
        simulacroTitulo={simulacro?.titulo ?? null}
        isClearing={isClearingAll}
        onCancel={() => setShowClearAllModal(false)}
        onConfirm={() => void handleClearAllEntregas()}
      />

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

      <ResultadosHeader
        simulacro={simulacro}
        isBasico={isBasico}
        isRecalculating={isRecalculating}
        isLoading={isLoading}
        entregasCount={entregas.length}
        onRecalculateAll={() => void handleRecalculateAll(false)}
        onExportExcel={() => {
          if (!simulacro) return;
          exportResultsToExcel({
            simulacro,
            bloques,
            preguntas,
            entregas,
            platformConfig: config,
          });
        }}
        onExportPdf={() => {
          if (!simulacro) return;
          exportResultsToPdf({
            simulacro,
            bloques,
            preguntas,
            entregas,
            platformConfig: config,
          });
        }}
        onRequestClearAll={() => setShowClearAllModal(true)}
      />

      <main
        data-tour="resultados-resumen"
        className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6"
      >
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

        <ResultadosKpiCards kpis={kpis} isMultiBloque={isMultiBloque} />

        <TopErroresSection
          entregasCount={entregas.length}
          top5Errores={top5Errores}
        />

        <RendimientoCursosSection
          entregasCount={entregas.length}
          items={rendimientoPorCursoSalon}
        />

        <PesosEditorSection
          bloquesCount={bloques.length}
          editableWeights={editableWeights}
          onChangeWeights={setEditableWeights}
          showWeightEditor={showWeightEditor}
          onToggleEditor={() => setShowWeightEditor((prev) => !prev)}
          isLoading={isLoading}
          isRecalculating={isRecalculating}
          onReload={() => void loadResultados()}
          onSaveAndRecalculate={() => void handleRecalculateAll(true)}
        />

        <RankingSection
          filteredAndSorted={filteredAndSorted}
          entregasCount={entregas.length}
          isMultiBloque={isMultiBloque}
          unacScoresById={unacScoresById}
          searchTerm={searchTerm}
          onSearchTermChange={setSearchTerm}
          isLoading={isLoading}
          isBasico={isBasico}
          confirmDeleteEntregaId={confirmDeleteEntregaId}
          deletingEntregaId={deletingEntregaId}
          onSort={handleSort}
          onSelectEntrega={setSelectedEntregaId}
          onOpenDiagnosis={setDiagnosisEntregaId}
          onRequestDelete={setConfirmDeleteEntregaId}
          onCancelDelete={() => setConfirmDeleteEntregaId(null)}
          onConfirmDelete={handleDeleteEntrega}
        />
      </main>

      <SaveSuccessModal
        open={weightsSavedModalMessage !== null}
        message={weightsSavedModalMessage ?? "¡Cambios guardados con éxito!"}
        onFinished={() => setWeightsSavedModalMessage(null)}
      />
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
