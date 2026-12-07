"use client";

import { ChangeEvent, useState } from "react";
import { FileSpreadsheet, Plus, Trash2, Upload, Users } from "lucide-react";

export type PadronDraft = {
  dni_codigo: string;
  nombre_completo: string;
  aula_turno: string;
};

interface PadronUploaderProps {
  enabled: boolean;
  entries: PadronDraft[];
  onChange: (nextEntries: PadronDraft[]) => void;
}

const HEADER_KEYWORDS = new Set([
  "dni",
  "dni_codigo",
  "codigo",
  "documento",
  "nro",
  "numero",
]);

function splitColumns(line: string): string[] {
  if (line.includes("\t")) {
    return line.split("\t").map((cell) => cell.trim());
  }
  if (line.includes(";")) {
    return line.split(";").map((cell) => cell.trim());
  }
  if (line.includes(",")) {
    return line.split(",").map((cell) => cell.trim());
  }
  return [line.trim()];
}

function parsePadronRawText(rawText: string): PadronDraft[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const parsed: PadronDraft[] = [];

  for (let index = 0; index < lines.length; index += 1) {
    const columns = splitColumns(lines[index]);
    const rawDni = (columns[0] ?? "").replace(/^"|"$/g, "").trim();
    if (!rawDni) continue;

    if (index === 0 && HEADER_KEYWORDS.has(rawDni.toLowerCase())) {
      continue;
    }

    const nombre = (columns[1] ?? "").replace(/^"|"$/g, "").trim();
    const aula = (columns[2] ?? "").replace(/^"|"$/g, "").trim();

    parsed.push({
      dni_codigo: rawDni,
      nombre_completo: nombre,
      aula_turno: aula,
    });
  }

  return parsed;
}

function mergePadronEntries(
  existing: PadronDraft[],
  incoming: PadronDraft[]
): PadronDraft[] {
  const byDni = new Map<string, PadronDraft>();
  for (const item of existing) {
    const key = item.dni_codigo.trim().toUpperCase();
    if (key) byDni.set(key, item);
  }
  for (const item of incoming) {
    const key = item.dni_codigo.trim().toUpperCase();
    if (!key) continue;
    byDni.set(key, {
      dni_codigo: item.dni_codigo.trim(),
      nombre_completo: item.nombre_completo.trim(),
      aula_turno: item.aula_turno.trim(),
    });
  }
  return Array.from(byDni.values());
}

