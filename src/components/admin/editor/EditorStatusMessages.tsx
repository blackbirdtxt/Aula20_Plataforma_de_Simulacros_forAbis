import { AlertCircle, CheckCircle2 } from "lucide-react";

type EditorStatusMessagesProps = {
  errorMessage: string | null;
  successMessage: string | null;
};

export function EditorStatusMessages({
  errorMessage,
  successMessage,
}: EditorStatusMessagesProps) {
  return (
    <>
      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <p className="break-words">{errorMessage}</p>
        </div>
      ) : null}

      {successMessage ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
          <p className="break-words">{successMessage}</p>
        </div>
      ) : null}
    </>
  );
}
