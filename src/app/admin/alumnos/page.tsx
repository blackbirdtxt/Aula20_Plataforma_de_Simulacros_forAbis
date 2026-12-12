"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Award,
  BookOpen,
  Calendar,
  Crown,
  Download,
  Lock,
  RefreshCw,
  Search,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";
import { usePlatformConfig } from "@/components/shared/PlatformConfigProvider";
import { BeeMark } from "@/components/ui/BeeMark";
import {
  exportStudentReportToPdf,
  type StudentReportExamRow,
} from "@/lib/exportUtils";
import { SUPPORT_WHATSAPP_URL } from "@/lib/platformConfig";
import { createClient } from "@/lib/supabase/client";
import type {
  CarpetaSimulacro,
  EntregaAlumno,
  Simulacro,
} from "@/types/database";

type StudentExamRecord = {
  entregaId: string;
  simulacroId: string;
  simulacroTitulo: string;
  fechaIso: string;
  carpetaNombre: string;
  salonNombre: string;
  buenas: number;
  malas: number;
  blancos: number;
  puntaje: number;
};

type StudentProfile = {
  key: string;
  nombre: string;
  dni: string;
  salones: string[];
  ciclos: string[];
  promedio: number;
  puntajeMaximo: number;
  exams: StudentExamRecord[];
};

function normalizeDni(raw: string | null | undefined): string {
  return (raw ?? "").trim().toUpperCase().replace(/\s+/g, "");
}

function normalizeName(raw: string | null | undefined): string {
  return (raw ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

function formatDateShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "short",
  }).format(d);
}

