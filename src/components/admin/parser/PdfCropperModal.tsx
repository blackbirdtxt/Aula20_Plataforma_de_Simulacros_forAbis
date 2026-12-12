"use client";

import {
  type MouseEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Loader2, X } from "lucide-react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";
import type {
  CropSelection,
  PdfCropModalProps,
} from "@/components/admin/parser/parserTypes";

export function PdfCropperModal({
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
