import type { PadronDraft } from "@/components/admin/PadronUploader";
import type { ParsedQuestionDraft } from "@/lib/pdfParser";
import { slugify } from "./utils";
import type { EditableBloqueDraft } from "./types";

type ValidateSimulacroFormParams = {
  titulo: string;
  slug: string;
  fechaInicioLocal: string;
  duracionMinutos: string;
  bloques: EditableBloqueDraft[];
  questions: ParsedQuestionDraft[];
  restringirPadron: boolean;
  padronEntries: PadronDraft[];
};

export type SimulacroFormValidation =
  | {
      ok: true;
      trimmedTitle: string;
      normalizedSlug: string;
      parsedStartDate: Date;
      parsedDuration: number;
    }
  | { ok: false; error: string };

export function validateSimulacroForm({
  titulo,
  slug,
  fechaInicioLocal,
  duracionMinutos,
  bloques,
  questions,
  restringirPadron,
  padronEntries,
}: ValidateSimulacroFormParams): SimulacroFormValidation {
  const trimmedTitle = titulo.trim();
  const normalizedSlug = slugify(slug);
  const parsedStartDate = new Date(fechaInicioLocal);
  const parsedDuration = Number.parseInt(duracionMinutos, 10);

  if (!trimmedTitle) {
    return { ok: false, error: "Ingresa el título del simulacro." };
  }
  if (!normalizedSlug) {
    return {
      ok: false,
      error: "Ingresa un identificador URL (slug) válido.",
    };
  }
  if (Number.isNaN(parsedStartDate.getTime())) {
    return {
      ok: false,
      error: "Selecciona una fecha y hora de inicio válidas.",
    };
  }
  if (!Number.isFinite(parsedDuration) || parsedDuration < 1) {
    return {
      ok: false,
      error: "La duración debe ser de al menos 1 minuto.",
    };
  }
  if (bloques.length === 0) {
    return {
      ok: false,
      error: "Debe existir al menos un bloque de evaluación.",
    };
  }
  if (bloques.some((bloque) => !bloque.nombre.trim())) {
    return {
      ok: false,
      error: "Todos los bloques deben tener un nombre.",
    };
  }
  if (questions.length === 0) {
    return {
      ok: false,
      error:
        "Agrega al menos una pregunta (importando PDF o manualmente) antes de guardar.",
    };
  }

  const seenNumbers = new Set<number>();
  for (const question of questions) {
    if (
      !Number.isFinite(question.numero_pregunta) ||
      question.numero_pregunta < 1
    ) {
      return {
        ok: false,
        error:
          "Todas las preguntas deben tener un número válido mayor a 0.",
      };
    }
    if (seenNumbers.has(question.numero_pregunta)) {
      return {
        ok: false,
        error: `El número de pregunta ${question.numero_pregunta} está repetido. Usa 'Renumerar 1..N' o corrige la numeración antes de guardar.`,
      };
    }
    seenNumbers.add(question.numero_pregunta);
    if (!question.enunciado.trim() && !question.imagen_url) {
      return {
        ok: false,
        error: `La pregunta N° ${question.numero_pregunta} no tiene enunciado ni imagen adjunta.`,
      };
    }
  }

  if (restringirPadron && padronEntries.length === 0) {
    return {
      ok: false,
      error:
        "Activaste 'Restringir acceso por padrón', pero la lista de habilitados está vacía.",
    };
  }

  return {
    ok: true,
    trimmedTitle,
    normalizedSlug,
    parsedStartDate,
    parsedDuration,
  };
}