function formatDateTimeFull(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("es-PE", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(d);
}

const EvolutionSvgChart = React.memo(function EvolutionSvgChart({
  exams,
}: {
  exams: StudentExamRecord[];
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 640;
  const height = 220;
  const padLeft = 44;
  const padRight = 24;
  const padTop = 24;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const { minScore, maxScore, points, yTicks } = useMemo(() => {
    const scores = exams.map((e) => e.puntaje);
    const min = Math.min(...scores, 0);
    const max = Math.max(...scores, min + 10);
    const range = max - min || 1;

    const pts = exams.map((exam, idx) => {
      const x =
        exams.length === 1
          ? padLeft + plotW / 2
          : padLeft + (idx / (exams.length - 1)) * plotW;
      const y =
        padTop + plotH - ((exam.puntaje - min) / range) * (plotH - 8) - 4;
      return { x, y, exam };
    });

    const ticks = [0, 0.5, 1].map((ratio) => ({
      y: padTop + plotH * ratio,
      label: (max - range * ratio).toFixed(0),
    }));

    return { minScore: min, maxScore: max, points: pts, yTicks: ticks };
  }, [exams, plotW, plotH]);

  if (exams.length === 0) {
    return (
      <p className="py-6 text-center text-xs text-slate-500">
        No hay evaluaciones suficientes para graficar.
      </p>
    );
  }

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(" ");
  const areaPoints =
    points.length > 1
      ? `${points[0].x},${padTop + plotH} ${polylinePoints} ${
          points[points.length - 1].x
        },${padTop + plotH}`
      : "";

  const activePoint =
    hoveredIdx !== null && points[hoveredIdx]
      ? points[hoveredIdx]
      : points[points.length - 1];

  return (
    <div className="space-y-2">
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full min-w-[340px] select-none"
          role="img"
          aria-label={`Curva de evolución de puntajes entre ${minScore.toFixed(
            0
          )} y ${maxScore.toFixed(0)} puntos`}
        >
          {/* Guías horizontales */}
          {yTicks.map((tick, i) => (
            <g key={i}>
              <line
                x1={padLeft}
                y1={tick.y}
                x2={width - padRight}
                y2={tick.y}
                stroke="currentColor"
                strokeOpacity={0.14}
                strokeDasharray="4 4"
              />
              <text
                x={padLeft - 8}
                y={tick.y + 4}
                textAnchor="end"
                className="fill-slate-500 text-[11px] font-mono dark:fill-slate-400"
              >
                {tick.label}
              </text>
            </g>
          ))}

          {/* Área suave bajo la línea */}
          {areaPoints ? (
            <polygon
              points={areaPoints}
              fill="var(--brand-primary)"
              fillOpacity={0.1}
            />
          ) : null}

          {/* Línea principal */}
          {points.length > 1 ? (
            <polyline
              fill="none"
              stroke="var(--brand-primary)"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polylinePoints}
            />
          ) : null}

          {/* Puntos de cada examen */}
          {points.map((pt, idx) => {
            const isSelected = hoveredIdx === idx;
            return (
              <g
                key={pt.exam.entregaId}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onClick={() => setHoveredIdx(idx)}
              >
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSelected ? 7 : 5}
                  fill="var(--brand-primary)"
                  stroke="#ffffff"
                  strokeWidth="2"
                />
                <text
                  x={pt.x}
                  y={pt.y - 10}
                  textAnchor="middle"
                  className="fill-slate-800 text-[11px] font-bold font-mono dark:fill-slate-100"
                >
                  {pt.exam.puntaje.toFixed(1)}
                </text>
                <text
                  x={pt.x}
                  y={height - 10}
                  textAnchor="middle"
                  className="fill-slate-500 text-[10px] dark:fill-slate-400"
                >
                  {formatDateShort(pt.exam.fechaIso)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {activePoint ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800/70">
          <span className="font-bold text-slate-800 dark:text-slate-100">
            {activePoint.exam.simulacroTitulo}
          </span>
          <span className="text-slate-600 dark:text-slate-300">
            {formatDateTimeFull(activePoint.exam.fechaIso)} ·{" "}
            <strong className="font-mono text-brand">
              {activePoint.exam.puntaje.toFixed(2)} pts
            </strong>
          </span>
        </div>
      ) : null}
    </div>
  );
});

const StudentListItem = React.memo(function StudentListItem({
  student,
  isSelected,
  onSelect,
}: {
  student: StudentProfile;
  isSelected: boolean;
  onSelect: (key: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(student.key)}
      className={`w-full rounded-xl border p-3.5 text-left transition-opacity ${
        isSelected
          ? "border-brand bg-brand-soft text-brand-soft-text"
          : "border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/60"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
            {student.nombre}
          </p>
          <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
            {student.dni ? `DNI: ${student.dni}` : "Sin DNI registrado"}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-bold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
          {student.promedio.toFixed(1)} pts
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
        <span>
          {student.exams.length}{" "}
          {student.exams.length === 1 ? "evaluación" : "evaluaciones"}
        </span>
        {student.salones[0] ? <span>· {student.salones[0]}</span> : null}
      </div>
    </button>
  );
});

export default function AlumnosEvolucionPage() {
  const { config } = usePlatformConfig();
  const isPro = config.plan === "pro";

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStudentKey, setSelectedStudentKey] = useState<string | null>(
    null
  );

  const loadData = useCallback(async (silent = false) => {
    if (!silent) {
      setIsLoading(true);
    }
    setErrorMessage(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      let simQuery = supabase
        .from("simulacros")
        .select("id, titulo, fecha_inicio, tutor_id, carpeta_id, salon");

      if (user?.id) {
        simQuery = simQuery.or(`tutor_id.eq.${user.id},tutor_id.is.null`);
      }

      const carpetasPromise = user?.id
        ? supabase
            .from("carpetas_simulacros")
            .select("*")
            .eq("tutor_id", user.id)
        : Promise.resolve({ data: [] as CarpetaSimulacro[], error: null });

      const [{ data: simsData, error: simsError }, carpetasRes] =
        await Promise.all([simQuery, carpetasPromise]);

      if (simsError) {
        setErrorMessage(`Error cargando simulacros: ${simsError.message}`);
        return;
      }

      const simulacrosList = (simsData ?? []) as Array<
        Pick<
          Simulacro,
          "id" | "titulo" | "fecha_inicio" | "tutor_id" | "carpeta_id" | "salon"
        >
      >;

      if (simulacrosList.length === 0) {
        setStudents([]);
        setSelectedStudentKey(null);
        return;
      }

      const simMap = new Map(simulacrosList.map((s) => [s.id, s]));
      const folderMap = new Map(
        (carpetasRes.data ?? []).map((c) => [c.id, c.nombre])
      );

      const simIds = simulacrosList.map((s) => s.id);
      const allEntregas: EntregaAlumno[] = [];

      for (let i = 0; i < simIds.length; i += 80) {
        const chunk = simIds.slice(i, i + 80);
        const { data: entregasData, error: entregasError } = await supabase
          .from("entregas_alumnos")
          .select("*")
          .in("simulacro_id", chunk)
          .order("enviado_at", { ascending: true });

        if (entregasError) {
          setErrorMessage(
            `Error cargando entregas de alumnos: ${entregasError.message}`
          );
          return;
        }
        if (entregasData) {
          allEntregas.push(...entregasData);
        }
      }

      const grouped = new Map<
        string,
        {
          nombre: string;
          dni: string;
          salones: Set<string>;
          ciclos: Set<string>;
          exams: StudentExamRecord[];
        }
      >();

      for (const entrega of allEntregas) {
        const dniNorm = normalizeDni(entrega.dni_codigo);
        const nameNorm = normalizeName(entrega.nombre_completo);
        const key = dniNorm
          ? `dni:${dniNorm}`
          : `name:${nameNorm || entrega.id}`;

        const sim = simMap.get(entrega.simulacro_id);
        const carpetaNombre =
          sim?.carpeta_id && folderMap.has(sim.carpeta_id)
            ? (folderMap.get(sim.carpeta_id) as string)
            : "Sin carpeta";
        const salonNombre =
          sim?.salon?.trim() || entrega.aula_turno?.trim() || "General";

        const record: StudentExamRecord = {
          entregaId: entrega.id,
          simulacroId: entrega.simulacro_id,
          simulacroTitulo: sim?.titulo ?? "Simulacro",
          fechaIso: entrega.enviado_at || sim?.fecha_inicio || "",
          carpetaNombre,
          salonNombre,
          buenas: Number(entrega.total_buenas ?? 0),
          malas: Number(entrega.total_malas ?? 0),
          blancos: Number(entrega.total_blancos ?? 0),
          puntaje: Number(entrega.puntaje_total ?? 0),
        };

        const existing = grouped.get(key);
        if (existing) {
          existing.exams.push(record);
          if (salonNombre !== "General") existing.salones.add(salonNombre);
          if (carpetaNombre !== "Sin carpeta")
            existing.ciclos.add(carpetaNombre);
          if (!existing.dni && dniNorm) existing.dni = dniNorm;
        } else {
          const salonesSet = new Set<string>();
          if (salonNombre !== "General") salonesSet.add(salonNombre);
          const ciclosSet = new Set<string>();
          if (carpetaNombre !== "Sin carpeta") ciclosSet.add(carpetaNombre);
          grouped.set(key, {
            nombre: entrega.nombre_completo.trim() || "Alumno sin nombre",
            dni: dniNorm,
            salones: salonesSet,
            ciclos: ciclosSet,
            exams: [record],
          });
        }
      }

      const profiles: StudentProfile[] = Array.from(grouped.entries()).map(
        ([key, item]) => {
          const sortedExams = [...item.exams].sort(
            (a, b) =>
              new Date(a.fechaIso).getTime() - new Date(b.fechaIso).getTime()
          );
          const sum = sortedExams.reduce((acc, e) => acc + e.puntaje, 0);
          const max = Math.max(...sortedExams.map((e) => e.puntaje));
          return {
            key,
            nombre: item.nombre,
            dni: item.dni,
            salones: Array.from(item.salones),
            ciclos: Array.from(item.ciclos),
            promedio: sortedExams.length > 0 ? sum / sortedExams.length : 0,
            puntajeMaximo: Number.isFinite(max) ? max : 0,
            exams: sortedExams,
          };
        }
      );

      profiles.sort((a, b) => a.nombre.localeCompare(b.nombre));
      setStudents(profiles);
      setSelectedStudentKey((prev) =>
        prev && profiles.some((p) => p.key === prev)
          ? prev
          : (profiles[0]?.key ?? null)
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Error cargando alumnos."
      );
    } finally {
      if (!silent) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  // Suscripción Realtime a entregas_alumnos y simulacros
  useEffect(() => {
    const supabase = createClient();
    let refreshTimer: number | null = null;

    const scheduleRefresh = () => {
      if (refreshTimer !== null) {
        window.clearTimeout(refreshTimer);
      }
      refreshTimer = window.setTimeout(() => {
        void loadData(true);
      }, 450);
    };

    const channel = supabase
      .channel("admin-alumnos-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "entregas_alumnos" },
        scheduleRefresh
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "simulacros" },
        scheduleRefresh
      )
      .subscribe();

    return () => {
      if (refreshTimer !== null) {
        window.clearTimeout(refreshTimer);
      }
      void supabase.removeChannel(channel);
    };
  }, [loadData]);

  const filteredStudents = useMemo(() => {
    const q = normalizeName(searchQuery);
    const qDni = normalizeDni(searchQuery);
    if (!q && !qDni) return students;
    return students.filter((s) => {
      const nameMatch = normalizeName(s.nombre).includes(q);
      const dniMatch = qDni ? s.dni.includes(qDni) : false;
      return nameMatch || dniMatch;
    });
  }, [students, searchQuery]);

  const activeStudent = useMemo(() => {
    if (filteredStudents.length === 0) return null;
    return (
      filteredStudents.find((s) => s.key === selectedStudentKey) ??
      filteredStudents[0]
    );
  }, [filteredStudents, selectedStudentKey]);

  function handleDownloadBoleta() {
    if (!activeStudent || !isPro) return;
    const rows: StudentReportExamRow[] = activeStudent.exams.map((e) => ({
      fechaIso: e.fechaIso,
      simulacroTitulo: e.simulacroTitulo,
      carpetaNombre: e.carpetaNombre,
      salonNombre: e.salonNombre,
      buenas: e.buenas,
      malas: e.malas,
      blancos: e.blancos,
      puntaje: e.puntaje,
    }));

    exportStudentReportToPdf({
      studentName: activeStudent.nombre,
      studentDni: activeStudent.dni,
      salones: activeStudent.salones,
      ciclos: activeStudent.ciclos,
      promedio: activeStudent.promedio,
      puntajeMaximo: activeStudent.puntajeMaximo,
      exams: rows,
      platformConfig: config,
    });
  }

  return (
    <div className="min-h-[100dvh] bg-app-bg text-app-text">
      <main className="gpu-smooth animate-page-enter mx-auto max-w-6xl px-4 py-6 pb-16 sm:px-6">
        <header className="mb-6 flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <div>
            <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight text-app-text">
              <BeeMark className="h-7 w-7" />
              <span>Alumnos y Evolución</span>
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Consulta el historial académico, curva de evolución y boleta PDF de
              cada estudiante.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={isLoading}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 self-start rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition-opacity hover:opacity-85 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <RefreshCw
              className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
            />
            <span>Actualizar</span>
          </button>
        </header>

        {errorMessage ? (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <p>{errorMessage}</p>
          </div>
        ) : null}

        {isLoading ? (
          <div className="space-y-3" role="status" aria-live="polite">
            <p className="text-xs font-semibold text-slate-500">
              Consolidando historial de alumnos...
            </p>
            <div className="h-40 rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
          </div>
        ) : students.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900">
            <Users className="mx-auto h-10 w-10 text-slate-400" />
            <h2 className="mt-3 text-base font-bold text-slate-900 dark:text-slate-100">
              Aún no hay entregas registradas
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Cuando tus alumnos rindan simulacros, aquí aparecerá su
              seguimiento consolidado.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Columna izquierda: Buscador instantáneo + Lista de alumnos */}
            <aside className="space-y-3 lg:col-span-4">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por nombre o DNI..."
                  aria-label="Buscar alumno por nombre o DNI"
                  className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white pr-3 pl-10 text-sm text-slate-900 focus:border-brand focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <p className="px-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                {filteredStudents.length}{" "}
                {filteredStudents.length === 1
                  ? "alumno encontrado"
                  : "alumnos encontrados"}
              </p>

              <div className="max-h-[65vh] space-y-2 overflow-y-auto pr-1">
                {filteredStudents.map((student) => (
                  <StudentListItem
                    key={student.key}
                    student={student}
                    isSelected={activeStudent?.key === student.key}
                    onSelect={setSelectedStudentKey}
                  />
                ))}
              </div>
            </aside>

            {/* Columna derecha: Ficha Resumen + Curva + Historial */}
            <section className="space-y-5 lg:col-span-8">
              {activeStudent ? (
                <>
                  {/* Ficha Resumen del Alumno (Plan Básico y Pro) */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
                            <UserCheck className="h-5 w-5" />
                          </span>
                          <div>
                            <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                              {activeStudent.nombre}
                            </h2>
                            <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                              DNI / Código:{" "}
                              {activeStudent.dni || "No registrado"}
                            </p>
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap gap-2 text-xs">
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                            <BookOpen className="h-3.5 w-3.5" />
                            Salón:{" "}
                            {activeStudent.salones.length > 0
                              ? activeStudent.salones.join(", ")
                              : "General"}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-3 py-1 font-semibold text-brand-soft-text">
                            Ciclo / Carpeta:{" "}
                            {activeStudent.ciclos.length > 0
                              ? activeStudent.ciclos.join(", ")
                              : "Sin carpeta"}
                          </span>
                        </div>
                      </div>

                      {isPro ? (
                        <button
                          type="button"
                          onClick={handleDownloadBoleta}
                          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-bold text-white transition-opacity hover:bg-brand-hover"
                        >
                          <Download className="h-4 w-4" />
                          <span>Descargar Boleta PDF</span>
                        </button>
                      ) : (
                        <a
                          href={SUPPORT_WHATSAPP_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-bold text-amber-900 transition-opacity hover:opacity-90 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                        >
                          <Lock className="h-4 w-4" />
                          <span>Descargar Boleta PDF</span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-200 px-2 py-0.5 text-[10px] font-extrabold text-amber-950 dark:bg-amber-900 dark:text-amber-100">
                            <Crown className="h-2.5 w-2.5" />
                            Plan Pro
                          </span>
                        </a>
                      )}
                    </div>

                    <div className="mt-5 grid grid-cols-3 gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                      <div>
                        <span className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                          Evaluaciones
                        </span>
                        <p className="mt-0.5 font-mono text-xl font-extrabold text-slate-900 dark:text-slate-100">
                          {activeStudent.exams.length}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                          Promedio General
                        </span>
                        <p className="mt-0.5 font-mono text-xl font-extrabold text-brand">
                          {activeStudent.promedio.toFixed(2)}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                          Puntaje Máximo
                        </span>
                        <p className="mt-0.5 flex items-center gap-1 font-mono text-xl font-extrabold text-emerald-700 dark:text-emerald-400">
                          <Award className="h-4 w-4" />
                          {activeStudent.puntajeMaximo.toFixed(2)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Curva de Evolución Visual (<svg> nativo ultra ligero) */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-slate-100">
                        <TrendingUp className="h-5 w-5 text-brand" />
                        <span>Curva de Evolución</span>
                      </h3>
                      {!isPro ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
                          <Lock className="h-3 w-3" />
                          <Crown className="h-3 w-3" />
                          Plan Pro
                        </span>
                      ) : null}
                    </div>

                    {isPro ? (
                      <EvolutionSvgChart exams={activeStudent.exams} />
                    ) : (
                      <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 p-6 text-center dark:border-amber-800/70 dark:bg-amber-950/20">
                        <Lock className="mx-auto h-7 w-7 text-amber-600 dark:text-amber-400" />
                        <p className="mt-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                          Visualiza la curva de progreso y descarga Boletas PDF
                          con el Plan Pro
                        </p>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                          Comparte el reporte gráfico de evolución por WhatsApp
                          con padres y estudiantes en un clic.
                        </p>
                        <a
                          href={SUPPORT_WHATSAPP_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-600 px-4 text-xs font-bold text-white hover:bg-amber-700"
                        >
                          <Crown className="h-3.5 w-3.5" />
                          <span>Actualizar a Plan Pro</span>
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Historial Cronológico de Exámenes (Plan Básico y Pro) */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                    <h3 className="mb-3 flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-slate-100">
                      <Calendar className="h-5 w-5 text-brand" />
                      <span>Historial Cronológico de Exámenes</span>
                    </h3>

                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800 dark:text-slate-400">
                            <th className="py-2.5 pr-3 font-bold">Fecha</th>
                            <th className="py-2.5 pr-3 font-bold">Simulacro</th>
                            <th className="py-2.5 pr-3 font-bold">
                              Carpeta / Salón
                            </th>
                            <th className="py-2.5 pr-3 text-center font-bold">
                              A / E / B
                            </th>
                            <th className="py-2.5 text-right font-bold">
                              Puntaje
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {activeStudent.exams.map((exam) => (
                            <tr key={exam.entregaId}>
                              <td className="py-3 pr-3 text-xs text-slate-600 dark:text-slate-400">
                                {formatDateTimeFull(exam.fechaIso)}
                              </td>
                              <td className="py-3 pr-3 font-semibold text-slate-900 dark:text-slate-100">
                                {exam.simulacroTitulo}
                              </td>
                              <td className="py-3 pr-3 text-xs text-slate-600 dark:text-slate-400">
                                <span>{exam.carpetaNombre}</span>
                                <span className="block text-[11px] opacity-80">
                                  {exam.salonNombre}
                                </span>
                              </td>
                              <td className="py-3 pr-3 text-center font-mono text-xs">
                                <span className="font-bold text-emerald-700 dark:text-emerald-400">
                                  {exam.buenas}
                                </span>
                                {" / "}
                                <span className="font-bold text-red-600 dark:text-red-400">
                                  {exam.malas}
                                </span>
                                {" / "}
                                <span className="text-slate-500">
                                  {exam.blancos}
                                </span>
                              </td>
                              <td className="py-3 text-right font-mono font-extrabold text-brand">
                                {exam.puntaje.toFixed(2)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
                  No se encontraron alumnos con ese criterio de búsqueda.
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
