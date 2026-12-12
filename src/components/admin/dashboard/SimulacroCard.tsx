import Link from "next/link";
import {
  BarChart3,
  CalendarClock,
  Check,
  Clock,
  Copy,
  FileEdit,
  MessageCircle,
  Pencil,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import type { CarpetaSimulacro, Simulacro } from "@/types/database";
import {
  formatDateTimePeru,
  getEntregasCount,
  getScoringSystemLabel,
  getSimulacroStatus,
  getStatusBadgeClass,
  type SimulacroWithStats,
} from "@/components/admin/dashboard/dashboardUtils";

interface SimulacroCardProps {
  simulacro: SimulacroWithStats;
  nowMs: number;
  assignedFolder?: CarpetaSimulacro;
  carpetas: CarpetaSimulacro[];
  isEditing: boolean;
  editFechaInicio: string;
  editDuracion: string;
  isSavingEdit: boolean;
  isConfirmingDelete: boolean;
  isDeleting: boolean;
  isCopied: boolean;
  isInviteCopied: boolean;
  isMoving: boolean;
  /** Anclas estables para el Tour Guiado (solo en tarjetas destacadas). */
  isFirstCard?: boolean;
  isResultsAnchor?: boolean;
  isCopyAnchor?: boolean;
  onCopyLink: (simulacro: Simulacro) => void;
  onCopyWhatsappInvite: (simulacro: Simulacro) => void;
  onStartQuickEdit: (simulacro: Simulacro) => void;
  onCancelQuickEdit: () => void;
  onChangeEditFechaInicio: (value: string) => void;
  onChangeEditDuracion: (value: string) => void;
  onSaveQuickEdit: (simulacroId: string) => void;
  onRequestDelete: (simulacroId: string) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (simulacroId: string) => void;
  onMoveToFolder: (simulacroId: string, carpetaId: string) => void;
}

export function SimulacroCard({
  simulacro,
  nowMs,
  assignedFolder,
  carpetas,
  isEditing,
  editFechaInicio,
  editDuracion,
  isSavingEdit,
  isConfirmingDelete,
  isDeleting,
  isCopied,
  isInviteCopied,
  isMoving,
  isFirstCard = false,
  isResultsAnchor = false,
  isCopyAnchor = false,
  onCopyLink,
  onCopyWhatsappInvite,
  onStartQuickEdit,
  onCancelQuickEdit,
  onChangeEditFechaInicio,
  onChangeEditDuracion,
  onSaveQuickEdit,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  onMoveToFolder,
}: SimulacroCardProps) {
  const status = getSimulacroStatus(
    simulacro.fecha_inicio,
    simulacro.duracion_minutos,
    nowMs,
    simulacro.modalidad
  );
  const entregasCount = getEntregasCount(simulacro);
  const scoringLabel = getScoringSystemLabel(simulacro.area);

  return (
    <article
      data-tour={isFirstCard ? "simulacro-card-first" : undefined}
      className="gpu-smooth card-hover-lift animate-card-reveal list-virtual-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-transform duration-150 hover:border-brand-border active:scale-[0.99] dark:border-slate-800 dark:bg-slate-900"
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

            {simulacro.area && simulacro.area.trim() !== scoringLabel ? (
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

            {assignedFolder ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: assignedFolder.color }}
                />
                {assignedFolder.nombre}
              </span>
            ) : null}

            {simulacro.salon ? (
              <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                Salón: {simulacro.salon}
              </span>
            ) : null}
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-0.5 font-mono text-xs font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <Users className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
            <span>
              {entregasCount} {entregasCount === 1 ? "alumno" : "alumnos"}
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
              <span>Inicio: {formatDateTimePeru(simulacro.fecha_inicio)}</span>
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
              data-tour={isResultsAnchor ? "results-btn" : undefined}
              className="btn-tactile inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:opacity-90 dark:bg-slate-100 dark:text-slate-900"
            >
              <BarChart3 className="h-4 w-4" />
              <span>Resultados</span>
            </Link>

            <button
              type="button"
              onClick={() => onCopyWhatsappInvite(simulacro)}
              className="btn-tactile inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 text-sm font-semibold text-emerald-900 hover:opacity-90 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
            >
              {isInviteCopied ? (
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
                isEditing ? onCancelQuickEdit() : onStartQuickEdit(simulacro)
              }
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 transition-opacity hover:opacity-85 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Pencil className="h-4 w-4" />
              <span>Horario</span>
            </button>

            <button
              type="button"
              onClick={() => onCopyLink(simulacro)}
              data-tour={isCopyAnchor ? "copy-link-btn" : undefined}
              className="btn-tactile inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 hover:opacity-85 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {isCopied ? (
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

            {carpetas.length > 0 ? (
              <select
                value={assignedFolder ? assignedFolder.id : ""}
                disabled={isMoving}
                onChange={(e) => onMoveToFolder(simulacro.id, e.target.value)}
                aria-label={`Mover ${simulacro.titulo} a carpeta`}
                title="Mover a carpeta"
                className="min-h-[44px] max-w-[180px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 focus:border-brand focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="">Mover a carpeta: Sin carpeta</option>
                {carpetas.map((carpeta) => (
                  <option key={carpeta.id} value={carpeta.id}>
                    {carpeta.nombre}
                  </option>
                ))}
              </select>
            ) : null}
          </div>

          <div className="flex items-center">
            {isConfirmingDelete ? (
              <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-2.5 py-1 dark:border-red-800 dark:bg-red-950/40">
                <span className="text-xs font-bold text-red-900 dark:text-red-200">
                  ¿Eliminar simulacro?
                </span>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => onConfirmDelete(simulacro.id)}
                  className="inline-flex min-h-[38px] items-center justify-center rounded-lg bg-red-700 px-3 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-50"
                >
                  {isDeleting ? "Eliminando..." : "Confirmar"}
                </button>
                <button
                  type="button"
                  onClick={onCancelDelete}
                  aria-label="Cancelar eliminación"
                  className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onRequestDelete(simulacro.id)}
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
                onChange={(event) => onChangeEditFechaInicio(event.target.value)}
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
                onChange={(event) => onChangeEditDuracion(event.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={isSavingEdit}
                onClick={() => onSaveQuickEdit(simulacro.id)}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
              >
                {isSavingEdit ? "Guardando..." : "Guardar"}
              </button>
              <button
                type="button"
                onClick={onCancelQuickEdit}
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
}
