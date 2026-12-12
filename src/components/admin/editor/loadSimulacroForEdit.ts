import type { SimulacroTemplateId } from "@/components/admin/BlockScoreEditor";
import type { PadronDraft } from "@/components/admin/PadronUploader";
import type { ParsedQuestionDraft } from "@/lib/pdfParser";
import {
  calculateUnacPenalty,
  getActitudinalPuntajes,
  getUnacCourseWeights,
  isActitudinalQuestion,
} from "@/lib/scoreCalculator";
import { createClient } from "@/lib/supabase/client";
import type { Pregunta } from "@/types/database";
import { createInitialBlocks, toDateTimeLocalValue } from "./utils";
import type { EditableBloqueDraft } from "./types";

export type LoadedSimulacroEditorData = {
  titulo: string;
  slug: string;
  area: string;
  fechaInicioLocal: string;
  duracionMinutos: string;
  modalidad: "presencial" | "virtual";
  restringirPadron: boolean;
  mostrarResultadosAlumno: boolean;
  carpetaId: string;
  salon: string;
  selectedTemplateId: SimulacroTemplateId;
  bloques: EditableBloqueDraft[];
  originalBlockIds: string[];
  questions: ParsedQuestionDraft[];
  padronEntries: PadronDraft[];
  existingEntregasCount: number;
};

export async function loadSimulacroForEdit(
  simulacroId: string
): Promise<LoadedSimulacroEditorData> {
  const supabase = createClient();
  const { data: simData, error: simError } = await supabase
    .from("simulacros")
    .select("*")
    .eq("id", simulacroId)
    .maybeSingle();

  if (simError) {
    throw new Error(`Error cargando simulacro: ${simError.message}`);
  }
  if (!simData) {
    throw new Error("No se encontró el simulacro solicitado.");
  }

  const [
    { data: bloquesData, error: bloquesError },
    { data: preguntasData, error: preguntasError },
    { data: padronData, error: padronError },
    { count: entregasCount },
  ] = await Promise.all([
    supabase
      .from("bloques")
      .select("*")
      .eq("simulacro_id", simulacroId)
      .order("orden", { ascending: true }),
    supabase
      .from("preguntas")
      .select("*")
      .eq("simulacro_id", simulacroId)
      .order("numero_pregunta", { ascending: true }),
    supabase
      .from("padron_habilitados")
      .select("*")
      .eq("simulacro_id", simulacroId),
    supabase
      .from("entregas_alumnos")
      .select("id", { count: "exact", head: true })
      .eq("simulacro_id", simulacroId),
  ]);

  if (bloquesError || preguntasError || padronError) {
    throw new Error(
      bloquesError?.message ??
        preguntasError?.message ??
        padronError?.message ??
        "Error cargando datos del simulacro."
    );
  }

  const loadedBloques = bloquesData ?? [];
  const loadedPreguntas = preguntasData ?? [];
  const hasMultiBloque = loadedPreguntas.some((p) =>
    Boolean(p.alternativas?._pesos_unac)
  );
  const hasActitudinal = loadedPreguntas.some((p) =>
    isActitudinalQuestion(p.alternativas)
  );

  let selectedTemplateId: SimulacroTemplateId = "personalizado";
  if (hasMultiBloque) {
    selectedTemplateId = "unac-multibloque";
  } else if (hasActitudinal) {
    selectedTemplateId = "unmsm-ordinario";
  }

  const questionsByBlockId = new Map<string, Pregunta[]>();
  for (const q of loadedPreguntas) {
    const list = questionsByBlockId.get(q.bloque_id) ?? [];
    list.push(q);
    questionsByBlockId.set(q.bloque_id, list);
  }

  const mappedBloques: EditableBloqueDraft[] = loadedBloques.map((b) => {
    const blockQuestions = questionsByBlockId.get(b.id) ?? [];
    const firstMultiQ = blockQuestions.find((q) =>
      Boolean(q.alternativas?._pesos_unac)
    );
    const firstActQ = blockQuestions.find((q) =>
      isActitudinalQuestion(q.alternativas)
    );
    const favor = Number(b.puntos_favor);
    const contra = Number(b.puntos_contra);

    const inferredPesos = hasMultiBloque
      ? (firstMultiQ?.alternativas?._pesos_unac ??
        getUnacCourseWeights(b.nombre) ?? {
          b1: favor,
          b2: favor,
          b3: favor,
        })
      : undefined;

    return {
      tempId: b.id,
      persistedId: b.id,
      nombre: b.nombre,
      orden: b.orden,
      puntos_favor: favor,
      puntos_contra: contra,
      puntos_blanco: Number(b.puntos_blanco),
      penalidad_unac:
        hasMultiBloque ||
        (favor > 0 &&
          Math.abs(contra - calculateUnacPenalty(favor)) <= 0.002),
      es_actitudinal: Boolean(firstActQ),
      puntajes_actitudinales: firstActQ
        ? getActitudinalPuntajes(firstActQ.alternativas)
        : undefined,
      pesos_unac: inferredPesos,
    };
  });

  const mappedQuestions: ParsedQuestionDraft[] = loadedPreguntas.map((q) => ({
    tempId: q.id,
    numero_pregunta: q.numero_pregunta,
    origen_proceso: q.origen_proceso ?? "GENERAL",
    enunciado: q.enunciado,
    imagen_url: q.imagen_url,
    alternativas: {
      A: q.alternativas?.A ?? "",
      B: q.alternativas?.B ?? "",
      C: q.alternativas?.C ?? "",
      D: q.alternativas?.D ?? "",
      E: q.alternativas?.E ?? "",
      ...(q.alternativas?._curso ? { _curso: q.alternativas._curso } : {}),
      ...(q.alternativas?._actitudinal ? { _actitudinal: true } : {}),
      ...(q.alternativas?._puntajes
        ? { _puntajes: { ...q.alternativas._puntajes } }
        : {}),
      ...(q.alternativas?._pesos_unac
        ? { _pesos_unac: { ...q.alternativas._pesos_unac } }
        : {}),
    },
    clave_correcta: q.clave_correcta ?? "A",
    bloque_temp_id: q.bloque_id,
  }));

  return {
    titulo: simData.titulo,
    slug: simData.slug,
    area: simData.area ?? "GENERAL",
    fechaInicioLocal: toDateTimeLocalValue(simData.fecha_inicio),
    duracionMinutos: String(simData.duracion_minutos),
    modalidad: simData.modalidad === "virtual" ? "virtual" : "presencial",
    restringirPadron: Boolean(simData.restringir_padron),
    mostrarResultadosAlumno: Boolean(simData.mostrar_resultados_alumno),
    carpetaId: simData.carpeta_id ?? "",
    salon: simData.salon ?? "",
    selectedTemplateId,
    bloques:
      mappedBloques.length > 0 ? mappedBloques : createInitialBlocks(),
    originalBlockIds: loadedBloques.map((b) => b.id),
    questions: mappedQuestions,
    padronEntries: (padronData ?? []).map((entry) => ({
      dni_codigo: entry.dni_codigo,
      nombre_completo: entry.nombre_completo ?? "",
      aula_turno: entry.aula_turno ?? "",
    })),
    existingEntregasCount: entregasCount ?? 0,
  };
}
