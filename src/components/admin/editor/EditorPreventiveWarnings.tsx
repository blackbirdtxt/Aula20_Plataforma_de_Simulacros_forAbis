import { AlertTriangle } from "lucide-react";

type EditorPreventiveWarningsProps = {
  emptyBlocks: string[];
  missingNumbers: number[];
};

export function EditorPreventiveWarnings({
  emptyBlocks,
  missingNumbers,
}: EditorPreventiveWarningsProps) {
  if (emptyBlocks.length === 0 && missingNumbers.length === 0) return null;

  return (
    <div
      role="status"
      className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
        <div className="min-w-0 space-y-1">
          <p className="font-bold">Revisión preventiva antes de guardar:</p>
          {emptyBlocks.length > 0 ? (
            <p className="text-xs break-words">
              <strong>Bloques con 0 preguntas:</strong>{" "}
              {emptyBlocks.join(", ")}.
            </p>
          ) : null}
          {missingNumbers.length > 0 ? (
            <p className="text-xs break-words">
              <strong>Saltos en la numeración (faltan):</strong>{" "}
              {missingNumbers.slice(0, 12).join(", ")}
              {missingNumbers.length > 12 ? "..." : ""}.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
