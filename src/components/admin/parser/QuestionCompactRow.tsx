"use client";

import { memo } from "react";
import {
  ArrowDown,
  ArrowUp,
  Award,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  Trash2,
} from "lucide-react";
import { ResilientImage } from "@/components/shared/ResilientImage";
import {
  getActitudinalPuntajes,
  isActitudinalQuestion,
} from "@/lib/scoreCalculator";
import {
  CLAVE_OPTIONS,
  type QuestionEditorCardProps,
} from "@/components/admin/parser/parserTypes";

export const QuestionCompactRow = memo(function QuestionCompactRow({
  question,
  index,
  isFirst,
  isLast,
  isExpanded,
  bloques,
  defaultBlockId,
  isUploadingImage,
  imagePreviewUrl,
  imageError,
  onToggleExpand,
  onUpdateQuestion,
  onRemoveImage,
  onUpdateAlternative,
  onToggleActitudinal,
  onUpdateActitudinalScore,
  onMoveQuestion,
  onDeleteQuestion,
  onImagePaste,
  onImageInputChange,
}: QuestionEditorCardProps) {
  const selectedBlockValid = bloques.some(
    (b) => b.tempId === question.bloque_temp_id
  );
  const isActitudinal = isActitudinalQuestion(question.alternativas);
  const actitudinalScores = isActitudinal
    ? getActitudinalPuntajes(question.alternativas)
    : null;
  const hasKey = question.clave_correcta != null;
  const blockName =
    bloques.find((b) => b.tempId === (selectedBlockValid ? question.bloque_temp_id : defaultBlockId))?.nombre ||
    `Bloque ${question.numero_pregunta}`;
  const preview = (question.enunciado || "").trim() || "(Sin enunciado)";
  const displayImageUrl = imagePreviewUrl ?? question.imagen_url ?? null;
  const hasImage = Boolean(displayImageUrl);

  return (
    <article
      className={`exam-question-card list-virtual-auto rounded-xl border border-slate-200 bg-white shadow-xs ${index < 8 ? "animate-fade-in-up" : ""} ${isExpanded ? "p-4" : "px-3 py-2.5 sm:px-4"}`}
      style={index < 8 ? { animationDelay: `${index * 30}ms` } : undefined}
      tabIndex={isExpanded ? 0 : undefined}
      onPaste={isExpanded ? (event) => onImagePaste(question.tempId, event) : undefined}
    >
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-2">
            <span className={`inline-block h-2.5 w-2.5 rounded-full ${hasKey ? "bg-emerald-500" : "bg-amber-400"}`} aria-hidden="true" />
            <span className="text-sm font-bold text-slate-900">#{question.numero_pregunta}</span>
          </div>
          <span className="inline-flex max-w-[180px] items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 truncate">
            {blockName}
          </span>
          {hasImage ? (
            <span
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-brand-border bg-brand-soft text-brand-soft-text"
              title={isUploadingImage ? "Subiendo imagen..." : "Pregunta con imagen adjunta"}
            >
              {isUploadingImage ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ImageIcon className="h-3.5 w-3.5" />
              )}
            </span>
          ) : null}
          <p className="min-w-0 flex-1 text-sm text-slate-600 truncate" title={preview}>
            {preview}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {!isActitudinal ? (
            <div className="flex items-center gap-1">
              {CLAVE_OPTIONS.map((clave) => {
                const isCorrect = question.clave_correcta === clave;
                return (
                  <button
                    key={clave}
                    type="button"
                    onClick={() => onUpdateQuestion(question.tempId, { clave_correcta: clave })}
                    className={`min-h-[36px] min-w-[36px] rounded-lg border text-xs font-bold transition-colors ${isCorrect ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"}`}
                    title={`Marcar clave ${clave}`}
                  >
                    {clave}
                  </button>
                );
              })}
            </div>
          ) : (
            <span className="inline-flex min-h-[36px] items-center rounded-lg border border-amber-300 bg-amber-50 px-2.5 text-[11px] font-bold text-amber-900">
              Actitudinal
            </span>
          )}
          <button type="button" onClick={() => onToggleExpand(question.tempId)} className="inline-flex min-h-[36px] items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100">
            {isExpanded ? "Listo" : "Editar"}
          </button>
          <button type="button" onClick={() => onDeleteQuestion(question.tempId)} title="Eliminar pregunta" className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-red-200 bg-white text-red-700 hover:bg-red-50">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {isExpanded ? (
        <>
          <div className="mt-3 flex flex-col gap-3 border-b border-slate-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-4 sm:items-center">
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-slate-700">N°</label>
                <input
                  type="number"
                  min={1}
                  value={question.numero_pregunta}
                  onChange={(event) => {
                    const parsed = Number.parseInt(event.target.value, 10);
                    onUpdateQuestion(question.tempId, { numero_pregunta: Number.isFinite(parsed) ? parsed : 1 });
                  }}
                  className="min-h-[44px] w-24 rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-bold text-slate-900"
                />
              </div>

              <select
                value={selectedBlockValid ? question.bloque_temp_id : defaultBlockId}
                onChange={(event) => onUpdateQuestion(question.tempId, { bloque_temp_id: event.target.value })}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-medium text-slate-900"
              >
                {bloques.map((bloque) => (
                  <option key={bloque.tempId} value={bloque.tempId}>{bloque.nombre || `Bloque ${bloque.orden}`}</option>
                ))}
              </select>

              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  list="preuniversitario-cursos-list"
                  value={question.alternativas._curso ?? ""}
                  onChange={(event) => {
                    const val = event.target.value;
                    const nextAlts = { ...question.alternativas };
                    if (val) { nextAlts._curso = val; } else { delete nextAlts._curso; }
                    onUpdateQuestion(question.tempId, { alternativas: nextAlts });
                  }}
                  placeholder="Curso (ej. ÁLGEBRA)"
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-medium text-slate-800"
                />
              </div>

              <input
                type="text"
                value={question.origen_proceso}
                onChange={(event) => onUpdateQuestion(question.tempId, { origen_proceso: event.target.value })}
                placeholder="Origen (ej. CEPRE 2025-1)"
                className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-800"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => onToggleActitudinal(question.tempId, !isActitudinal)} className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors ${isActitudinal ? "border-amber-500 bg-amber-100 text-amber-950" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"}`}>
                <Award className="h-4 w-4" />
                <span>Actitudinal</span>
              </button>
              <button type="button" onClick={() => onMoveQuestion(question.tempId, -1)} disabled={isFirst} title="Mover arriba" className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40">
                <ArrowUp className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => onMoveQuestion(question.tempId, 1)} disabled={isLast} title="Mover abajo" className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40">
                <ArrowDown className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-[1fr_220px]">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-700">Enunciado de la pregunta #{question.numero_pregunta}</label>
              <textarea
                rows={4}
                value={question.enunciado}
                onChange={(event) => onUpdateQuestion(question.tempId, { enunciado: event.target.value })}
                placeholder="Escribe o corrige el enunciado de la pregunta..."
                className="min-h-[110px] w-full resize-y rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 break-words focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
              />
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">Gráfico / Fórmula (Opcional)</p>
                <p className="mt-0.5 text-xs text-slate-500 break-words">Pega (Ctrl+V) un recorte o sube un PNG/JPG/WebP. Se comprime automáticamente.</p>
              </div>

              {displayImageUrl ? (
                <div className="mt-2 space-y-2">
                  <div className="relative">
                    <ResilientImage
                      key={displayImageUrl}
                      src={displayImageUrl}
                      alt={`Gráfico pregunta ${question.numero_pregunta}`}
                      className="max-h-32 w-full rounded-lg border border-slate-200 bg-white object-contain"
                      fallbackClassName="max-h-32 w-full"
                      fallbackText="No se pudo mostrar la imagen"
                    />
                    {isUploadingImage ? (
                      <span className="absolute top-1.5 right-1.5 inline-flex items-center gap-1 rounded-full bg-slate-900/85 px-2 py-1 text-[10px] font-bold text-white">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        <span>Subiendo...</span>
                      </span>
                    ) : null}
                  </div>

                  {imageError ? (
                    <p role="alert" className="text-xs font-semibold text-red-600 break-words">
                      {imageError}
                    </p>
                  ) : null}

                  {isUploadingImage ? (
                    <p className="text-center text-[11px] font-semibold text-slate-500">
                      Comprimiendo y subiendo...
                    </p>
                  ) : (
                    <div className="flex gap-2">
                      <label className="flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-800 hover:bg-slate-100">
                        <ImagePlus className="h-4 w-4 text-brand" />
                        <span>{question.imagen_url ? "Cambiar" : "Reintentar"}</span>
                        <input
                          type="file"
                          accept="image/webp,image/png,image/jpeg"
                          onChange={(event) => onImageInputChange(question.tempId, event)}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => onRemoveImage(question.tempId)}
                        className="min-h-[40px] flex-1 rounded-xl border border-red-200 bg-white px-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        Quitar imagen
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-2 space-y-2">
                  <label className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100">
                    {isUploadingImage ? (
                      <Loader2 className="h-4 w-4 animate-spin text-brand" />
                    ) : (
                      <ImagePlus className="h-4 w-4 text-brand" />
                    )}
                    <span>{isUploadingImage ? "Subiendo..." : "Subir imagen"}</span>
                    <input
                      type="file"
                      accept="image/webp,image/png,image/jpeg"
                      disabled={isUploadingImage}
                      onChange={(event) => onImageInputChange(question.tempId, event)}
                      className="hidden"
                    />
                  </label>
                  {imageError ? (
                    <p role="alert" className="text-xs font-semibold text-red-600 break-words">
                      {imageError}
                    </p>
                  ) : null}
                </div>
              )}
            </div>
          </div>

          {isActitudinal ? (
            <p className="mt-3 text-xs font-semibold text-amber-900">Modo Actitudinal (UNMSM): cada opción suma su puntaje propio (0 pts en contra).</p>
          ) : null}

          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {CLAVE_OPTIONS.map((clave) => {
              const isCorrect = !isActitudinal && question.clave_correcta === clave;
              return (
                <div key={clave} className={`rounded-xl border p-2.5 ${isActitudinal ? "border-amber-300 bg-amber-50/60" : isCorrect ? "border-emerald-500 bg-emerald-50" : "border-slate-200 bg-slate-50"}`}>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800">Opción {clave}</span>
                    {isActitudinal && actitudinalScores ? (
                      <div className="flex items-center gap-1">
                        <span className="text-[11px] font-bold text-amber-900">Pts</span>
                        <input type="number" step="any" value={actitudinalScores[clave]} onChange={(event) => { const parsed = Number.parseFloat(event.target.value); onUpdateActitudinalScore(question.tempId, clave, Number.isFinite(parsed) ? parsed : 0); }} className="min-h-[36px] w-16 rounded-lg border border-amber-300 bg-white px-2 text-xs font-bold text-slate-900" />
                      </div>
                    ) : (
                      <button type="button" onClick={() => onUpdateQuestion(question.tempId, { clave_correcta: clave })} className={`min-h-[36px] rounded-lg px-2.5 text-xs font-bold transition-colors ${isCorrect ? "bg-emerald-700 text-white" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"}`}>
                        {isCorrect ? "Clave" : "Marcar"}
                      </button>
                    )}
                  </div>
                  <input type="text" value={question.alternativas[clave]} onChange={(event) => onUpdateAlternative(question.tempId, clave, event.target.value)} placeholder={`Texto alternativa ${clave}`} className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 break-words focus:border-brand focus:outline-none" />
                </div>
              );
            })}
          </div>
        </>
      ) : null}
    </article>
  );
});
