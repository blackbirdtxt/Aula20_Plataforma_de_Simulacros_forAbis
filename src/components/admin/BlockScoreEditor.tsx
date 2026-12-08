"use client";

import {
  ArrowDown,
  ArrowUp,
  Copy,
  Crown,
  Lock,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { usePlatformConfig } from "@/components/shared/PlatformConfigProvider";
import {
  calculateUnacPenalty,
  DEFAULT_ACTITUDINAL_PUNTAJES,
  UNAC_MULTIBLOQUE_COURSES,
} from "@/lib/scoreCalculator";
import type {
  ClaveAlternativa,
  PesosUnacMultiBloque,
  PuntajesActitudinales,
} from "@/types/database";

const CLAVE_OPTIONS: ClaveAlternativa[] = ["A", "B", "C", "D", "E"];

export type SimulacroTemplateId =
  | "personalizado"
  | "unac-multibloque"
  | "unac-bloque-1"
  | "unac-bloque-2"
  | "unac-bloque-3"
  | "unmsm-ordinario";

export type BloqueDraft = {
  tempId: string;
  nombre: string;
  orden: number;
  puntos_favor: number;
  puntos_contra: number;
  puntos_blanco: number;
  penalidad_unac?: boolean;
  cantidad_preguntas?: number;
  rango_inicio?: number;
  rango_fin?: number;
  es_actitudinal?: boolean;
  puntajes_actitudinales?: PuntajesActitudinales;
  pesos_unac?: PesosUnacMultiBloque;
};

type TemplateCourseSpec = {
  nombre: string;
  cantidad: number;
  puntos_favor: number;
  puntos_contra?: number;
  penalidad_unac?: boolean;
  es_actitudinal?: boolean;
  puntajes_actitudinales?: PuntajesActitudinales;
  pesos_unac?: PesosUnacMultiBloque;
};

export type SimulacroTemplateOption = {
  id: SimulacroTemplateId;
  label: string;
  description: string;
  areaSugerida?: string;
};

export const SIMULACRO_TEMPLATES: SimulacroTemplateOption[] = [
  {
    id: "unac-multibloque",
    label: "UNAC — Multi-Bloque Simultáneo (Bloque I, II y III) [100 pts]",
    description:
      "Calcula simultáneamente los 3 puntajes UNAC (Ing./Cienc., Empresariales y Salud/Educ.) según el curso de cada pregunta, con -25% por error.",
    areaSugerida: "UNAC — Multi-Bloque (Bloques I, II y III)",
  },
  {
    id: "unmsm-ordinario",
    label: "UNMSM — Ordinario/Simulacro [2000 pts]",
    description:
      "P1–P10 Actitudinal (A:20, B:16, C:12, D:8, E:4, 0 contra) + P11–P100 (+20 / -1.125 / 0).",
    areaSugerida: "UNMSM — Ordinario",
  },
  {
    id: "personalizado",
    label: "Personalizado / Libre",
    description: "Configuración manual por bloques y pesos editables.",
    areaSugerida: "GENERAL",
  },
  {
    id: "unac-bloque-1",
    label: "UNAC — Solo Bloque I (Ing./Cienc.) [100 pts]",
    description:
      "14 cursos (100 preg.): Ciencias/Mat. 1.33, Básicas/Hum. 1.00, Aptitud 0.67 (-25% contra).",
    areaSugerida: "UNAC — Bloque I (Ingeniería/Ciencias)",
  },
  {
    id: "unac-bloque-2",
    label: "UNAC — Solo Bloque II (Empresariales) [100 pts]",
    description:
      "14 cursos (100 preg.): Mat. 0.67, Trig. 0.63, Ciencias 1.00, Letras 2.00, Aptitud 0.67 (-25% contra).",
    areaSugerida: "UNAC — Bloque II (Empresariales)",
  },
  {
    id: "unac-bloque-3",
    label: "UNAC — Solo Bloque III (Salud/Educación) [100 pts]",
    description:
      "14 cursos (100 preg.): Mat. 0.67, Trig. 0.63, Ciencias 1.50, Letras 1.50, Aptitud 0.67 (-25% contra).",
    areaSugerida: "UNAC — Bloque III (Salud/Educación)",
  },
];

const UNAC_COURSE_COUNTS: Array<{ nombre: string; cantidad: number }> = [
  { nombre: "Aritmética", cantidad: 4 },
  { nombre: "Estadística", cantidad: 3 },
  { nombre: "Álgebra", cantidad: 9 },
  { nombre: "Geometría", cantidad: 9 },
  { nombre: "Trigonometría", cantidad: 5 },
  { nombre: "Física", cantidad: 7 },
  { nombre: "Química", cantidad: 7 },
  { nombre: "Biología", cantidad: 6 },
  { nombre: "Lenguaje y Lit.", cantidad: 9 },
  { nombre: "Geografía y Eco.", cantidad: 6 },
  { nombre: "Historia", cantidad: 5 },
  { nombre: "Lógico Mat.", cantidad: 10 },
  { nombre: "Com. Verbal", cantidad: 10 },
  { nombre: "Com. Valores", cantidad: 10 },
];

const UNAC_WEIGHTS: Record<
  "unac-bloque-1" | "unac-bloque-2" | "unac-bloque-3",
  number[]
> = {
  "unac-bloque-1": [
    1.33, 1.33, 1.33, 1.33, 1.33, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 0.67, 0.67,
    0.67,
  ],
  "unac-bloque-2": [
    0.67, 0.67, 0.67, 0.67, 0.63, 1.0, 1.0, 1.0, 2.0, 2.0, 2.0, 0.67, 0.67,
    0.67,
  ],
  "unac-bloque-3": [
    0.67, 0.67, 0.67, 0.67, 0.63, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 0.67, 0.67,
    0.67,
  ],
};

function createBlockTempId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `blk-${crypto.randomUUID()}`;
  }
  return `blk-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function buildBlocksFromSpecs(specs: TemplateCourseSpec[]): BloqueDraft[] {
  let cursor = 1;
  return specs.map((spec, index) => {
    const start = cursor;
    const end = cursor + spec.cantidad - 1;
    cursor = end + 1;
    const penalidadUnac = spec.penalidad_unac ?? false;
    const contra = penalidadUnac
      ? calculateUnacPenalty(spec.puntos_favor)
      : (spec.puntos_contra ?? 0);

    return {
      tempId: createBlockTempId(),
      nombre: spec.nombre,
      orden: index + 1,
      puntos_favor: spec.puntos_favor,
      puntos_contra: contra,
      puntos_blanco: 0,
      penalidad_unac: penalidadUnac,
      cantidad_preguntas: spec.cantidad,
      rango_inicio: start,
      rango_fin: end,
      es_actitudinal: spec.es_actitudinal ?? false,
      puntajes_actitudinales: spec.puntajes_actitudinales
        ? { ...spec.puntajes_actitudinales }
        : undefined,
      pesos_unac: spec.pesos_unac ? { ...spec.pesos_unac } : undefined,
    };
  });
}

export function buildTemplateBloques(
  templateId: SimulacroTemplateId
): BloqueDraft[] {
  if (templateId === "unac-multibloque") {
    return buildBlocksFromSpecs(
      UNAC_MULTIBLOQUE_COURSES.map((course) => ({
        nombre: course.nombre,
        cantidad: course.cantidad,
        puntos_favor: course.b1,
        penalidad_unac: true,
        pesos_unac: { b1: course.b1, b2: course.b2, b3: course.b3 },
      }))
    );
  }

  if (
    templateId === "unac-bloque-1" ||
    templateId === "unac-bloque-2" ||
    templateId === "unac-bloque-3"
  ) {
    const weights = UNAC_WEIGHTS[templateId];
    return buildBlocksFromSpecs(
      UNAC_COURSE_COUNTS.map((course, idx) => ({
        nombre: course.nombre,
        cantidad: course.cantidad,
        puntos_favor: weights[idx] ?? 1,
        penalidad_unac: true,
      }))
    );
  }

  if (templateId === "unmsm-ordinario") {
    return buildBlocksFromSpecs([
      {
        nombre: "Actitudinal (P1–P10)",
        cantidad: 10,
        puntos_favor: 20,
        puntos_contra: 0,
        penalidad_unac: false,
        es_actitudinal: true,
        puntajes_actitudinales: { ...DEFAULT_ACTITUDINAL_PUNTAJES },
      },
      {
        nombre: "Habilidades y Conocimientos (P11–P100)",
        cantidad: 90,
        puntos_favor: 20,
        puntos_contra: -1.125,
        penalidad_unac: false,
      },
    ]);
  }

  return [
    {
      tempId: createBlockTempId(),
      nombre: "Habilidades (Verbal y Lógico-Matemática)",
      orden: 1,
      puntos_favor: 20,
      puntos_contra: 0,
      puntos_blanco: 0,
      penalidad_unac: false,
    },
    {
      tempId: createBlockTempId(),
      nombre: "Conocimientos",
      orden: 2,
      puntos_favor: 20,
      puntos_contra: 0,
      puntos_blanco: 0,
      penalidad_unac: false,
    },
  ];
}

interface BlockScoreEditorProps {
  bloques: BloqueDraft[];
  onChange: (nextBloques: BloqueDraft[]) => void;
  questionCountByBlock?: Record<string, number>;
  selectedTemplateId?: SimulacroTemplateId;
  onApplyTemplate?: (
    templateId: SimulacroTemplateId,
    nextBloques: BloqueDraft[]
  ) => void;
  onSyncActitudinalBlock?: (bloque: BloqueDraft) => void;
}

function reindexBlocks(list: BloqueDraft[]): BloqueDraft[] {
  return list.map((bloque, index) => ({
    ...bloque,
    orden: index + 1,
  }));
}

export function BlockScoreEditor({
  bloques,
  onChange,
  questionCountByBlock = {},
  selectedTemplateId = "personalizado",
  onApplyTemplate,
  onSyncActitudinalBlock,
}: BlockScoreEditorProps) {
  const { config } = usePlatformConfig();
  const isBasico = config.plan === "basico";
  function handleUpdate(
    tempId: string,
    patch: Partial<Omit<BloqueDraft, "tempId" | "orden">>
  ) {
    const updated = bloques.map((bloque) => {
      if (bloque.tempId !== tempId) return bloque;
      const merged: BloqueDraft = { ...bloque, ...patch };
      if (
        merged.penalidad_unac &&
        patch.puntos_favor !== undefined &&
        patch.puntos_contra === undefined
      ) {
        merged.puntos_contra = calculateUnacPenalty(merged.puntos_favor);
      }
      return merged;
    });
    onChange(updated);
  }

  function handleSelectTemplate(templateId: SimulacroTemplateId) {
    const nextBloques = buildTemplateBloques(templateId);
    if (onApplyTemplate) {
      onApplyTemplate(templateId, nextBloques);
    } else {
      onChange(nextBloques);
    }
  }

  function handleAddBlock() {
    const nextNumber = bloques.length + 1;
    const useMultiBloque =
      selectedTemplateId === "unac-multibloque" ||
      bloques.some((b) => Boolean(b.pesos_unac));
    const next = reindexBlocks([
      ...bloques,
      {
        tempId: createBlockTempId(),
        nombre: `Bloque ${nextNumber}`,
        orden: nextNumber,
        puntos_favor: useMultiBloque ? 1 : 20,
        puntos_contra: useMultiBloque ? calculateUnacPenalty(1) : 0,
        puntos_blanco: 0,
        penalidad_unac: useMultiBloque,
        ...(useMultiBloque ? { pesos_unac: { b1: 1, b2: 1, b3: 1 } } : {}),
      },
    ]);
    onChange(next);
  }

  function handleDuplicateBlock(index: number) {
    const source = bloques[index];
    if (!source) return;
    const copy: BloqueDraft = {
      ...source,
      tempId: createBlockTempId(),
      nombre: `${source.nombre} (Copia)`,
      puntajes_actitudinales: source.puntajes_actitudinales
        ? { ...source.puntajes_actitudinales }
        : undefined,
      pesos_unac: source.pesos_unac ? { ...source.pesos_unac } : undefined,
    };
    if ("persistedId" in copy) {
      delete (copy as { persistedId?: string }).persistedId;
    }
    const nextList = [...bloques];
    nextList.splice(index + 1, 0, copy);
    onChange(reindexBlocks(nextList));
  }

  function handleRemoveBlock(tempId: string) {
    if (bloques.length <= 1) return;
    const filtered = bloques.filter((bloque) => bloque.tempId !== tempId);
    onChange(reindexBlocks(filtered));
  }

  function handleMove(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= bloques.length) return;
    const nextList = [...bloques];
    const [item] = nextList.splice(index, 1);
    nextList.splice(targetIndex, 0, item);
    onChange(reindexBlocks(nextList));
  }

  function applyPresetToBlock(
    tempId: string,
    favor: number,
    contra: number,
    blanco: number,
    penalidadUnac = false
  ) {
    handleUpdate(tempId, {
      puntos_favor: favor,
      puntos_contra: contra,
      puntos_blanco: blanco,
      penalidad_unac: penalidadUnac,
    });
  }

  const activeTemplateInfo = SIMULACRO_TEMPLATES.find(
    (t) => t.id === selectedTemplateId
  );

  const isMultiBloqueActive =
    selectedTemplateId === "unac-multibloque" ||
    bloques.some((b) => Boolean(b.pesos_unac));

  const templateSummary = bloques.reduce(
    (acc, b) => {
      const count = b.cantidad_preguntas ?? 0;
      const maxPerQ =
        b.es_actitudinal && b.puntajes_actitudinales
          ? Math.max(...Object.values(b.puntajes_actitudinales))
          : b.puntos_favor;
      return {
        preguntas: acc.preguntas + count,
        puntos: acc.puntos + count * maxPerQ,
        b1: acc.b1 + count * (b.pesos_unac?.b1 ?? b.puntos_favor),
        b2: acc.b2 + count * (b.pesos_unac?.b2 ?? b.puntos_favor),
        b3: acc.b3 + count * (b.pesos_unac?.b3 ?? b.puntos_favor),
      };
    },
    { preguntas: 0, puntos: 0, b1: 0, b2: 0, b3: 0 }
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900 break-words">
            Bloques, Cursos y Reglas de Puntaje
          </h2>
          <p className="mt-1 text-sm text-slate-600 break-words">
            Usa una plantilla oficial de 1 clic (editable) o configura tus
            propios cursos/bloques, penalidad UNAC (-25%) y modo actitudinal.
          </p>
        </div>
        <button
          type="button"
          onClick={handleAddBlock}
          className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover focus:ring-2 focus:ring-brand focus:outline-none"
        >
          <Plus className="h-4 w-4" />
          <span>Agregar bloque / curso</span>
        </button>
      </div>

      {/* Selector rápido de Plantillas Oficiales */}
      <div className="mt-4 rounded-xl border border-brand-border bg-brand-soft/40 p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-brand-soft-text">
            <Sparkles className="h-4 w-4" />
            <span>Plantillas Oficiales de 1 Clic (editables)</span>
          </div>
          {templateSummary.preguntas > 0 ? (
            <span className="inline-flex items-center rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-800 shadow-2xs">
              {isMultiBloqueActive
                ? `Meta: ${templateSummary.preguntas} preg. · B1: ${templateSummary.b1.toFixed(2)} · B2: ${templateSummary.b2.toFixed(2)} · B3: ${templateSummary.b3.toFixed(2)} pts`
                : `Meta plantilla: ${templateSummary.preguntas} preg. · ${templateSummary.puntos.toFixed(2)} pts máx.`}
            </span>
          ) : null}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {SIMULACRO_TEMPLATES.map((tpl) => {
            const isActive = selectedTemplateId === tpl.id;
            const isProTemplate =
              tpl.id === "unac-multibloque" || tpl.id === "unmsm-ordinario";
            const isLocked = isBasico && isProTemplate;
            return (
              <button
                key={tpl.id}
                type="button"
                disabled={isLocked}
                onClick={() => {
                  if (!isLocked) handleSelectTemplate(tpl.id);
                }}
                className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl border px-3.5 py-2 text-left text-xs font-bold transition-colors ${
                  isLocked
                    ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-500 opacity-80"
                    : isActive
                      ? "border-brand bg-brand text-white shadow-xs"
                      : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                }`}
              >
                <span>{tpl.label}</span>
                {isLocked ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                    <Crown className="h-3 w-3" />
                    Plan Pro
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {activeTemplateInfo ? (
          <p className="mt-2.5 text-xs text-slate-700 break-words">
            {activeTemplateInfo.description}
          </p>
        ) : null}
      </div>

      <div className="mt-5 space-y-4">
        {bloques.map((bloque, index) => {
          const assignedCount = questionCountByBlock[bloque.tempId] ?? 0;
          const isUnacPenalty = Boolean(bloque.penalidad_unac);
          const actitudinalWeights =
            bloque.puntajes_actitudinales ?? DEFAULT_ACTITUDINAL_PUNTAJES;

          return (
            <div
              key={bloque.tempId}
              className="rounded-xl border border-slate-200 bg-slate-50 p-4"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex h-7 items-center rounded-lg bg-brand-soft px-2.5 text-xs font-bold text-brand-soft-text">
                    Orden #{bloque.orden}
                  </span>
                  <span className="inline-flex h-7 items-center rounded-lg bg-slate-200 px-2.5 text-xs font-semibold text-slate-700">
                    {assignedCount}{" "}
                    {assignedCount === 1 ? "pregunta" : "preguntas"}
                  </span>
                  {bloque.rango_inicio && bloque.rango_fin ? (
                    <span className="inline-flex h-7 items-center rounded-lg bg-sky-100 px-2.5 text-xs font-semibold text-sky-900">
                      Meta: {bloque.cantidad_preguntas} preg. (P
                      {bloque.rango_inicio}–P{bloque.rango_fin})
                    </span>
                  ) : null}
                  {bloque.es_actitudinal ? (
                    <span className="inline-flex h-7 items-center rounded-lg bg-amber-100 px-2.5 text-xs font-bold text-amber-900">
                      Actitudinal UNMSM
                    </span>
                  ) : null}
                  {bloque.pesos_unac ? (
                    <span className="inline-flex h-7 items-center rounded-lg bg-emerald-100 px-2.5 text-xs font-bold text-emerald-900">
                      Multi-Bloque I/II/III
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleMove(index, -1)}
                    disabled={index === 0}
                    title="Subir bloque"
                    className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-slate-300 bg-white px-3 text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMove(index, 1)}
                    disabled={index === bloques.length - 1}
                    title="Bajar bloque"
                    className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-slate-300 bg-white px-3 text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDuplicateBlock(index)}
                    className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-100"
                  >
                    <Copy className="h-4 w-4" />
                    <span>Duplicar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveBlock(bloque.tempId)}
                    disabled={bloques.length <= 1}
                    title="Eliminar bloque"
                    className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-red-200 bg-white px-3 text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="sm:col-span-2 lg:col-span-1">
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                    Nombre del curso / bloque
                  </label>
                  <input
                    type="text"
                    value={bloque.nombre}
                    onChange={(event) =>
                      handleUpdate(bloque.tempId, { nombre: event.target.value })
                    }
                    placeholder="Ej. Álgebra o Habilidad Verbal"
                    className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-emerald-800">
                    Puntos a favor
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={
                      Number.isFinite(bloque.puntos_favor)
                        ? bloque.puntos_favor
                        : 0
                    }
                    onChange={(event) => {
                      const parsed = Number.parseFloat(event.target.value);
                      const nextFavor = Number.isFinite(parsed) ? parsed : 0;
                      handleUpdate(bloque.tempId, {
                        puntos_favor: nextFavor,
                        ...(bloque.pesos_unac
                          ? {
                              pesos_unac: {
                                ...bloque.pesos_unac,
                                b1: nextFavor,
                              },
                            }
                          : {}),
                      });
                    }}
                    className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-red-800">
                    Puntos en contra
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={
                      Number.isFinite(bloque.puntos_contra)
                        ? bloque.puntos_contra
                        : 0
                    }
                    onChange={(event) => {
                      const parsed = Number.parseFloat(event.target.value);
                      handleUpdate(bloque.tempId, {
                        puntos_contra: Number.isFinite(parsed) ? parsed : 0,
                        penalidad_unac: false,
                      });
                    }}
                    className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                    Puntos en blanco
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={
                      Number.isFinite(bloque.puntos_blanco)
                        ? bloque.puntos_blanco
                        : 0
                    }
                    onChange={(event) => {
                      const parsed = Number.parseFloat(event.target.value);
                      handleUpdate(bloque.tempId, {
                        puntos_blanco: Number.isFinite(parsed) ? parsed : 0,
                      });
                    }}
                    className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <label
                  className={`inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl border px-3 text-xs font-bold transition-colors ${
                    isUnacPenalty
                      ? "border-brand bg-brand-soft text-brand-soft-text"
                      : "border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isUnacPenalty}
                    onChange={(event) => {
                      const checked = event.target.checked;
                      handleUpdate(bloque.tempId, {
                        penalidad_unac: checked,
                        puntos_contra: checked
                          ? calculateUnacPenalty(bloque.puntos_favor)
                          : bloque.puntos_contra,
                      });
                    }}
                    className="h-4 w-4 accent-brand"
                  />
                  <span>Penalidad UNAC (-25% del peso)</span>
                </label>

                <label
                  className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl border px-3 text-xs font-bold transition-colors ${
                    isBasico
                      ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-500 opacity-80"
                      : bloque.es_actitudinal
                        ? "cursor-pointer border-amber-500 bg-amber-50 text-amber-900"
                        : "cursor-pointer border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
                  }`}
                >
                  <input
                    type="checkbox"
                    disabled={isBasico}
                    checked={Boolean(bloque.es_actitudinal)}
                    onChange={(event) => {
                      if (isBasico) return;
                      const checked = event.target.checked;
                      handleUpdate(bloque.tempId, {
                        es_actitudinal: checked,
                        puntos_contra: checked ? 0 : bloque.puntos_contra,
                        penalidad_unac: checked ? false : bloque.penalidad_unac,
                        puntajes_actitudinales: checked
                          ? {
                              ...(bloque.puntajes_actitudinales ??
                                DEFAULT_ACTITUDINAL_PUNTAJES),
                            }
                          : bloque.puntajes_actitudinales,
                      });
                    }}
                    className="h-4 w-4 accent-amber-600"
                  />
                  <span>Actitudinal por alternativa (UNMSM)</span>
                  {isBasico ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                      <Lock className="h-2.5 w-2.5" />
                      Plan Pro
                    </span>
                  ) : null}
                </label>

                <span className="text-xs font-medium text-slate-500">
                  Rápidos:
                </span>
                <button
                  type="button"
                  onClick={() => applyPresetToBlock(bloque.tempId, 20, 0, 0)}
                  className="min-h-[48px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  UNMSM (+20 / 0 / 0)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyPresetToBlock(bloque.tempId, 20, -1.125, 0)
                  }
                  className="min-h-[48px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  CEPRE (+20 / -1.125 / 0)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyPresetToBlock(bloque.tempId, 10, -0.5, 0)
                  }
                  className="min-h-[48px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Mixto (+10 / -0.5 / 0)
                </button>
              </div>

              {bloque.pesos_unac ? (
                <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                  <p className="text-xs font-bold text-emerald-950">
                    Pesos Simultáneos UNAC por Bloque (Penalidad -25% automática
                    por error · 0 blanco)
                  </p>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-emerald-900">
                        Bloque I (Ing./Cienc.)
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={bloque.pesos_unac.b1}
                        onChange={(event) => {
                          const parsed = Number.parseFloat(event.target.value);
                          const val = Number.isFinite(parsed) ? parsed : 0;
                          handleUpdate(bloque.tempId, {
                            puntos_favor: val,
                            puntos_contra: calculateUnacPenalty(val),
                            penalidad_unac: true,
                            pesos_unac: { ...bloque.pesos_unac!, b1: val },
                          });
                        }}
                        className="min-h-[42px] w-full rounded-lg border border-emerald-300 bg-white px-2.5 text-sm font-bold text-slate-900"
                      />
                      <span className="mt-0.5 block font-mono text-[11px] text-red-700">
                        Contra: {calculateUnacPenalty(bloque.pesos_unac.b1)}
                      </span>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-emerald-900">
                        Bloque II (Empresariales)
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={bloque.pesos_unac.b2}
                        onChange={(event) => {
                          const parsed = Number.parseFloat(event.target.value);
                          const val = Number.isFinite(parsed) ? parsed : 0;
                          handleUpdate(bloque.tempId, {
                            pesos_unac: { ...bloque.pesos_unac!, b2: val },
                          });
                        }}
                        className="min-h-[42px] w-full rounded-lg border border-emerald-300 bg-white px-2.5 text-sm font-bold text-slate-900"
                      />
                      <span className="mt-0.5 block font-mono text-[11px] text-red-700">
                        Contra: {calculateUnacPenalty(bloque.pesos_unac.b2)}
                      </span>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-emerald-900">
                        Bloque III (Salud/Educ.)
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={bloque.pesos_unac.b3}
                        onChange={(event) => {
                          const parsed = Number.parseFloat(event.target.value);
                          const val = Number.isFinite(parsed) ? parsed : 0;
                          handleUpdate(bloque.tempId, {
                            pesos_unac: { ...bloque.pesos_unac!, b3: val },
                          });
                        }}
                        className="min-h-[42px] w-full rounded-lg border border-emerald-300 bg-white px-2.5 text-sm font-bold text-slate-900"
                      />
                      <span className="mt-0.5 block font-mono text-[11px] text-red-700">
                        Contra: {calculateUnacPenalty(bloque.pesos_unac.b3)}
                      </span>
                    </div>
                  </div>
                </div>
              ) : null}

              {bloque.es_actitudinal ? (
                <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50/70 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-amber-950">
                      Puntajes Actitudinales por Alternativa (0 pts en contra)
                    </p>
                    {onSyncActitudinalBlock ? (
                      <button
                        type="button"
                        onClick={() => onSyncActitudinalBlock(bloque)}
                        className="min-h-[38px] rounded-lg border border-amber-600 bg-white px-3 text-xs font-bold text-amber-900 hover:bg-amber-100"
                      >
                        Aplicar a preguntas de este bloque
                      </button>
                    ) : null}
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {CLAVE_OPTIONS.map((clave) => (
                      <div key={clave}>
                        <label className="mb-1 block text-[11px] font-bold text-amber-900">
                          Opción {clave}
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={actitudinalWeights[clave]}
                          onChange={(event) => {
                            const parsed = Number.parseFloat(
                              event.target.value
                            );
                            handleUpdate(bloque.tempId, {
                              puntajes_actitudinales: {
                                ...actitudinalWeights,
                                [clave]: Number.isFinite(parsed) ? parsed : 0,
                              },
                            });
                          }}
                          className="min-h-[44px] w-full rounded-lg border border-amber-300 bg-white px-2.5 text-sm font-bold text-slate-900"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
