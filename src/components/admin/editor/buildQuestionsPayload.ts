import type { SimulacroTemplateId } from "@/components/admin/BlockScoreEditor";
import type { ParsedQuestionDraft } from "@/lib/pdfParser";
import { getUnacCourseWeights } from "@/lib/scoreCalculator";
import type { EditableBloqueDraft } from "./types";

type BuildQuestionsPayloadParams = {
  targetSimulacroId: string;
  blockIdMap: Map<string, string>;
  fallbackPersistedBlockId: string;
  selectedTemplateId: SimulacroTemplateId;
  bloques: EditableBloqueDraft[];
  questions: ParsedQuestionDraft[];
};

export function buildQuestionsPayload({
  targetSimulacroId,
  blockIdMap,
  fallbackPersistedBlockId,
  selectedTemplateId,
  bloques,
  questions,
}: BuildQuestionsPayloadParams) {
  const isMultiBloqueMode =
    selectedTemplateId === "unac-multibloque" ||
    bloques.some((b) => Boolean(b.pesos_unac));
  const draftBlockById = new Map(bloques.map((b) => [b.tempId, b]));
  const fallbackDraftBlock = bloques[0];

  return questions.map((question) => {
    const assignedDraftBlock =
      draftBlockById.get(question.bloque_temp_id) ?? fallbackDraftBlock;
    const cleanAlternativas = { ...question.alternativas };

    if (isMultiBloqueMode) {
      const resolvedWeights = assignedDraftBlock?.pesos_unac
        ? { ...assignedDraftBlock.pesos_unac }
        : (getUnacCourseWeights(cleanAlternativas._curso) ??
          getUnacCourseWeights(assignedDraftBlock?.nombre) ?? {
            b1: assignedDraftBlock?.puntos_favor ?? 1,
            b2: assignedDraftBlock?.puntos_favor ?? 1,
            b3: assignedDraftBlock?.puntos_favor ?? 1,
          });
      cleanAlternativas._pesos_unac = resolvedWeights;
      if (
        !cleanAlternativas._curso?.trim() &&
        assignedDraftBlock?.nombre.trim()
      ) {
        cleanAlternativas._curso = assignedDraftBlock.nombre.trim();
      }
    } else {
      delete cleanAlternativas._pesos_unac;
    }

    return {
      simulacro_id: targetSimulacroId,
      bloque_id:
        blockIdMap.get(question.bloque_temp_id) ?? fallbackPersistedBlockId,
      numero_pregunta: question.numero_pregunta,
      origen_proceso: question.origen_proceso.trim() || "GENERAL",
      enunciado:
        question.enunciado.trim() ||
        `Pregunta ${question.numero_pregunta} (ver gráfico adjunto)`,
      imagen_url: question.imagen_url,
      alternativas: cleanAlternativas,
      clave_correcta: question.clave_correcta ?? "A",
    };
  });
}
