"use client";

import { useMemo } from "react";
import {
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  Sparkles,
  TrendingDown,
  X,
} from "lucide-react";
import { isActitudinalQuestion } from "@/lib/scoreCalculator";
import type { Bloque, EntregaAlumno, Pregunta } from "@/types/database";

export type CoursePerformanceLevel = "fortaleza" | "proceso" | "debilidad";

export type CourseDiagnosisStat = {
  curso: string;
  total: number;
  buenas: number;
  malas: number;
  blancos: number;
  porcentaje: number;
  nivel: CoursePerformanceLevel;
};

export function classifyCoursePercentage(
  porcentaje: number
): CoursePerformanceLevel {
  if (porcentaje >= 70) return "fortaleza";
  if (porcentaje >= 45) return "proceso";
  return "debilidad";
}

export function getCourseLevelMeta(nivel: CoursePerformanceLevel): {
  label: string;
  badgeClass: string;
  barClass: string;
} {
  if (nivel === "fortaleza") {
    return {
      label: "Fortaleza",
      badgeClass:
        "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-900/50 dark:text-emerald-200 dark:border-emerald-700",
      barClass: "bg-emerald-500",
    };
  }
  if (nivel === "proceso") {
    return {
      label: "En proceso",
      badgeClass:
        "bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-900/50 dark:text-amber-200 dark:border-amber-700",
      barClass: "bg-amber-500",
    };
  }
  return {
    label: "Debilidad / Reforzar",
    badgeClass:
      "bg-red-100 text-red-800 border-red-300 dark:bg-red-900/50 dark:text-red-200 dark:border-red-700",
    barClass: "bg-red-500",
  };
}

export function computeStudentCourseDiagnosis(
  entrega: EntregaAlumno,
  preguntas: Pregunta[],
  bloques: Bloque[]
): CourseDiagnosisStat[] {
  const bloqueMap = new Map(bloques.map((b) => [b.id, b.nombre]));
  const map = new Map<
    string,
    { total: number; buenas: number; malas: number; blancos: number }
  >();

  for (const p of preguntas) {
    if (isActitudinalQuestion(p.alternativas)) continue;
    const curso =
      (typeof p.alternativas?._curso === "string" &&
        p.alternativas._curso.trim()) ||
      bloqueMap.get(p.bloque_id) ||
      "General";

    const current = map.get(curso) ?? {
      total: 0,
      buenas: 0,
      malas: 0,
      blancos: 0,
    };
    current.total += 1;

    const marked = entrega.respuestas?.[String(p.numero_pregunta)] ?? null;
    if (marked === null) {
      current.blancos += 1;
    } else if (marked === p.clave_correcta) {
      current.buenas += 1;
    } else {
      current.malas += 1;
    }
    map.set(curso, current);
  }

  return Array.from(map.entries())
    .map(([curso, s]) => {
      const porcentaje =
        s.total > 0 ? Math.round((s.buenas / s.total) * 100) : 0;
      return {
        curso,
        total: s.total,
        buenas: s.buenas,
        malas: s.malas,
        blancos: s.blancos,
        porcentaje,
        nivel: classifyCoursePercentage(porcentaje),
      };
    })
    .sort((a, b) => a.porcentaje - b.porcentaje || a.curso.localeCompare(b.curso));
}

