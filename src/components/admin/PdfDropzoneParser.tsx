"use client";

import {
  ChangeEvent,
  ClipboardEvent,
  DragEvent,
  useMemo,
  useState,
} from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  FileText,
  ImagePlus,
  KeyRound,
  Layers,
  ListOrdered,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import type { BloqueDraft } from "@/components/admin/BlockScoreEditor";
import {
  deriveOriginLabelFromFileName,
  parseAnswerKeyPdf,
  parseAnswerKeyText,
  parseExamPdf,
  type ParsedQuestionDraft,
} from "@/lib/pdfParser";
import { createClient } from "@/lib/supabase/client";
import type { ClaveAlternativa } from "@/types/database";

const CLAVE_OPTIONS: ClaveAlternativa[] = ["A", "B", "C", "D", "E"];

interface PdfDropzoneParserProps {
  bloques: BloqueDraft[];
  questions: ParsedQuestionDraft[];
  onChangeQuestions: (nextQuestions: ParsedQuestionDraft[]) => void;
}

function createDraftQuestion(defaultBloqueId: string, nextNumber: number): ParsedQuestionDraft {
  const tempId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? `q-${crypto.randomUUID()}`
      : `q-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  return {
    tempId,
    numero_pregunta: nextNumber,
    origen_proceso: "MANUAL",
    enunciado: "",
    imagen_url: null,
    alternativas: { A: "", B: "", C: "", D: "", E: "" },
    clave_correcta: "A",
    bloque_temp_id: defaultBloqueId,
  };
}

export function PdfDropzoneParser({
  bloques,
  questions,
  onChangeQuestions,
}: PdfDropzoneParserProps) {
  const [customOrigin, setCustomOrigin] = useState("");
  const [isParsingExam, setIsParsingExam] = useState(false);
  const [isParsingKeys, setIsParsingKeys] = useState(false);
  const [isDraggingExam, setIsDraggingExam] = useState(false);
  const [isDraggingKeys, setIsDraggingKeys] = useState(false);
  const [keyPasteText, setKeyPasteText] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [rangeStart, setRangeStart] = useState("1");
  const [rangeEnd, setRangeEnd] = useState("10");
  const [rangeBlockId, setRangeBlockId] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [filterBlockId, setFilterBlockId] = useState("ALL");
  const [uploadingImageFor, setUploadingImageFor] = useState<string | null>(null);

  const defaultBlockId = bloques[0]?.tempId ?? "";
  const effectiveRangeBlockId =
    bloques.some((b) => b.tempId === rangeBlockId)
      ? rangeBlockId
      : defaultBlockId;

  const filteredQuestions = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return questions.filter((question) => {
      if (filterBlockId !== "ALL" && question.bloque_temp_id !== filterBlockId) {
        return false;
      }
      if (!query) return true;
      return (
        String(question.numero_pregunta).includes(query) ||
        question.enunciado.toLowerCase().includes(query) ||
        question.origen_proceso.toLowerCase().includes(query)
      );
    });
  }, [questions, searchTerm, filterBlockId]);

  async function processExamFiles(fileList: FileList | File[]) {
    const pdfFiles = Array.from(fileList).filter((file) =>
      file.name.toLowerCase().endsWith(".pdf")
    );
    if (pdfFiles.length === 0) {
      setErrorMessage("Solo se admiten archivos PDF para el examen.");
      return;
    }

    setErrorMessage(null);
    setStatusMessage(null);
    setIsParsingExam(true);

    try {
      const accumulated: ParsedQuestionDraft[] = [];
      for (const file of pdfFiles) {
        const originLabel =
          pdfFiles.length === 1 && customOrigin.trim()
            ? customOrigin.trim()
            : deriveOriginLabelFromFileName(file.name);

        const parsed = await parseExamPdf(file, {
          origenProceso: originLabel,
          defaultBloqueTempId: defaultBlockId,
        });
        accumulated.push(...parsed.questions);
      }

      if (accumulated.length === 0) {
        setErrorMessage(
          "No se detectaron preguntas con numeración (ej. '1. ...' o '1) ...'). Si el PDF es escaneado como imagen, puedes añadir preguntas manualmente o pegar imágenes."
        );
        return;
      }

      const nextList = [...questions, ...accumulated];
      onChangeQuestions(nextList);
      setCustomOrigin("");
      setStatusMessage(
        `Se extrajeron ${accumulated.length} preguntas de ${pdfFiles.length} PDF(s). Total actual: ${nextList.length} preguntas.`
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Error inesperado al leer el PDF.";
      setErrorMessage(`Error procesando PDF de examen: ${msg}`);
    } finally {
      setIsParsingExam(false);
    }
  }

  function applyAnswerKeysMap(clavesMap: Record<number, ClaveAlternativa>, sourceLabel: string) {
    const detectedCount = Object.keys(clavesMap).length;
    if (detectedCount === 0) {
      setErrorMessage(
        `No se detectaron claves válidas (ej. '1. A', '4:B' o '1 algebra B') en ${sourceLabel}.`
      );
      return;
    }

    let matchedCount = 0;
    const updated = questions.map((question) => {
      const foundKey = clavesMap[question.numero_pregunta];
      if (foundKey) {
        matchedCount += 1;
        return { ...question, clave_correcta: foundKey };
      }
      return question;
    });

    onChangeQuestions(updated);
    setErrorMessage(null);
    setStatusMessage(
      `Se detectaron ${detectedCount} claves en ${sourceLabel} y se cruzaron ${matchedCount} preguntas cargadas.`
    );
  }

  async function processKeysFile(file: File) {
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setErrorMessage("El archivo de claves debe tener extensión .pdf.");
      return;
    }

    setErrorMessage(null);
    setStatusMessage(null);
    setIsParsingKeys(true);

    try {
      const result = await parseAnswerKeyPdf(file);
      applyAnswerKeysMap(result.claves, `"${file.name}"`);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Error inesperado al leer claves.";
      setErrorMessage(`Error procesando PDF de claves: ${msg}`);
    } finally {
      setIsParsingKeys(false);
    }
  }

  function handleApplyPastedKeys() {
    if (!keyPasteText.trim()) {
      setErrorMessage(
        "Pega las claves en formato directo ('1. A 4:B') o tabular ('1 algebra B') primero."
      );
      return;
    }
    const clavesMap = parseAnswerKeyText(keyPasteText);
    applyAnswerKeysMap(clavesMap, "el texto pegado");
  }

  function handleExamDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDraggingExam(false);
    if (event.dataTransfer.files.length > 0) {
      void processExamFiles(event.dataTransfer.files);
    }
  }

  function handleKeysDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDraggingKeys(false);
    const file = event.dataTransfer.files[0];
    if (file) {
      void processKeysFile(file);
    }
  }

  function handleUpdateQuestion(
    tempId: string,
    patch: Partial<ParsedQuestionDraft>
  ) {
    onChangeQuestions(
      questions.map((question) =>
        question.tempId === tempId ? { ...question, ...patch } : question
      )
    );
  }

  function handleUpdateAlternative(
    tempId: string,
    clave: ClaveAlternativa,
    value: string
  ) {
    onChangeQuestions(
      questions.map((question) =>
        question.tempId === tempId
          ? {
              ...question,
              alternativas: {
                ...question.alternativas,
                [clave]: value,
              },
            }
          : question
      )
    );
  }

  function handleMoveQuestion(tempId: string, direction: -1 | 1) {
    const index = questions.findIndex((q) => q.tempId === tempId);
    const targetIndex = index + direction;
    if (index < 0 || targetIndex < 0 || targetIndex >= questions.length) return;
    const copy = [...questions];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIndex, 0, moved);
    onChangeQuestions(copy);
  }

  function handleDeleteQuestion(tempId: string) {
    onChangeQuestions(questions.filter((q) => q.tempId !== tempId));
  }

  function handleRenumberSequential() {
    onChangeQuestions(
      questions.map((question, index) => ({
        ...question,
        numero_pregunta: index + 1,
      }))
    );
    setStatusMessage(
      `Se renumeraron ${questions.length} preguntas secuencialmente (1 al ${questions.length}).`
    );
  }

  function handleAssignBlockByRange() {
    const start = Number.parseInt(rangeStart, 10);
    const end = Number.parseInt(rangeEnd, 10);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) {
      setErrorMessage("Ingresa un rango válido (ej. desde 1 hasta 30).");
      return;
    }
    if (!effectiveRangeBlockId) {
      setErrorMessage("Crea al menos un bloque antes de asignar preguntas.");
      return;
    }

    let updatedCount = 0;
    const next = questions.map((question) => {
      if (
        question.numero_pregunta >= start &&
        question.numero_pregunta <= end
      ) {
        updatedCount += 1;
        return { ...question, bloque_temp_id: effectiveRangeBlockId };
      }
      return question;
    });

    onChangeQuestions(next);
    setErrorMessage(null);
    setStatusMessage(
      `Se asignaron ${updatedCount} preguntas (P${start} - P${end}) al bloque seleccionado.`
    );
  }

  function handleAddManualQuestion() {
    const maxNum = questions.reduce(
      (max, q) => (q.numero_pregunta > max ? q.numero_pregunta : max),
      0
    );
    const draft = createDraftQuestion(defaultBlockId, maxNum + 1);
    onChangeQuestions([...questions, draft]);
  }

  async function uploadImageToStorage(tempId: string, file: File) {
    if (!file.type.startsWith("image/")) {
      setErrorMessage("Solo se permiten archivos de imagen (WebP, PNG, JPG).");
      return;
    }

    setErrorMessage(null);
    setUploadingImageFor(tempId);

    try {
      const supabase = createClient();
      const extension = file.name.split(".").pop()?.toLowerCase() || "png";
      const filePath = `simulacros/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("preguntas-img")
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) {
        setErrorMessage(
          `No se pudo subir la imagen al bucket 'preguntas-img': ${uploadError.message}`
        );
        return;
      }

      const { data: publicUrlData } = supabase.storage
        .from("preguntas-img")
        .getPublicUrl(filePath);

      handleUpdateQuestion(tempId, { imagen_url: publicUrlData.publicUrl });
      setStatusMessage("Imagen adjuntada correctamente a la pregunta.");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Error subiendo imagen.";
      setErrorMessage(msg);
    } finally {
      setUploadingImageFor(null);
    }
  }

  function handleImageInputChange(
    tempId: string,
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    if (file) {
      void uploadImageToStorage(tempId, file);
    }
    event.target.value = "";
  }

  function handleImagePaste(
    tempId: string,
    event: ClipboardEvent<HTMLDivElement>
  ) {
    const items = event.clipboardData?.items;
    if (!items) return;

    for (const item of Array.from(items)) {
      if (item.type.startsWith("image/")) {
        const blob = item.getAsFile();
        if (blob) {
          event.preventDefault();
          void uploadImageToStorage(tempId, blob);
          return;
        }
      }
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Importador PDF y Editor de Preguntas
          </h2>
          <p className="mt-1 text-sm text-slate-600 break-words">
            Arrastra uno o varios exámenes PDF para combinarlos, carga el PDF de
            claves y verifica cada pregunta antes de guardar.
          </p>
        </div>
        <span className="inline-flex h-8 shrink-0 items-center rounded-full bg-brand-soft px-3 text-xs font-bold text-brand-soft-text">
          {questions.length} preguntas cargadas
        </span>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Zona de Examen PDF */}
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setIsDraggingExam(true);
          }}
          onDragLeave={() => setIsDraggingExam(false)}
          onDrop={handleExamDrop}
          className={`flex flex-col justify-between rounded-2xl border-2 border-dashed p-5 transition-colors ${
            isDraggingExam
              ? "border-brand bg-brand-soft"
              : "border-slate-300 bg-slate-50"
          }`}
        >
          <div>
            <div className="flex items-center gap-2 text-base font-bold text-slate-900">
              <FileText className="h-5 w-5 text-brand" />
              <span>1. PDF(s) del Examen</span>
            </div>
            <p className="mt-1 text-xs text-slate-600 break-words">
              Puedes arrastrar múltiples archivos (ej. CEPRE 2025-1, CEPRE 2025-2)
              para combinar preguntas en este simulacro.
            </p>

            <div className="mt-3">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Etiqueta de origen opcional (para 1 archivo)
              </label>
              <input
                type="text"
                value={customOrigin}
                onChange={(event) => setCustomOrigin(event.target.value)}
                placeholder="Ej. CEPRE 2026-1 (si lo dejas vacío usa el nombre del PDF)"
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
              />
            </div>
          </div>

          <label className="mt-4 flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white hover:bg-brand-hover">
            <Upload className="h-4 w-4" />
            <span>
              {isParsingExam
                ? "Extrayendo preguntas..."
                : "Seleccionar o arrastrar PDFs de examen"}
            </span>
            <input
              type="file"
              accept=".pdf,application/pdf"
              multiple
              disabled={isParsingExam}
              onChange={(event) => {
                if (event.target.files?.length) {
                  void processExamFiles(event.target.files);
                }
                event.target.value = "";
              }}
              className="hidden"
            />
          </label>
        </div>

        {/* Zona de Claves PDF */}
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setIsDraggingKeys(true);
          }}
          onDragLeave={() => setIsDraggingKeys(false)}
          onDrop={handleKeysDrop}
          className={`flex flex-col justify-between rounded-2xl border-2 border-dashed p-5 transition-colors ${
            isDraggingKeys
              ? "border-emerald-600 bg-emerald-50"
              : "border-slate-300 bg-slate-50"
          }`}
        >
          <div>
            <div className="flex items-center gap-2 text-base font-bold text-slate-900">
              <KeyRound className="h-5 w-5 text-emerald-700" />
              <span>2. PDF Oficial de Claves</span>
            </div>
            <p className="mt-1 text-xs text-slate-600 break-words">
              Detecta automáticamente pares directos (<code>1. A</code>,{" "}
              <code>4:B</code>) y filas tabulares con curso (
              <code>1 algebra B</code>, <code>31 Log. Mat A</code>) para
              cruzarlas por número de pregunta.
            </p>

            <div className="mt-3">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                O pegar claves directamente
              </label>
              <div className="flex items-stretch gap-2">
                <textarea
                  rows={2}
                  value={keyPasteText}
                  onChange={(event) => setKeyPasteText(event.target.value)}
                  placeholder={"1. A  4:B\n1 algebra B\n31 Log. Mat A"}
                  className="min-h-[48px] flex-1 resize-y rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleApplyPastedKeys}
                  className="min-h-[48px] shrink-0 rounded-xl border border-emerald-700 bg-white px-3 text-xs font-bold text-emerald-800 hover:bg-emerald-50"
                >
                  Cruzar
                </button>
              </div>
            </div>
          </div>

          <label className="mt-4 flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-800">
            <Upload className="h-4 w-4" />
            <span>
              {isParsingKeys
                ? "Leyendo claves..."
                : "Seleccionar o arrastrar PDF de claves"}
            </span>
            <input
              type="file"
              accept=".pdf,application/pdf"
              disabled={isParsingKeys}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) {
                  void processKeysFile(file);
                }
                event.target.value = "";
              }}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <p className="break-words">{errorMessage}</p>
        </div>
      ) : null}

      {statusMessage ? (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
          <p className="break-words">{statusMessage}</p>
        </div>
      ) : null}

      {/* Barra de Herramientas de Verificación y Edición Rápida */}
      <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-4 sm:items-end">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Desde P#
              </label>
              <input
                type="number"
                min={1}
                value={rangeStart}
                onChange={(event) => setRangeStart(event.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Hasta P#
              </label>
              <input
                type="number"
                min={1}
                value={rangeEnd}
                onChange={(event) => setRangeEnd(event.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Asignar al bloque
              </label>
              <select
                value={effectiveRangeBlockId}
                onChange={(event) => setRangeBlockId(event.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                {bloques.map((bloque) => (
                  <option key={bloque.tempId} value={bloque.tempId}>
                    {bloque.nombre || `Bloque ${bloque.orden}`}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={handleAssignBlockByRange}
              className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <Layers className="h-4 w-4" />
              <span>Aplicar rango</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleRenumberSequential}
              disabled={questions.length === 0}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-40"
            >
              <ListOrdered className="h-4 w-4" />
              <span>Renumerar 1..N</span>
            </button>
            <button
              type="button"
              onClick={handleAddManualQuestion}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-brand-border bg-white px-4 text-sm font-semibold text-brand-soft-text hover:bg-brand-soft"
            >
              <Plus className="h-4 w-4" />
              <span>Agregar pregunta manual</span>
            </button>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Buscar por número, enunciado u origen..."
              className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white pr-3 pl-10 text-sm text-slate-900"
            />
          </div>
          <select
            value={filterBlockId}
            onChange={(event) => setFilterBlockId(event.target.value)}
            className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
          >
            <option value="ALL">Todos los bloques ({questions.length})</option>
            {bloques.map((bloque) => (
              <option key={bloque.tempId} value={bloque.tempId}>
                Solo {bloque.nombre || `Bloque ${bloque.orden}`}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Lista Editable de Verificación */}
      {filteredQuestions.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-600 break-words">
          {questions.length === 0
            ? "Aún no hay preguntas cargadas. Arrastra un PDF de examen o agrega una pregunta manualmente."
            : "Ninguna pregunta coincide con el filtro de búsqueda actual."}
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {filteredQuestions.map((question) => {
            const globalIndex = questions.findIndex(
              (item) => item.tempId === question.tempId
            );
            const selectedBlockValid = bloques.some(
              (b) => b.tempId === question.bloque_temp_id
            );

            return (
              <article
                key={question.tempId}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex flex-col gap-3 border-b border-slate-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:items-center">
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-bold text-slate-700">
                        N°
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={question.numero_pregunta}
                        onChange={(event) => {
                          const parsed = Number.parseInt(event.target.value, 10);
                          handleUpdateQuestion(question.tempId, {
                            numero_pregunta: Number.isFinite(parsed) ? parsed : 1,
                          });
                        }}
                        className="min-h-[48px] w-24 rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-bold text-slate-900"
                      />
                    </div>

                    <select
                      value={
                        selectedBlockValid
                          ? question.bloque_temp_id
                          : defaultBlockId
                      }
                      onChange={(event) =>
                        handleUpdateQuestion(question.tempId, {
                          bloque_temp_id: event.target.value,
                        })
                      }
                      className="min-h-[48px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-medium text-slate-900"
                    >
                      {bloques.map((bloque) => (
                        <option key={bloque.tempId} value={bloque.tempId}>
                          {bloque.nombre || `Bloque ${bloque.orden}`}
                        </option>
                      ))}
                    </select>

                    <input
                      type="text"
                      value={question.origen_proceso}
                      onChange={(event) =>
                        handleUpdateQuestion(question.tempId, {
                          origen_proceso: event.target.value,
                        })
                      }
                      placeholder="Origen (ej. CEPRE 2025-1)"
                      className="min-h-[48px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-800"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleMoveQuestion(question.tempId, -1)}
                      disabled={globalIndex <= 0}
                      title="Mover arriba"
                      className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveQuestion(question.tempId, 1)}
                      disabled={globalIndex >= questions.length - 1}
                      title="Mover abajo"
                      className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteQuestion(question.tempId)}
                      title="Eliminar pregunta"
                      className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-red-200 bg-white text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-3">
                  <div className="lg:col-span-2">
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                      Enunciado
                    </label>
                    <textarea
                      rows={3}
                      value={question.enunciado}
                      onChange={(event) =>
                        handleUpdateQuestion(question.tempId, {
                          enunciado: event.target.value,
                        })
                      }
                      placeholder="Escribe o corrige el enunciado de la pregunta..."
                      className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 break-words focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
                    />
                  </div>

                  {/* Recorte de imagen */}
                  <div
                    onPaste={(event) => handleImagePaste(question.tempId, event)}
                    tabIndex={0}
                    className="flex flex-col justify-between rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 focus:border-brand focus:outline-none"
                  >
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                        Gráfico / Fórmula (Opcional)
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 break-words">
                        Haz clic aquí y pega (Ctrl+V) un recorte o sube un
                        PNG/WebP.
                      </p>
                    </div>

                    {question.imagen_url ? (
                      <div className="mt-2 space-y-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={question.imagen_url}
                          alt={`Gráfico pregunta ${question.numero_pregunta}`}
                          className="max-h-32 w-full rounded-lg border border-slate-200 bg-white object-contain"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateQuestion(question.tempId, {
                              imagen_url: null,
                            })
                          }
                          className="min-h-[48px] w-full rounded-xl border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
                        >
                          Quitar imagen
                        </button>
                      </div>
                    ) : (
                      <label className="mt-2 flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100">
                        <ImagePlus className="h-4 w-4 text-brand" />
                        <span>
                          {uploadingImageFor === question.tempId
                            ? "Subiendo..."
                            : "Subir imagen"}
                        </span>
                        <input
                          type="file"
                          accept="image/webp,image/png,image/jpeg"
                          disabled={uploadingImageFor === question.tempId}
                          onChange={(event) =>
                            handleImageInputChange(question.tempId, event)
                          }
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>
                </div>

                {/* Alternativas + Clave Correcta */}
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
                  {CLAVE_OPTIONS.map((clave) => {
                    const isCorrect = question.clave_correcta === clave;
                    return (
                      <div
                        key={clave}
                        className={`rounded-xl border p-2.5 ${
                          isCorrect
                            ? "border-emerald-500 bg-emerald-50"
                            : "border-slate-200 bg-slate-50"
                        }`}
                      >
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-800">
                            Opción {clave}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateQuestion(question.tempId, {
                                clave_correcta: clave,
                              })
                            }
                            className={`min-h-[48px] rounded-lg px-2.5 text-xs font-bold transition-colors ${
                              isCorrect
                                ? "bg-emerald-700 text-white"
                                : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                            }`}
                          >
                            {isCorrect ? "Clave ✓" : "Marcar clave"}
                          </button>
                        </div>
                        <input
                          type="text"
                          value={question.alternativas[clave]}
                          onChange={(event) =>
                            handleUpdateAlternative(
                              question.tempId,
                              clave,
                              event.target.value
                            )
                          }
                          placeholder={`Texto alternativa ${clave}`}
                          className="min-h-[48px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 break-words focus:border-brand focus:outline-none"
                        />
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
