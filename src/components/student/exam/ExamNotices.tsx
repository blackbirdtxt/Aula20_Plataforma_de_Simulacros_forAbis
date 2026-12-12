import {
  AlertCircle,
  Info,
  RefreshCw,
  WifiOff,
  X,
} from "lucide-react";

type ExamNoticesProps = {
  examUpdatedNotice: boolean;
  onDismissExamUpdatedNotice?: () => void;
  ingresoTardio: boolean;
  minutosRetraso: number;
  networkError: string | null;
  autoRetryActive: boolean;
  isSubmitting: boolean;
  onRetry: () => void;
  reiniciosAntitrampa: number;
};

export function ExamNotices({
  examUpdatedNotice,
  onDismissExamUpdatedNotice,
  ingresoTardio,
  minutosRetraso,
  networkError,
  autoRetryActive,
  isSubmitting,
  onRetry,
  reiniciosAntitrampa,
}: ExamNoticesProps) {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-2 px-3 pt-3 sm:px-6">
      {examUpdatedNotice ? (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-900 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200"
        >
          <div className="flex items-center gap-2">
            <RefreshCw className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-300" />
            <span>Examen actualizado por el tutor</span>
          </div>
          {onDismissExamUpdatedNotice ? (
            <button
              type="button"
              onClick={onDismissExamUpdatedNotice}
              aria-label="Cerrar aviso"
              className="rounded-lg p-1 hover:bg-indigo-100 dark:hover:bg-indigo-900"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      ) : null}

      {ingresoTardio ? (
        <div className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-900 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700 dark:text-sky-300" />
          <span className="break-words">
            Ingresaste {minutosRetraso} min después de la hora programada;
            cuentas con tu tiempo completo de examen.
          </span>
        </div>
      ) : null}

      {networkError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm text-red-900"
        >
          <div className="flex items-start gap-2">
            <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
            <div className="min-w-0 flex-1">
              <p className="font-bold break-words">{networkError}</p>
              {autoRetryActive ? (
                <p className="mt-1 text-xs text-red-800 break-words">
                  Tus respuestas siguen seguras en el dispositivo.
                  Reintentando automáticamente cada 3 segundos...
                </p>
              ) : null}
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onRetry}
            className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-red-700 px-4 text-sm font-bold text-white hover:bg-red-800 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${isSubmitting ? "animate-spin" : ""}`}
            />
            <span>
              {isSubmitting ? "Reintentando..." : "Reintentar envío ahora"}
            </span>
          </button>
        </div>
      ) : null}

      {reiniciosAntitrampa > 0 ? (
        <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" />
          <span className="break-words">
            Reinicios anti-trampa registrados: {reiniciosAntitrampa}
          </span>
        </div>
      ) : null}
    </div>
  );
}
