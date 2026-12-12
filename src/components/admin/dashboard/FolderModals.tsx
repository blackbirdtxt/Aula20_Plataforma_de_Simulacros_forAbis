import type { FormEvent } from "react";
import { Check, FolderPlus, X } from "lucide-react";
import type { CarpetaSimulacro } from "@/types/database";
import { FOLDER_COLORS } from "@/components/admin/dashboard/dashboardUtils";

interface CreateFolderModalProps {
  open: boolean;
  folderName: string;
  onChangeFolderName: (value: string) => void;
  color: string;
  onChangeColor: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}

export function CreateFolderModal({
  open,
  folderName,
  onChangeFolderName,
  color,
  onChangeColor,
  onSubmit,
  onClose,
}: CreateFolderModalProps) {
  if (!open) return null;

  return (
    <div
      className="animate-backdrop-fade fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-create-folder-title"
    >
      <div className="animate-modal-pop w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-lg dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="modal-create-folder-title"
            className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-slate-100"
          >
            <FolderPlus className="h-5 w-5 text-brand" />
            <span>Nueva Carpeta</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="new-folder-name"
              className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300"
            >
              Nombre de la carpeta *
            </label>
            <input
              id="new-folder-name"
              type="text"
              required
              autoFocus
              value={folderName}
              onChange={(e) => onChangeFolderName(e.target.value)}
              placeholder="Ej. CEPRE UNAC, Ciclo Regular"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-brand focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <span className="mb-2 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Color identificador
            </span>
            <div className="flex flex-wrap gap-2">
              {FOLDER_COLORS.map((colorOption) => {
                const selected = color === colorOption.value;
                return (
                  <button
                    key={colorOption.value}
                    type="button"
                    onClick={() => onChangeColor(colorOption.value)}
                    title={colorOption.label}
                    aria-label={colorOption.label}
                    className={`flex h-9 w-9 items-center justify-center rounded-full border-2 transition-transform ${
                      selected
                        ? "scale-110 border-slate-900 dark:border-white"
                        : "border-transparent opacity-85 hover:opacity-100"
                    }`}
                    style={{ backgroundColor: colorOption.value }}
                  >
                    {selected ? (
                      <Check className="h-4 w-4 text-white" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-brand px-4 text-sm font-bold text-white hover:bg-brand-hover"
            >
              Crear carpeta
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface DeleteFolderModalProps {
  folder: CarpetaSimulacro | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteFolderModal({
  folder,
  onCancel,
  onConfirm,
}: DeleteFolderModalProps) {
  if (!folder) return null;

  return (
    <div
      className="animate-backdrop-fade fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-delete-folder-title"
    >
      <div className="animate-modal-pop w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-lg dark:border-slate-700 dark:bg-slate-900">
        <h2
          id="modal-delete-folder-title"
          className="text-base font-extrabold text-slate-900 dark:text-slate-100"
        >
          ¿Eliminar carpeta &ldquo;{folder.nombre}&rdquo;?
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Los exámenes dentro de esta carpeta{" "}
          <strong className="text-slate-900 dark:text-white">
            NO se borrarán
          </strong>
          ; pasarán automáticamente a{" "}
          <strong className="text-slate-900 dark:text-white">
            &ldquo;Sin carpeta&rdquo;
          </strong>
          .
        </p>
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-red-600 px-4 text-sm font-bold text-white hover:bg-red-700"
          >
            Sí, eliminar carpeta
          </button>
        </div>
      </div>
    </div>
  );
}

interface FolderStatusOverlayProps {
  message: string | null;
}

export function FolderStatusOverlay({ message }: FolderStatusOverlayProps) {
  if (!message) return null;

  return (
    <div
      className="animate-backdrop-fade fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="status"
      aria-live="polite"
    >
      <div className="animate-modal-pop flex flex-col items-center rounded-2xl border border-slate-200 bg-white px-7 py-6 text-center shadow-lg dark:border-slate-700 dark:bg-slate-900">
        <div className="mb-3 flex items-center gap-2">
          <span
            className="loading-wave-char h-3 w-3 rounded-full bg-brand"
            style={{ animationDelay: "0ms" }}
          />
          <span
            className="loading-wave-char h-3 w-3 rounded-full bg-brand"
            style={{ animationDelay: "140ms" }}
          />
          <span
            className="loading-wave-char h-3 w-3 rounded-full bg-brand"
            style={{ animationDelay: "280ms" }}
          />
        </div>
        <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
          {message}
        </p>
      </div>
    </div>
  );
}
