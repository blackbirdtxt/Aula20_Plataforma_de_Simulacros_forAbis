"use client";

import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from "lucide-react";

export type BloqueDraft = {
  tempId: string;
  nombre: string;
  orden: number;
  puntos_favor: number;
  puntos_contra: number;
  puntos_blanco: number;
};

interface BlockScoreEditorProps {
  bloques: BloqueDraft[];
  onChange: (nextBloques: BloqueDraft[]) => void;
  questionCountByBlock?: Record<string, number>;
}

function createBlockTempId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `blk-${crypto.randomUUID()}`;
  }
  return `blk-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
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
}: BlockScoreEditorProps) {
  function handleUpdate(
    tempId: string,
    patch: Partial<Omit<BloqueDraft, "tempId" | "orden">>
  ) {
    const updated = bloques.map((bloque) =>
      bloque.tempId === tempId ? { ...bloque, ...patch } : bloque
    );
    onChange(updated);
  }

  function handleAddBlock() {
    const nextNumber = bloques.length + 1;
    const next = reindexBlocks([
      ...bloques,
      {
        tempId: createBlockTempId(),
        nombre: `Bloque ${nextNumber}`,
        orden: nextNumber,
        puntos_favor: 20,
        puntos_contra: 0,
        puntos_blanco: 0,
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
    };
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
    blanco: number
  ) {
    handleUpdate(tempId, {
      puntos_favor: favor,
      puntos_contra: contra,
      puntos_blanco: blanco,
    });
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900 break-words">
            Bloques y Reglas de Puntaje
          </h2>
          <p className="mt-1 text-sm text-slate-600 break-words">
            Configura el peso de cada bloque (acierto, error y blanco). Puedes
            duplicar o reordenar bloques antes de guardar.
          </p>
        </div>
        <button
          type="button"
          onClick={handleAddBlock}
          className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover focus:ring-2 focus:ring-brand focus:outline-none"
        >
          <Plus className="h-4 w-4" />
          <span>Agregar bloque</span>
        </button>
      </div>

      <div className="mt-5 space-y-4">
        {bloques.map((bloque, index) => {
          const assignedCount = questionCountByBlock[bloque.tempId] ?? 0;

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
                    Nombre del bloque
                  </label>
                  <input
                    type="text"
                    value={bloque.nombre}
                    onChange={(event) =>
                      handleUpdate(bloque.tempId, { nombre: event.target.value })
                    }
                    placeholder="Ej. Habilidad Verbal"
                    className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-emerald-800">
                    Puntos a favor
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    value={Number.isFinite(bloque.puntos_favor) ? bloque.puntos_favor : 0}
                    onChange={(event) => {
                      const parsed = Number.parseFloat(event.target.value);
                      handleUpdate(bloque.tempId, {
                        puntos_favor: Number.isFinite(parsed) ? parsed : 0,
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
                    step="0.001"
                    value={Number.isFinite(bloque.puntos_contra) ? bloque.puntos_contra : 0}
                    onChange={(event) => {
                      const parsed = Number.parseFloat(event.target.value);
                      handleUpdate(bloque.tempId, {
                        puntos_contra: Number.isFinite(parsed) ? parsed : 0,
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
                    step="0.001"
                    value={Number.isFinite(bloque.puntos_blanco) ? bloque.puntos_blanco : 0}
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
                <span className="text-xs font-medium text-slate-500">
                  Plantillas rápidas:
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
                  onClick={() => applyPresetToBlock(bloque.tempId, 20, -1.125, 0)}
                  className="min-h-[48px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  CEPRE (+20 / -1.125 / 0)
                </button>
                <button
                  type="button"
                  onClick={() => applyPresetToBlock(bloque.tempId, 10, -0.5, 0)}
                  className="min-h-[48px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Mixto (+10 / -0.5 / 0)
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
