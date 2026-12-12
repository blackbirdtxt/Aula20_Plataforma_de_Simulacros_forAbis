"use client";

import {
  memo,
  ChangeEvent,
  ClipboardEvent,
  DragEvent,
  MouseEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Award,
  CheckCircle2,
  ClipboardPaste,
  FileText,
  Image as ImageIcon,
  ImagePlus,
  KeyRound,
  Layers,
  ListOrdered,
  Loader2,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";
import { ResilientImage } from "@/components/shared/ResilientImage";
import { compressImageForUpload } from "@/lib/compressImageForUpload";
import type { BloqueDraft } from "@/components/admin/BlockScoreEditor";
import {
  deriveOriginLabelFromFileName,
  parseAnswerKeyDetailed,
  parseAnswerKeyPdf,
  parseExamPdf,
  parseQuestionsFromText,
  PREUNIVERSITARIO_CURSOS,
  resolveCourseAlias,
  type ParsedQuestionDraft,
} from "@/lib/pdfParser";
import {
  DEFAULT_ACTITUDINAL_PUNTAJES,
  getActitudinalPuntajes,
  isActitudinalQuestion,
} from "@/lib/scoreCalculator";
import { createClient } from "@/lib/supabase/client";
import type { ClaveAlternativa, PuntajesActitudinales } from "@/types/database";

const CLAVE_OPTIONS: ClaveAlternativa[] = ["A", "B", "C", "D", "E"];

interface QuestionEditorCardProps {
  question: ParsedQuestionDraft;
  index: number;
  isFirst: boolean;
  isLast: boolean;
  isExpanded: boolean;
  bloques: BloqueDraft[];
  defaultBlockId: string;
  isUploadingImage: boolean;
  imagePreviewUrl: string | null;
  imageError: string | null;
  onToggleExpand: (tempId: string) => void;
  onUpdateQuestion: (tempId: string, patch: Partial<ParsedQuestionDraft>) => void;
  onRemoveImage: (tempId: string) => void;
  onUpdateAlternative: (
    tempId: string,
    clave: ClaveAlternativa,
    value: string
  ) => void;
  onToggleActitudinal: (tempId: string, enabled: boolean) => void;
  onUpdateActitudinalScore: (
    tempId: string,
    clave: ClaveAlternativa,
    score: number
  ) => void;
  onMoveQuestion: (tempId: string, direction: -1 | 1) => void;
  onDeleteQuestion: (tempId: string) => void;
  onImagePaste: (tempId: string, event: ClipboardEvent<HTMLElement>) => void;
  onImageInputChange: (
    tempId: string,
    event: ChangeEvent<HTMLInputElement>
  ) => void;
}

const QuestionEditorCard = memo(function QuestionEditorCard({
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
      className={`exam-question-card rounded-xl border border-slate-200 bg-white shadow-xs ${index < 8 ? "animate-fade-in-up" : ""} ${isExpanded ? "p-4" : "px-3 py-2.5 sm:px-4"}`}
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
    clave_correcta: null,
    bloque_temp_id: defaultBloqueId,
  };
}

const COURSE_SYNONYMS: Array<[string, string[]]> = [
  ["logico mat", ["log mat", "logico matematico", "rm", "raz mat"]],
  ["lenguaje y lit", ["lengua y lit", "leng y lit", "lenguaje", "comunicacion"]],
  ["geografia y eco", ["geografia", "economia", "geog y eco"]],
  ["com verbal", ["rv", "raz verbal", "comprension verbal"]],
  ["com valores", ["valores", "civica", "actitudinal"]],
];

function normalizeCourseToken(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function findMatchingBlockForCourse(
  bloques: BloqueDraft[],
  courseName: string
): BloqueDraft | undefined {
  const aliasEntry = resolveCourseAlias(courseName);
  const effectiveCourse = aliasEntry?.curso ?? courseName;
  const normCourse = normalizeCourseToken(effectiveCourse);
  if (!normCourse) return undefined;

  const exact = bloques.find(
    (b) => normalizeCourseToken(b.nombre) === normCourse
  );
  if (exact) return exact;

  for (const [canonical, aliases] of COURSE_SYNONYMS) {
    const matchesCanonical =
      normCourse === canonical ||
      aliases.some((alias) => normCourse.includes(alias));
    if (matchesCanonical) {
      const found = bloques.find((b) => {
        const normBlock = normalizeCourseToken(b.nombre);
        return (
          normBlock.includes(canonical) ||
          aliases.some((alias) => normBlock.includes(alias))
        );
      });
      if (found) return found;
    }
  }

  if (aliasEntry?.bloqueSugerido) {
    const normSuggested = normalizeCourseToken(aliasEntry.bloqueSugerido);
    const bySuggested = bloques.find((b) =>
      normalizeCourseToken(b.nombre).includes(normSuggested)
    );
    if (bySuggested) return bySuggested;
  }

  if (normCourse.length >= 4) {
    return bloques.find((b) => {
      const normBlock = normalizeCourseToken(b.nombre);
      return (
        normBlock.length >= 4 &&
        (normBlock.includes(normCourse) || normCourse.includes(normBlock))
      );
    });
  }

  return undefined;
}

export function applyTemplateBlocksToQuestion(
  question: ParsedQuestionDraft,
  bloques: BloqueDraft[],
  fallbackBlockId: string
): ParsedQuestionDraft {
  const matchedByRange = bloques.find(
    (b) =>
      b.rango_inicio !== undefined &&
      b.rango_fin !== undefined &&
      question.numero_pregunta >= b.rango_inicio &&
      question.numero_pregunta <= b.rango_fin
  );

  const matchedByCourse =
    !matchedByRange && question.alternativas._curso
      ? findMatchingBlockForCourse(bloques, question.alternativas._curso)
      : undefined;

  const targetBlock = matchedByRange ?? matchedByCourse;
  const nextBloqueId = targetBlock?.tempId ?? fallbackBlockId;
  const nextAlternativas = { ...question.alternativas };

  if (targetBlock?.pesos_unac) {
    nextAlternativas._pesos_unac = { ...targetBlock.pesos_unac };
    if (!nextAlternativas._curso?.trim() && targetBlock.nombre.trim()) {
      nextAlternativas._curso = targetBlock.nombre.trim();
    }
  }

  if (targetBlock?.es_actitudinal) {
    return {
      ...question,
      bloque_temp_id: nextBloqueId,
      alternativas: {
        ...nextAlternativas,
        _actitudinal: true,
        _puntajes: {
          ...(targetBlock.puntajes_actitudinales ?? DEFAULT_ACTITUDINAL_PUNTAJES),
        },
      },
    };
  }

  return {
    ...question,
    bloque_temp_id: nextBloqueId,
    alternativas: nextAlternativas,
  };
}

export function PdfDropzoneParser({
  bloques,
  questions,
  onChangeQuestions,
}: PdfDropzoneParserProps) {
  const [customOrigin, setCustomOrigin] = useState("");
  const [questionPasteText, setQuestionPasteText] = useState("");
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
  const [rangeActitudinalWeights, setRangeActitudinalWeights] =
    useState<PuntajesActitudinales>({ ...DEFAULT_ACTITUDINAL_PUNTAJES });
  const [searchTerm, setSearchTerm] = useState("");
  const [filterBlockId, setFilterBlockId] = useState("ALL");
  const [uploadingImages, setUploadingImages] = useState<Record<string, boolean>>({});
  const [imagePreviewById, setImagePreviewById] = useState<Record<string, string>>({});
  const [imageErrorById, setImageErrorById] = useState<Record<string, string>>({});
  const [confirmClearQuestions, setConfirmClearQuestions] = useState(false);
  const [confirmClearKeys, setConfirmClearKeys] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [onlyMissingKey, setOnlyMissingKey] = useState(false);
  const [pdfLastFile, setPdfLastFile] = useState<File | null>(null);
  const [cropModalOpen, setCropModalOpen] = useState(false);

  const batchUploadRef = useRef<HTMLInputElement | null>(null);
  const pdfFileInputRef = useRef<HTMLInputElement | null>(null);

  const questionsRef = useRef(questions);
  useEffect(() => {
    questionsRef.current = questions;
  }, [questions]);

  const imagePreviewRef = useRef(imagePreviewById);
  useEffect(() => {
    imagePreviewRef.current = imagePreviewById;
  }, [imagePreviewById]);

  useEffect(() => {
    return () => {
      for (const url of Object.values(imagePreviewRef.current)) {
        if (url.startsWith("blob:")) {
          URL.revokeObjectURL(url);
        }
      }
    };
  }, []);

  const defaultBlockId = bloques[0]?.tempId ?? "";
  const effectiveRangeBlockId =
    bloques.some((b) => b.tempId === rangeBlockId)
      ? rangeBlockId
      : defaultBlockId;

  const missingKeyCount = useMemo(
    () => questions.filter((q) => q.clave_correcta == null).length,
    [questions]
  );

  const filteredQuestions = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return questions.filter((question) => {
      if (filterBlockId !== "ALL" && question.bloque_temp_id !== filterBlockId) {
        return false;
      }
      if (onlyMissingKey && question.clave_correcta != null) {
        return false;
      }
      if (!query) return true;
      const cursoText = (question.alternativas._curso ?? "").toLowerCase();
      return (
        String(question.numero_pregunta).includes(query) ||
        question.enunciado.toLowerCase().includes(query) ||
        question.origen_proceso.toLowerCase().includes(query) ||
        cursoText.includes(query)
      );
    });
  }, [questions, searchTerm, filterBlockId, onlyMissingKey]);

  function mergeImportedQuestions(
    imported: ParsedQuestionDraft[],
    sourceSummary: string
  ) {
    const enriched = imported.map((question) =>
      applyTemplateBlocksToQuestion(question, bloques, defaultBlockId)
    );
    const nextList = [...questions, ...enriched];
    onChangeQuestions(nextList);
    setCustomOrigin("");
    setStatusMessage(
      `Se extrajeron ${enriched.length} preguntas de ${sourceSummary}. Total actual: ${nextList.length} preguntas.`
    );
  }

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
    setPdfLastFile(pdfFiles[pdfFiles.length - 1]);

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
          "No se detectaron preguntas con numeración (ej. '1. ...' o '1) ...'). Si el PDF es escaneado como imagen, puedes añadir preguntas manualmente o pegar texto."
        );
        return;
      }

      mergeImportedQuestions(accumulated, `${pdfFiles.length} PDF(s)`);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Error inesperado al leer el PDF.";
      setErrorMessage(`Error procesando PDF de examen: ${msg}`);
    } finally {
      setIsParsingExam(false);
    }
  }

  function handleProcessPlainText() {
    if (!questionPasteText.trim()) {
      setErrorMessage(
        "Pega el texto de las preguntas (ej. '1. Enunciado... A) ... B) ...') primero."
      );
      return;
    }

    setErrorMessage(null);
    setStatusMessage(null);

    const parsedQuestions = parseQuestionsFromText(questionPasteText, {
      origenProceso: customOrigin.trim() || "TEXTO",
      defaultBloqueTempId: defaultBlockId,
    });

    if (parsedQuestions.length === 0) {
      setErrorMessage(
        "No se detectaron preguntas numeradas en el texto pegado (ej. '1. ...', '2) ...')."
      );
      return;
    }

    mergeImportedQuestions(parsedQuestions, "el texto pegado");
    setQuestionPasteText("");
  }

  function applyAnswerKeysMap(
    clavesMap: Record<number, ClaveAlternativa>,
    sourceLabel: string,
    cursosMap?: Record<number, string>
  ) {
    const detectedCount = Object.keys(clavesMap).length;
    if (detectedCount === 0) {
      setErrorMessage(
        `No se detectaron claves válidas (ej. '1. A', '4:B' o '1 algebra B') en ${sourceLabel}.`
      );
      return;
    }

    let matchedCount = 0;
    let coursesAssigned = 0;

    const updated = questions.map((question) => {
      const foundKey = clavesMap[question.numero_pregunta];
      const detectedCourse = cursosMap?.[question.numero_pregunta];
      if (!foundKey && !detectedCourse) return question;

      if (foundKey) {
        matchedCount += 1;
      }
      if (detectedCourse) {
        coursesAssigned += 1;
      }

      const matchedBlock = detectedCourse
        ? findMatchingBlockForCourse(bloques, detectedCourse)
        : undefined;

      return {
        ...question,
        ...(foundKey ? { clave_correcta: foundKey } : {}),
        ...(matchedBlock ? { bloque_temp_id: matchedBlock.tempId } : {}),
        alternativas: {
          ...question.alternativas,
          ...(detectedCourse ? { _curso: detectedCourse } : {}),
          ...(matchedBlock?.pesos_unac
            ? { _pesos_unac: { ...matchedBlock.pesos_unac } }
            : {}),
        },
      };
    });

    onChangeQuestions(updated);
    setErrorMessage(null);
    const courseNote =
      coursesAssigned > 0
        ? ` y se asignó curso en ${coursesAssigned} pregunta(s)`
        : "";
    setStatusMessage(
      `Se detectaron ${detectedCount} claves en ${sourceLabel}, se cruzaron ${matchedCount} pregunta(s)${courseNote}.`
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
      applyAnswerKeysMap(result.claves, `"${file.name}"`, result.cursos);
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
    const { claves, cursos } = parseAnswerKeyDetailed(keyPasteText);
    applyAnswerKeysMap(claves, "el texto pegado", cursos);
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

  const handleUpdateQuestion = useCallback(
    (tempId: string, patch: Partial<ParsedQuestionDraft>) => {
      onChangeQuestions(
        questionsRef.current.map((question) =>
          question.tempId === tempId ? { ...question, ...patch } : question
        )
      );
    },
    [onChangeQuestions]
  );

  const handleUpdateAlternative = useCallback(
    (tempId: string, clave: ClaveAlternativa, value: string) => {
      onChangeQuestions(
        questionsRef.current.map((question) =>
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
    },
    [onChangeQuestions]
  );

  const handleMoveQuestion = useCallback(
    (tempId: string, direction: -1 | 1) => {
      const current = questionsRef.current;
      const index = current.findIndex((q) => q.tempId === tempId);
      const targetIndex = index + direction;
      if (index < 0 || targetIndex < 0 || targetIndex >= current.length) return;
      const copy = [...current];
      const [moved] = copy.splice(index, 1);
      copy.splice(targetIndex, 0, moved);
      onChangeQuestions(copy);
    },
    [onChangeQuestions]
  );

  const handleDeleteQuestion = useCallback(
    (tempId: string) => {
      onChangeQuestions(
        questionsRef.current.filter((q) => q.tempId !== tempId)
      );
      setExpandedIds((prev) => {
        if (!(tempId in prev)) return prev;
        const next = { ...prev };
        delete next[tempId];
        return next;
      });
      setImagePreviewById((prev) => {
        const url = prev[tempId];
        if (url?.startsWith("blob:")) {
          URL.revokeObjectURL(url);
        }
        if (!(tempId in prev)) return prev;
        const next = { ...prev };
        delete next[tempId];
        return next;
      });
      setImageErrorById((prev) => {
        if (!(tempId in prev)) return prev;
        const next = { ...prev };
        delete next[tempId];
        return next;
      });
      setUploadingImages((prev) => {
        if (!(tempId in prev)) return prev;
        const next = { ...prev };
        delete next[tempId];
        return next;
      });
    },
    [onChangeQuestions]
  );

  const handleToggleExpand = useCallback((tempId: string) => {
    setExpandedIds((prev) => ({ ...prev, [tempId]: !prev[tempId] }));
  }, []);

  const handleToggleExpandAll = useCallback(() => {
    const allExpanded = filteredQuestions.length > 0 && filteredQuestions.every((q) => expandedIds[q.tempId]);
    setExpandedIds((prev) => {
      const next = { ...prev };
      for (const q of filteredQuestions) {
        next[q.tempId] = !allExpanded;
      }
      return next;
    });
  }, [filteredQuestions, expandedIds]);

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

  const handleToggleQuestionActitudinal = useCallback(
    (tempId: string, enabled: boolean) => {
      onChangeQuestions(
        questionsRef.current.map((question) => {
          if (question.tempId !== tempId) return question;
          if (enabled) {
            return {
              ...question,
              alternativas: {
                ...question.alternativas,
                _actitudinal: true,
                _puntajes: getActitudinalPuntajes(question.alternativas),
              },
            };
          }
          const rest = { ...question.alternativas };
          delete rest._actitudinal;
          delete rest._puntajes;
          return { ...question, alternativas: rest };
        })
      );
    },
    [onChangeQuestions]
  );

  const handleUpdateActitudinalScore = useCallback(
    (tempId: string, clave: ClaveAlternativa, score: number) => {
      onChangeQuestions(
        questionsRef.current.map((question) => {
          if (question.tempId !== tempId) return question;
          const currentWeights = getActitudinalPuntajes(question.alternativas);
          return {
            ...question,
            alternativas: {
              ...question.alternativas,
              _actitudinal: true,
              _puntajes: {
                ...currentWeights,
                [clave]: score,
              },
            },
          };
        })
      );
    },
    [onChangeQuestions]
  );

  function handleApplyActitudinalByRange(enabled: boolean) {
    const start = Number.parseInt(rangeStart, 10);
    const end = Number.parseInt(rangeEnd, 10);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) {
      setErrorMessage("Ingresa un rango válido (ej. desde 1 hasta 10).");
      return;
    }

    let updatedCount = 0;
    const next = questions.map((question) => {
      if (
        question.numero_pregunta >= start &&
        question.numero_pregunta <= end
      ) {
        updatedCount += 1;
        if (enabled) {
          return {
            ...question,
            alternativas: {
              ...question.alternativas,
              _actitudinal: true,
              _puntajes: { ...rangeActitudinalWeights },
            },
          };
        }
        const rest = { ...question.alternativas };
        delete rest._actitudinal;
        delete rest._puntajes;
        return { ...question, alternativas: rest };
      }
      return question;
    });

    onChangeQuestions(next);
    setErrorMessage(null);
    setStatusMessage(
      enabled
        ? `Modo Actitudinal UNMSM aplicado a ${updatedCount} pregunta(s) (P${start}–P${end}).`
        : `Modo Actitudinal removido de ${updatedCount} pregunta(s) (P${start}–P${end}).`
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
    setExpandedIds((prev) => ({ ...prev, [draft.tempId]: true }));
  }

  function handleClearAllQuestions() {
    onChangeQuestions([]);
    setConfirmClearQuestions(false);
    setErrorMessage(null);
    setImagePreviewById((prev) => {
      for (const url of Object.values(prev)) {
        if (url.startsWith("blob:")) {
          URL.revokeObjectURL(url);
        }
      }
      return {};
    });
    setImageErrorById({});
    setUploadingImages({});
    setStatusMessage(
      "Se vaciaron todas las preguntas cargadas. El título, horarios y pesos se mantienen intactos."
    );
  }

  function handleClearAllKeys() {
    setKeyPasteText("");
    if (questions.length > 0) {
      onChangeQuestions(
        questions.map((question) => ({
          ...question,
          clave_correcta: null,
        }))
      );
    }
    setConfirmClearKeys(false);
    setErrorMessage(null);
    setStatusMessage(
      "Se limpiaron las claves de respuesta (quedaron sin clave) y el cuadro de claves pegadas."
    );
  }

  const uploadImageToStorage = useCallback(
    async (tempId: string, source: File | Blob) => {
      const sourceType = (source.type || "").toLowerCase();
      if (!sourceType.startsWith("image/")) {
        setImageErrorById((prev) => ({
          ...prev,
          [tempId]: "Solo se permiten archivos de imagen (WebP, PNG, JPG).",
        }));
        return;
      }

      const objectUrl = URL.createObjectURL(source);
      setImagePreviewById((prev) => {
        const previousUrl = prev[tempId];
        if (previousUrl?.startsWith("blob:")) {
          URL.revokeObjectURL(previousUrl);
        }
        return { ...prev, [tempId]: objectUrl };
      });
      setImageErrorById((prev) => {
        if (!(tempId in prev)) return prev;
        const next = { ...prev };
        delete next[tempId];
        return next;
      });
      setErrorMessage(null);
      setUploadingImages((prev) => ({ ...prev, [tempId]: true }));

      try {
        const compressedFile = await compressImageForUpload(source);
        const supabase = createClient();
        const extension =
          compressedFile.name.split(".").pop()?.toLowerCase() || "webp";
        const filePath = `simulacros/${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}.${extension}`;

        const { error: uploadError } = await supabase.storage
          .from("preguntas-img")
          .upload(filePath, compressedFile, {
            cacheControl: "3600",
            contentType: compressedFile.type,
            upsert: false,
          });

        if (uploadError) {
          setImageErrorById((prev) => ({
            ...prev,
            [tempId]: `No se pudo subir la imagen al bucket 'preguntas-img': ${uploadError.message}`,
          }));
          return;
        }

        const { data: publicUrlData } = supabase.storage
          .from("preguntas-img")
          .getPublicUrl(filePath);

        handleUpdateQuestion(tempId, { imagen_url: publicUrlData.publicUrl });
        setImagePreviewById((prev) => {
          const previousUrl = prev[tempId];
          if (previousUrl?.startsWith("blob:")) {
            URL.revokeObjectURL(previousUrl);
          }
          return { ...prev, [tempId]: publicUrlData.publicUrl };
        });
        setStatusMessage("Imagen adjuntada correctamente a la pregunta.");
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Error subiendo imagen.";
        setImageErrorById((prev) => ({ ...prev, [tempId]: msg }));
      } finally {
        setUploadingImages((prev) => {
          if (!(tempId in prev)) return prev;
          const next = { ...prev };
          delete next[tempId];
          return next;
        });
      }
    },
    [handleUpdateQuestion]
  );

  const handleRemoveImage = useCallback(
    (tempId: string) => {
      setImagePreviewById((prev) => {
        const previousUrl = prev[tempId];
        if (previousUrl?.startsWith("blob:")) {
          URL.revokeObjectURL(previousUrl);
        }
        if (!(tempId in prev)) return prev;
        const next = { ...prev };
        delete next[tempId];
        return next;
      });
      setImageErrorById((prev) => {
        if (!(tempId in prev)) return prev;
        const next = { ...prev };
        delete next[tempId];
        return next;
      });
      handleUpdateQuestion(tempId, { imagen_url: null });
    },
    [handleUpdateQuestion]
  );

  const handleImageInputChange = useCallback(
    (tempId: string, event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (file) {
        void uploadImageToStorage(tempId, file);
      }
      event.target.value = "";
    },
    [uploadImageToStorage]
  );

  const handleImagePaste = useCallback(
    (tempId: string, event: ClipboardEvent<HTMLElement>) => {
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
    },
    [uploadImageToStorage]
  );

  const handleBatchImageUpload = useCallback(
    async (files: File[]) => {
      const imageFiles = files.filter((file) => file.type.startsWith("image/"));
      if (imageFiles.length === 0) {
        setErrorMessage("Solo se admiten imágenes PNG, JPG o WebP.");
        return;
      }

      let matched = 0;
      const unmatched: string[] = [];

      for (const file of imageFiles) {
        const match = file.name.match(/(\d+)(?=\.\w+$)/);
        const number = match ? Number.parseInt(match[1], 10) : Number.NaN;
        const target = Number.isFinite(number)
          ? questions.find((question) => question.numero_pregunta === number)
          : undefined;

        if (!target) {
          unmatched.push(file.name);
          continue;
        }

        await uploadImageToStorage(target.tempId, file);
        matched += 1;
      }

      if (matched > 0) {
        setStatusMessage(
          `Subida masiva completada: ${matched} imagen(es) asignadas automáticamente a sus preguntas.`
        );
      }
      if (unmatched.length > 0) {
        setErrorMessage(
          `No se pudo asociar ${unmatched.length} archivo(s). Nombra cada imagen con el número de pregunta (ej. "12.png").`
        );
      }
    },
    [questions, uploadImageToStorage]
  );

  function handleOpenCropModal() {
    if (pdfLastFile) {
      setCropModalOpen(true);
      return;
    }
    pdfFileInputRef.current?.click();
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
        {/* Zona de Examen PDF o Texto Plano */}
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
              <span>1. PDF(s) o Texto del Examen</span>
            </div>
            <p className="mt-1 text-xs text-slate-600 break-words">
              Arrastra uno o varios PDFs (ej. CEPRE 2025-1, CEPRE 2025-2) o pega
              las preguntas directamente en texto plano.
            </p>

            <div className="mt-3">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Etiqueta de origen opcional (para 1 archivo o texto)
              </label>
              <input
                type="text"
                value={customOrigin}
                onChange={(event) => setCustomOrigin(event.target.value)}
                placeholder="Ej. CEPRE 2026-1 (si lo dejas vacío usa el nombre del PDF)"
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
              />
            </div>

            <div className="mt-3">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                O pegar preguntas en texto plano
              </label>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
                <textarea
                  rows={3}
                  value={questionPasteText}
                  onChange={(event) => setQuestionPasteText(event.target.value)}
                  placeholder={"1. Enunciado...\nA) Opción A\nB) Opción B..."}
                  className="min-h-[76px] flex-1 resize-y rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleProcessPlainText}
                  className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-brand-border bg-white px-3.5 text-xs font-bold text-brand-soft-text hover:bg-brand-soft"
                >
                  <ClipboardPaste className="h-4 w-4" />
                  <span>Procesar texto</span>
                </button>
              </div>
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
      <div className="mt-4 space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/40">
        {/* Fila superior: Título + contador a la izquierda, 4 botones en fila horizontal a la derecha */}
        <div className="flex flex-col gap-3 border-b border-slate-200 pb-3.5 lg:flex-row lg:items-center lg:justify-between dark:border-slate-700">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Preguntas del Simulacro
            </h3>
            <span className="inline-flex h-7 items-center rounded-full bg-brand-soft px-2.5 text-xs font-bold text-brand-soft-text">
              {questions.length} cargadas
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRenumberSequential}
              disabled={questions.length === 0}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-50 disabled:text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 dark:disabled:border-slate-700 dark:disabled:bg-slate-900 dark:disabled:text-slate-500"
            >
              <ListOrdered className="h-4 w-4" />
              <span>Renumerar 1..N</span>
            </button>

            <button
              type="button"
              onClick={handleAddManualQuestion}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-brand-border bg-white px-3.5 text-xs font-semibold text-brand-soft-text hover:bg-brand-soft dark:bg-slate-800 dark:hover:bg-slate-700"
            >
              <Plus className="h-4 w-4" />
              <span>+ Agregar pregunta manual</span>
            </button>

            <button
              type="button"
              onClick={() => batchUploadRef.current?.click()}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-brand-border bg-white px-3.5 text-xs font-semibold text-brand-soft-text hover:bg-brand-soft dark:bg-slate-800 dark:hover:bg-slate-700"
            >
              <Upload className="h-4 w-4" />
              <span>Subir imágenes en lote</span>
            </button>

            <input
              ref={batchUploadRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              multiple
              className="hidden"
              onChange={(event) => {
                if (event.target.files?.length) {
                  void handleBatchImageUpload(Array.from(event.target.files));
                }
                event.target.value = "";
              }}
            />

            <button
              type="button"
              onClick={handleOpenCropModal}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-emerald-500 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-600 dark:bg-emerald-900/50 dark:hover:bg-emerald-500/80"
              title="Recortar gráficos del PDF"
            >
              <Layers className="h-4 w-4" />
              <span>Recortar gráficos del PDF</span>
            </button>

            <input
              ref={pdfFileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) {
                  setPdfLastFile(file);
                  setCropModalOpen(true);
                }
                event.target.value = "";
              }}
            />

            {confirmClearKeys ? (
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1 dark:border-amber-700 dark:bg-amber-950/50">
                <span className="text-xs font-bold text-amber-950 dark:text-amber-200">
                  ¿Limpiar claves?
                </span>
                <button
                  type="button"
                  onClick={handleClearAllKeys}
                  className="min-h-[34px] rounded-lg bg-amber-700 px-3 text-xs font-bold text-white hover:bg-amber-800"
                >
                  Confirmar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearKeys(false)}
                  className="min-h-[34px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={questions.length === 0 && !keyPasteText.trim()}
                onClick={() => {
                  setConfirmClearKeys(true);
                  setConfirmClearQuestions(false);
                }}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-50 disabled:text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 dark:disabled:border-slate-700 dark:disabled:bg-slate-900 dark:disabled:text-slate-500"
              >
                <KeyRound className="h-4 w-4" />
                <span>Limpiar claves</span>
              </button>
            )}

            {confirmClearQuestions ? (
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-2.5 py-1 dark:border-red-800 dark:bg-red-950/50">
                <span className="text-xs font-bold text-red-900 dark:text-red-200">
                  ¿Vaciar {questions.length} preguntas?
                </span>
                <button
                  type="button"
                  onClick={handleClearAllQuestions}
                  className="min-h-[34px] rounded-lg bg-red-700 px-3 text-xs font-bold text-white hover:bg-red-800"
                >
                  Vaciar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearQuestions(false)}
                  className="min-h-[34px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={questions.length === 0}
                onClick={() => {
                  setConfirmClearQuestions(true);
                  setConfirmClearKeys(false);
                }}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-red-300 bg-white px-3.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-50 disabled:text-slate-600 dark:border-red-900/60 dark:bg-slate-800 dark:text-red-300 dark:hover:bg-red-950/40 dark:disabled:border-slate-700 dark:disabled:bg-slate-900 dark:disabled:text-slate-500"
              >
                <Trash2 className="h-4 w-4" />
                <span>Vaciar preguntas cargadas</span>
              </button>
            )}
          </div>
        </div>

        {/* Fila siguiente: Controles de asignación de rango alineados en barra de ancho completo */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4 sm:items-end">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Desde P#
            </label>
            <input
              type="number"
              min={1}
              value={rangeStart}
              onChange={(event) => setRangeStart(event.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Hasta P#
            </label>
            <input
              type="number"
              min={1}
              value={rangeEnd}
              onChange={(event) => setRangeEnd(event.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Asignar al bloque
            </label>
            <select
              value={effectiveRangeBlockId}
              onChange={(event) => setRangeBlockId(event.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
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
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
          >
            <Layers className="h-4 w-4" />
            <span>Aplicar rango</span>
          </button>
        </div>

        {/* Actitudinal por Rango (UNMSM) */}
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 dark:border-amber-800/60 dark:bg-amber-950/30">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex-1">
              <p className="flex items-center gap-1.5 text-xs font-bold text-amber-950 dark:text-amber-200">
                <Award className="h-4 w-4 text-amber-700 dark:text-amber-400" />
                <span>
                  Actitudinal por Rango (UNMSM, ej. P{rangeStart || "1"}–P
                  {rangeEnd || "10"} · 0 pts en contra)
                </span>
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
                {CLAVE_OPTIONS.map((clave) => (
                  <div key={clave}>
                    <label className="mb-0.5 block text-[11px] font-bold text-amber-900 dark:text-amber-200">
                      Opción {clave}
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={rangeActitudinalWeights[clave]}
                      onChange={(event) => {
                        const parsed = Number.parseFloat(event.target.value);
                        setRangeActitudinalWeights((prev) => ({
                          ...prev,
                          [clave]: Number.isFinite(parsed) ? parsed : 0,
                        }));
                      }}
                      className="min-h-[40px] w-full rounded-lg border border-amber-300 bg-white px-2.5 text-xs font-bold text-slate-900 dark:border-amber-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={questions.length === 0}
                onClick={() => handleApplyActitudinalByRange(true)}
                className="min-h-[44px] rounded-xl bg-amber-600 px-3.5 text-xs font-bold text-white hover:bg-amber-700 disabled:cursor-not-allowed disabled:bg-amber-600/50"
              >
                Aplicar Actitudinal (P{rangeStart || "1"}–P{rangeEnd || "10"})
              </button>
              <button
                type="button"
                disabled={questions.length === 0}
                onClick={() => handleApplyActitudinalByRange(false)}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-bold text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-50 disabled:text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 dark:disabled:border-slate-700 dark:disabled:bg-slate-900 dark:disabled:text-slate-500"
              >
                Quitar Actitudinal
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-[1fr_220px_auto] lg:items-center">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Buscar por número, curso, enunciado u origen..."
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pr-3 pl-10 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
          <select
            value={filterBlockId}
            onChange={(event) => setFilterBlockId(event.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="ALL">Todos los bloques ({questions.length})</option>
            {bloques.map((bloque) => (
              <option key={bloque.tempId} value={bloque.tempId}>
                Solo {bloque.nombre || `Bloque ${bloque.orden}`}
              </option>
            ))}
          </select>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyMissingKey((v) => !v)}
              className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition-colors ${
                onlyMissingKey
                  ? "border-amber-400 bg-amber-100 text-amber-950 dark:border-amber-600 dark:bg-amber-950/50 dark:text-amber-100"
                  : "border-slate-300 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              }`}
            >
              <span>Solo sin clave ({missingKeyCount})</span>
            </button>
            <button
              type="button"
              onClick={handleToggleExpandAll}
              disabled={filteredQuestions.length === 0}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {filteredQuestions.length > 0 && filteredQuestions.every((q) => expandedIds[q.tempId]) ? "Contraer todo" : "Expandir todo"}
            </button>
          </div>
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
          {filteredQuestions.map((question, idx) => {
            const globalIndex = questions.findIndex((item) => item.tempId === question.tempId);
            return (
              <QuestionEditorCard
                key={question.tempId}
                question={question}
                index={idx}
                isFirst={globalIndex <= 0}
                isLast={globalIndex >= questions.length - 1}
                isExpanded={Boolean(expandedIds[question.tempId])}
                bloques={bloques}
                defaultBlockId={defaultBlockId}
                isUploadingImage={Boolean(uploadingImages[question.tempId])}
                imagePreviewUrl={imagePreviewById[question.tempId] ?? null}
                imageError={imageErrorById[question.tempId] ?? null}
                onToggleExpand={handleToggleExpand}
                onUpdateQuestion={handleUpdateQuestion}
                onRemoveImage={handleRemoveImage}
                onUpdateAlternative={handleUpdateAlternative}
                onToggleActitudinal={handleToggleQuestionActitudinal}
                onUpdateActitudinalScore={handleUpdateActitudinalScore}
                onMoveQuestion={handleMoveQuestion}
                onDeleteQuestion={handleDeleteQuestion}
                onImagePaste={handleImagePaste}
                onImageInputChange={handleImageInputChange}
              />
            );
          })}
        </div>
      )}

      <datalist id="preuniversitario-cursos-list">
        {PREUNIVERSITARIO_CURSOS.map((curso) => (
          <option key={curso} value={curso} />
        ))}
      </datalist>

      {cropModalOpen && pdfLastFile ? (
        <PdfCropModal
          file={pdfLastFile}
          questions={questions}
          onAssignImage={uploadImageToStorage}
          onClose={() => setCropModalOpen(false)}
        />
      ) : null}
    </section>
  );
}

interface CropSelection {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface PdfCropModalProps {
  file: File;
  questions: ParsedQuestionDraft[];
  onAssignImage: (tempId: string, source: File | Blob) => void;
  onClose: () => void;
}

function PdfCropModal({
  file,
  questions,
  onAssignImage,
  onClose,
}: PdfCropModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<PDFDocumentProxy | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);

  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [selection, setSelection] = useState<CropSelection | null>(null);
  const [targetQuestionId, setTargetQuestionId] = useState(
    questions[0]?.tempId ?? ""
  );
  const [modalError, setModalError] = useState<string | null>(null);
  const [modalStatus, setModalStatus] = useState<string | null>(null);

  const renderPage = useCallback(async (pageNumber: number) => {
    const doc = pdfDocRef.current;
    const canvas = canvasRef.current;
    if (!doc || !canvas) return;

    setIsLoading(true);
    setModalError(null);
    try {
      const page = await doc.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1.4 });
      const context = canvas.getContext("2d");
      if (!context) {
        setModalError("No se pudo preparar el lienzo del PDF.");
        return;
      }
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      context.clearRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: context, canvas, viewport }).promise;
      setCurrentPage(pageNumber);
      setSelection(null);
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : "No se pudo renderizar el PDF."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    let loadingTask: PDFDocumentLoadingTask | null = null;

    async function load() {
      setIsLoading(true);
      setModalError(null);
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
        const buffer = await file.arrayBuffer();
        loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
        const doc = await loadingTask.promise;
        if (cancelled) {
          await loadingTask.destroy();
          return;
        }
        pdfDocRef.current = doc;
        setTotalPages(doc.numPages);
        await renderPage(1);
      } catch (err) {
        if (!cancelled) {
          setModalError(
            err instanceof Error ? err.message : "No se pudo abrir el PDF."
          );
          setIsLoading(false);
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
      pdfDocRef.current = null;
      if (loadingTask) {
        void loadingTask.destroy();
      }
    };
  }, [file, renderPage]);

  useEffect(() => {
    if (!targetQuestionId && questions[0]) {
      const firstQuestionId = questions[0].tempId;
      const timer = window.setTimeout(() => {
        setTargetQuestionId(firstQuestionId);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [questions, targetQuestionId]);

  function getCanvasPoint(event: MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? canvas.width / rect.width : 1;
    const scaleY = rect.height > 0 ? canvas.height / rect.height : 1;
    return {
      x: Math.min(
        canvas.width,
        Math.max(0, (event.clientX - rect.left) * scaleX)
      ),
      y: Math.min(
        canvas.height,
        Math.max(0, (event.clientY - rect.top) * scaleY)
      ),
    };
  }

  function handleMouseDown(event: MouseEvent<HTMLCanvasElement>) {
    if (isLoading) return;
    const point = getCanvasPoint(event);
    dragStartRef.current = point;
    setSelection({ x: point.x, y: point.y, width: 0, height: 0 });
  }

  function handleMouseMove(event: MouseEvent<HTMLCanvasElement>) {
    const start = dragStartRef.current;
    if (!start) return;
    const point = getCanvasPoint(event);
    setSelection({
      x: Math.min(start.x, point.x),
      y: Math.min(start.y, point.y),
      width: Math.abs(point.x - start.x),
      height: Math.abs(point.y - start.y),
    });
  }

  function handleMouseUp() {
    dragStartRef.current = null;
    setSelection((prev) => {
      if (!prev || prev.width < 4 || prev.height < 4) return null;
      return prev;
    });
  }

  function handleSaveCrop() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!selection || selection.width < 4 || selection.height < 4) {
      setModalError(
        "Arrastra sobre el PDF para seleccionar el gráfico a recortar."
      );
      return;
    }
    if (!targetQuestionId) {
      setModalError("Selecciona la pregunta a la que pertenece el recorte.");
      return;
    }

    const cropped = document.createElement("canvas");
    cropped.width = Math.max(1, Math.round(selection.width));
    cropped.height = Math.max(1, Math.round(selection.height));
    const context = cropped.getContext("2d");
    if (!context) {
      setModalError("No se pudo generar el recorte.");
      return;
    }

    context.drawImage(
      canvas,
      selection.x,
      selection.y,
      selection.width,
      selection.height,
      0,
      0,
      cropped.width,
      cropped.height
    );

    cropped.toBlob(
      (blob) => {
        if (!blob) {
          setModalError("No se pudo generar el recorte.");
          return;
        }
        onAssignImage(targetQuestionId, blob);
        setModalStatus("Recorte enviado a la pregunta seleccionada.");
        setModalError(null);
        setSelection(null);
      },
      "image/webp",
      0.92
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <h3 className="text-lg font-bold text-slate-900">
              Recortar gráficos del PDF
            </h3>
            <p className="truncate text-xs text-slate-500">{file.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-5 py-3">
          <select
            value={targetQuestionId}
            onChange={(event) => setTargetQuestionId(event.target.value)}
            className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-900 focus:border-brand focus:outline-none"
          >
            {questions.length === 0 ? (
              <option value="">Sin preguntas cargadas</option>
            ) : (
              questions.map((question) => (
                <option key={question.tempId} value={question.tempId}>
                  {`Pregunta ${question.numero_pregunta}`}
                </option>
              ))
            )}
          </select>
          <button
            type="button"
            onClick={() => void renderPage(Math.max(1, currentPage - 1))}
            disabled={isLoading || currentPage <= 1}
            className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Anterior
          </button>
          <span className="text-xs font-semibold text-slate-600">
            Página {currentPage} de {totalPages}
          </span>
          <button
            type="button"
            onClick={() =>
              void renderPage(Math.min(totalPages, currentPage + 1))
            }
            disabled={isLoading || currentPage >= totalPages}
            className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Siguiente
          </button>
        </div>

        <div className="flex-1 overflow-auto bg-slate-100 p-4">
          <div className="relative mx-auto inline-block">
            <canvas
              ref={canvasRef}
              className="block cursor-crosshair bg-white shadow"
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
            />
            {selection ? (
              <div
                className="pointer-events-none absolute border-2 border-brand bg-brand/20"
                style={{
                  left: selection.x,
                  top: selection.y,
                  width: selection.width,
                  height: selection.height,
                }}
              />
            ) : null}
            {isLoading ? (
              <div className="absolute inset-0 flex items-center justify-center bg-white/70">
                <Loader2 className="h-6 w-6 animate-spin text-brand" />
              </div>
            ) : null}
          </div>
        </div>

        {modalError || modalStatus ? (
          <div className="px-5 pt-3">
            {modalError ? (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800">
                {modalError}
              </p>
            ) : null}
            {modalStatus ? (
              <p className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                {modalStatus}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-5 py-4">
          <p className="text-xs text-slate-500">
            Arrastra sobre el PDF para seleccionar el gráfico y elige la
            pregunta destino.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100"
            >
              Cerrar
            </button>
            <button
              type="button"
              onClick={handleSaveCrop}
              disabled={!selection || questions.length === 0}
              className="min-h-[40px] rounded-lg bg-brand px-3.5 text-xs font-bold text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              Guardar recorte
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