export function StudentDiagnosisModal({
  entrega,
  preguntas,
  bloques,
  onClose,
}: {
  entrega: EntregaAlumno | null;
  preguntas: Pregunta[];
  bloques: Bloque[];
  onClose: () => void;
}) {
  const stats = useMemo(() => {
    if (!entrega) return [];
    return computeStudentCourseDiagnosis(entrega, preguntas, bloques);
  }, [entrega, preguntas, bloques]);

  if (!entrega) return null;

  const fortalezas = stats.filter((s) => s.nivel === "fortaleza");
  const enProceso = stats.filter((s) => s.nivel === "proceso");
  const debilidades = stats.filter((s) => s.nivel === "debilidad");

  let recomendacion = "";
  if (debilidades.length > 0) {
    const topReforzar = debilidades
      .slice(0, 3)
      .map((d) => `${d.curso} (${d.porcentaje}%)`)
      .join(", ");
    recomendacion = `Priorizar repaso inmediato en: ${topReforzar}. Practicar ejercicios tipo examen de estos cursos antes del próximo simulacro.`;
  } else if (enProceso.length > 0) {
    const topProceso = enProceso
      .slice(0, 3)
      .map((d) => `${d.curso} (${d.porcentaje}%)`)
      .join(", ");
    recomendacion = `Buen rendimiento base. Para subir al nivel óptimo (≥ 70%), reforzar: ${topProceso}.`;
  } else if (fortalezas.length > 0) {
    recomendacion =
      "¡Rendimiento sobresaliente en todos los cursos evaluados! Mantener el ritmo con simulacros cronometrados de alta exigencia.";
  } else {
    recomendacion =
      "No hay cursos con preguntas objetivas suficientes para generar recomendación.";
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="diagnosis-modal-title"
    >
      <div className="animate-fade-in-up flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-brand" />
              <h2
                id="diagnosis-modal-title"
                className="text-lg font-extrabold text-slate-900 dark:text-slate-100"
              >
                Diagnóstico Académico Individual
              </h2>
            </div>
            <p className="mt-0.5 text-sm font-semibold text-slate-600 dark:text-slate-400">
              {entrega.nombre_completo} · DNI/Cód:{" "}
              <span className="font-mono">{entrega.dni_codigo}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar diagnóstico"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Resumen Fortalezas vs Debilidades */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-800 dark:bg-emerald-950/30">
              <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                <span>Fortalezas ({fortalezas.length})</span>
              </div>
              {fortalezas.length === 0 ? (
                <p className="mt-1.5 text-xs text-emerald-900/70 dark:text-emerald-200/70">
                  Ningún curso alcanzó ≥ 70% aún.
                </p>
              ) : (
                <p className="mt-1.5 text-xs font-semibold text-emerald-900 dark:text-emerald-100">
                  {fortalezas.map((f) => `${f.curso} (${f.porcentaje}%)`).join(" · ")}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-red-200 bg-red-50/70 p-3.5 dark:border-red-800 dark:bg-red-950/30">
              <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-red-800 dark:text-red-300">
                <TrendingDown className="h-4 w-4" />
                <span>Debilidades ({debilidades.length})</span>
              </div>
              {debilidades.length === 0 ? (
                <p className="mt-1.5 text-xs text-red-900/70 dark:text-red-200/70">
                  Sin cursos debajo de 45%.
                </p>
              ) : (
                <p className="mt-1.5 text-xs font-semibold text-red-900 dark:text-red-100">
                  {debilidades.map((d) => `${d.curso} (${d.porcentaje}%)`).join(" · ")}
                </p>
              )}
            </div>
          </div>

          {/* Recomendación automática */}
          <div className="flex items-start gap-3 rounded-xl border border-brand-border bg-brand-soft/60 p-4">
            <BookOpenCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wide text-brand-soft-text">
                Recomendación de Estudio
              </p>
              <p className="mt-1 text-sm text-slate-800 dark:text-slate-100">
                {recomendacion}
              </p>
            </div>
          </div>

          {/* Desglose por curso */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Porcentaje de Acierto por Curso
            </h3>
            {stats.length === 0 ? (
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 p-4 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-400">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>No se encontraron preguntas clasificadas por curso.</span>
              </div>
            ) : (
              stats.map((item) => {
                const meta = getCourseLevelMeta(item.nivel);
                return (
                  <div
                    key={item.curso}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800/60"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {item.curso}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-600 dark:text-slate-400">
                          {item.buenas}/{item.total} buenas · {item.malas} malas
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
                        >
                          {meta.label} ({item.porcentaje}%)
                        </span>
                      </div>
                    </div>
                    <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div
                        className={`h-full rounded-full ${meta.barClass}`}
                        style={{ width: `${Math.max(item.porcentaje, 3)}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-slate-200 px-5 py-3 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-slate-900 px-5 text-sm font-bold text-white hover:opacity-90 dark:bg-slate-100 dark:text-slate-900"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