export function PadronUploader({
  enabled,
  entries,
  onChange,
}: PadronUploaderProps) {
  const [pasteInput, setPasteInput] = useState("");
  const [manualDni, setManualDni] = useState("");
  const [manualNombre, setManualNombre] = useState("");
  const [manualAula, setManualAula] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = parsePadronRawText(text);
      const merged = mergePadronEntries(entries, parsed);
      onChange(merged);
      setFeedback(
        `Se procesaron ${parsed.length} registros desde "${file.name}". Total en padrón: ${merged.length}.`
      );
    } catch {
      setFeedback("No se pudo leer el archivo seleccionado. Verifica que sea CSV o TXT.");
    } finally {
      event.target.value = "";
    }
  }

  function handleImportPaste() {
    if (!pasteInput.trim()) {
      setFeedback("Pega al menos un DNI o código en el recuadro de texto.");
      return;
    }
    const parsed = parsePadronRawText(pasteInput);
    const merged = mergePadronEntries(entries, parsed);
    onChange(merged);
    setPasteInput("");
    setFeedback(
      `Se importaron ${parsed.length} filas pegadas. Total en padrón: ${merged.length}.`
    );
  }

  function handleAddManual() {
    const dni = manualDni.trim();
    if (!dni) {
      setFeedback("Ingresa el DNI o código del alumno antes de agregarlo.");
      return;
    }
    const merged = mergePadronEntries(entries, [
      {
        dni_codigo: dni,
        nombre_completo: manualNombre.trim(),
        aula_turno: manualAula.trim(),
      },
    ]);
    onChange(merged);
    setManualDni("");
    setManualNombre("");
    setManualAula("");
    setFeedback(`Alumno ${dni} agregado al padrón.`);
  }

  function handleRemove(dniCodigo: string) {
    onChange(
      entries.filter(
        (entry) => entry.dni_codigo.toUpperCase() !== dniCodigo.toUpperCase()
      )
    );
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <Users className="h-5 w-5 text-brand" />
            <span>Padrón de Alumnos Habilitados</span>
          </h2>
          <p className="mt-1 text-sm text-slate-600 break-words">
            {enabled
              ? "Modo restringido activo: solo los DNIs o códigos en esta lista podrán rendir el simulacro."
              : "El padrón está desactivado (acceso abierto con registro manual). Activa 'Restringir por padrón' si deseas limitar el ingreso."}
          </p>
        </div>

        <span className="inline-flex h-8 shrink-0 items-center rounded-full bg-brand-soft px-3 text-xs font-bold text-brand-soft-text">
          {entries.length} habilitados
        </span>
      </div>

      {!enabled ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-600 break-words">
          Puedes pre-cargar alumnos aquí si lo deseas, pero no se exigirá padrón
          al alumno mientras la casilla de restricción permanezca desmarcada.
        </div>
      ) : null}

      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <label className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800">
            <FileSpreadsheet className="h-4 w-4 text-brand" />
            <span>Importar archivo CSV / TXT</span>
          </label>
          <p className="mb-3 text-xs text-slate-600 break-words">
            Columnas esperadas: <code>dni_codigo, nombre_completo, aula_turno</code>{" "}
            (separadas por coma, punto y coma o tabulador).
          </p>
          <label className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-brand-border bg-white px-4 py-2.5 text-sm font-semibold text-brand-soft-text transition-colors hover:bg-brand-soft">
            <Upload className="h-4 w-4" />
            <span>Seleccionar CSV o TXT</span>
            <input
              type="file"
              accept=".csv,.txt,.tsv,text/csv,text/plain"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          <div className="mt-4">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700">
              O pegar filas desde Excel / Google Sheets
            </label>
            <textarea
              rows={4}
              value={pasteInput}
              onChange={(event) => setPasteInput(event.target.value)}
              placeholder={"72345678\tPérez García Ana\tAula 20 - Mañana\n74561234\tQuispe Ramos Luis\tAula 20 - Tarde"}
              className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleImportPaste}
              className="mt-2 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <Upload className="h-4 w-4" />
              <span>Procesar texto pegado</span>
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="mb-2 text-sm font-semibold text-slate-800">
            Agregar alumno manualmente
          </p>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                DNI o Código *
              </label>
              <input
                type="text"
                value={manualDni}
                onChange={(event) => setManualDni(event.target.value)}
                placeholder="Ej. 71234567"
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Nombre completo (opcional)
              </label>
              <input
                type="text"
                value={manualNombre}
                onChange={(event) => setManualNombre(event.target.value)}
                placeholder="Ej. María Fernanda Torres"
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Aula / Turno (opcional)
              </label>
              <input
                type="text"
                value={manualAula}
                onChange={(event) => setManualAula(event.target.value)}
                placeholder="Ej. Aula 20 - Mañana"
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={handleAddManual}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-brand-border bg-white px-4 py-2 text-sm font-semibold text-brand-soft-text hover:bg-brand-soft"
            >
              <Plus className="h-4 w-4" />
              <span>Añadir al padrón</span>
            </button>
          </div>
        </div>
      </div>

      {feedback ? (
        <p className="mt-3 rounded-xl bg-brand-soft px-3.5 py-2.5 text-sm font-medium text-brand-soft-text break-words">
          {feedback}
        </p>
      ) : null}

      {entries.length > 0 ? (
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-800">
              Vista previa del padrón ({entries.length})
            </p>
            <button
              type="button"
              onClick={() => onChange([])}
              className="min-h-[48px] rounded-xl px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
            >
              Limpiar padrón
            </button>
          </div>
          <div className="max-h-64 divide-y divide-slate-200 overflow-y-auto rounded-xl border border-slate-200 bg-white">
            {entries.map((entry) => (
              <div
                key={entry.dni_codigo}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-sm"
              >
                <div className="min-w-0 flex-1">
                  <span className="font-mono font-bold text-slate-900">
                    {entry.dni_codigo}
                  </span>
                  {entry.nombre_completo ? (
                    <span className="ml-2 text-slate-700 break-words">
                      {entry.nombre_completo}
                    </span>
                  ) : null}
                  {entry.aula_turno ? (
                    <span className="ml-2 inline-block rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                      {entry.aula_turno}
                    </span>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => handleRemove(entry.dni_codigo)}
                  aria-label={`Quitar ${entry.dni_codigo}`}
                  className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
