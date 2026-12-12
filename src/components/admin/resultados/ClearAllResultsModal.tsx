import { Trash2 } from "lucide-react";

type ClearAllResultsModalProps = {
  open: boolean;
  entregasCount: number;
  simulacroTitulo: string | null;
  isClearing: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function ClearAllResultsModal({
  open,
  entregasCount,
  simulacroTitulo,
  isClearing,
  onCancel,
  onConfirm,
}: ClearAllResultsModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="clear-all-results-title"
      className="animate-backdrop-fade fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
    >
      <div className="animate-modal-pop w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 shadow-sm">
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
              <strong>{entregasCount}</strong> intento(s) registrados en{" "}
              <strong>{simulacroTitulo}</strong>, dejando el simulacro en{" "}
              <strong>0 intentos</strong> antes de iniciar.
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={isClearing}
            onClick={onCancel}
            className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={isClearing}
            onClick={onConfirm}
            className="min-h-[48px] rounded-xl bg-red-700 px-5 text-sm font-bold text-white hover:bg-red-800 disabled:opacity-50"
          >
            {isClearing ? "Vaciando..." : "Sí, vaciar todos"}
          </button>
        </div>
      </div>
    </div>
  );
}
