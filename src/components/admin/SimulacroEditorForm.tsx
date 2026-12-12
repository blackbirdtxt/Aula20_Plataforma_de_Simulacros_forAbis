"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Calculator,
  CalendarClock,
  CheckCircle2,
  Save,
} from "lucide-react";
import {
  BlockScoreEditor,
  SIMULACRO_TEMPLATES,
  type BloqueDraft,
  type SimulacroTemplateId,
} from "@/components/admin/BlockScoreEditor";
import {
  PadronUploader,
  type PadronDraft,
} from "@/components/admin/PadronUploader";
import {
  applyTemplateBlocksToQuestion,
  PdfDropzoneParser,
} from "@/components/admin/PdfDropzoneParser";
import { BeeLoader } from "@/components/ui/BeeLoader";
import type { ParsedQuestionDraft } from "@/lib/pdfParser";
import {
  calculateExamScore,
  calculateUnacPenalty,
  DEFAULT_ACTITUDINAL_PUNTAJES,
  getActitudinalPuntajes,
  getUnacCourseWeights,
  isActitudinalQuestion,
} from "@/lib/scoreCalculator";
import { createClient } from "@/lib/supabase/client";
import type {
  Bloque,
  CarpetaSimulacro,
  ModalidadSimulacro,
  Pregunta,
} from "@/types/database";

type EditableBloqueDraft = BloqueDraft & {
  persistedId?: string;
};

interface SimulacroEditorFormProps {
  mode: "create" | "edit";
  simulacroId?: string;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function getDefaultDateTimeLocal(): string {
  const date = new Date(Date.now() + 60 * 60_000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toDateTimeLocalValue(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return getDefaultDateTimeLocal();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function createInitialBlocks(): EditableBloqueDraft[] {
  return [
    {
      tempId: "blk-initial-1",
      nombre: "Habilidades (Verbal y Lógico-Matemática)",
      orden: 1,
      puntos_favor: 20,
      puntos_contra: 0,
      puntos_blanco: 0,
    },
    {
      tempId: "blk-initial-2",
      nombre: "Conocimientos",
      orden: 2,
      puntos_favor: 20,
      puntos_contra: 0,
      puntos_blanco: 0,
    },
  ];
}

export function SimulacroEditorForm({
  mode,
  simulacroId,
}: SimulacroEditorFormProps) {
  const router = useRouter();
  const isEditMode = mode === "edit" && Boolean(simulacroId);

  const [isLoadingInitial, setIsLoadingInitial] = useState(isEditMode);
  const [titulo, setTitulo] = useState("");
  const [slug, setSlug] = useState("");
  const [isSlugManual, setIsSlugManual] = useState(isEditMode);
  const [area, setArea] = useState("GENERAL");
  const [fechaInicioLocal, setFechaInicioLocal] = useState("");
  const [duracionMinutos, setDuracionMinutos] = useState("180");
  const [modalidad, setModalidad] = useState<ModalidadSimulacro>("presencial");
  const [restringirPadron, setRestringirPadron] = useState(false);
  const [mostrarResultadosAlumno, setMostrarResultadosAlumno] = useState(false);
  const [carpetaId, setCarpetaId] = useState("");
  const [salon, setSalon] = useState("");
  const [carpetas, setCarpetas] = useState<CarpetaSimulacro[]>([]);

  const [selectedTemplateId, setSelectedTemplateId] =
    useState<SimulacroTemplateId>("personalizado");
  const [bloques, setBloques] = useState<EditableBloqueDraft[]>(
    createInitialBlocks
  );
  const [originalBlockIds, setOriginalBlockIds] = useState<string[]>([]);
  const [questions, setQuestions] = useState<ParsedQuestionDraft[]>([]);
  const [padronEntries, setPadronEntries] = useState<PadronDraft[]>([]);
  const [existingEntregasCount, setExistingEntregasCount] = useState(0);

  const [isSaving, setIsSaving] = useState(false);
  const [isRecalculating, setIsRecalculating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isEditMode) {
      const timer = window.setTimeout(() => {
        setFechaInicioLocal((prev) => prev || getDefaultDateTimeLocal());
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [isEditMode]);

  useEffect(() => {
    let cancelled = false;
    async function loadCarpetas() {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user?.id || cancelled) return;
        const { data } = await supabase
          .from("carpetas_simulacros")
          .select("*")
          .eq("tutor_id", user.id)
          .order("nombre", { ascending: true });
        if (!cancelled && data) {
          setCarpetas(data);
        }
      } catch {
        // Opcional: si no hay carpetas o tabla aún, continúa sin bloquear
      }
    }
    void loadCarpetas();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadExistingSimulacro = useCallback(async () => {
    if (!isEditMode || !simulacroId) return;

    setIsLoadingInitial(true);
    setErrorMessage(null);

    try {
      const supabase = createClient();
      const { data: simData, error: simError } = await supabase
        .from("simulacros")
        .select("*")
        .eq("id", simulacroId)
        .maybeSingle();

      if (simError) {
        setErrorMessage(`Error cargando simulacro: ${simError.message}`);
        return;
      }
      if (!simData) {
        setErrorMessage("No se encontró el simulacro solicitado.");
        return;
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
        setErrorMessage(
          bloquesError?.message ??
            preguntasError?.message ??
            padronError?.message ??
            "Error cargando datos del simulacro."
        );
        return;
      }

      const loadedBloques = bloquesData ?? [];
      const loadedPreguntas = preguntasData ?? [];
      const hasMultiBloque = loadedPreguntas.some((p) =>
        Boolean(p.alternativas?._pesos_unac)
      );
      const hasActitudinal = loadedPreguntas.some((p) =>
        isActitudinalQuestion(p.alternativas)
      );

      if (hasMultiBloque) {
        setSelectedTemplateId("unac-multibloque");
      } else if (hasActitudinal) {
        setSelectedTemplateId("unmsm-ordinario");
      } else {
        setSelectedTemplateId("personalizado");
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

      const mappedQuestions: ParsedQuestionDraft[] = loadedPreguntas.map(
        (q) => ({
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
        })
      );

      setTitulo(simData.titulo);
      setSlug(simData.slug);
      setIsSlugManual(true);
      setArea(simData.area ?? "GENERAL");
      setFechaInicioLocal(toDateTimeLocalValue(simData.fecha_inicio));
      setDuracionMinutos(String(simData.duracion_minutos));
      setModalidad(
        simData.modalidad === "virtual" ? "virtual" : "presencial"
      );
      setRestringirPadron(Boolean(simData.restringir_padron));
      setMostrarResultadosAlumno(Boolean(simData.mostrar_resultados_alumno));
      setCarpetaId(simData.carpeta_id ?? "");
      setSalon(simData.salon ?? "");
      setBloques(
        mappedBloques.length > 0 ? mappedBloques : createInitialBlocks()
      );
      setOriginalBlockIds(loadedBloques.map((b) => b.id));
      setQuestions(mappedQuestions);
      setPadronEntries(
        (padronData ?? []).map((entry) => ({
          dni_codigo: entry.dni_codigo,
          nombre_completo: entry.nombre_completo ?? "",
          aula_turno: entry.aula_turno ?? "",
        }))
      );
      setExistingEntregasCount(entregasCount ?? 0);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Error cargando el simulacro."
      );
    } finally {
      setIsLoadingInitial(false);
    }
  }, [isEditMode, simulacroId]);

  useEffect(() => {
    if (!isEditMode) return;
    const timer = window.setTimeout(() => {
      void loadExistingSimulacro();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [isEditMode, loadExistingSimulacro]);

  const questionCountByBlock = useMemo(() => {
    const counts: Record<string, number> = {};
    const fallbackBlockId = bloques[0]?.tempId ?? "";
    for (const question of questions) {
      const targetId = bloques.some((b) => b.tempId === question.bloque_temp_id)
        ? question.bloque_temp_id
        : fallbackBlockId;
      if (targetId) {
        counts[targetId] = (counts[targetId] ?? 0) + 1;
      }
    }
    return counts;
  }, [bloques, questions]);

  const editorPreventiveWarnings = useMemo(() => {
    const emptyBlocks = bloques
      .filter((b) => (questionCountByBlock[b.tempId] ?? 0) === 0)
      .map((b) => b.nombre.trim() || `Bloque ${b.orden}`);

    const missingNumbers: number[] = [];
    if (questions.length > 0) {
      const uniqueSortedNums = Array.from(
        new Set(
          questions
            .map((q) => q.numero_pregunta)
            .filter((n) => Number.isFinite(n) && n >= 1)
        )
      ).sort((a, b) => a - b);

      for (let i = 1; i < uniqueSortedNums.length; i += 1) {
        const prev = uniqueSortedNums[i - 1];
        const curr = uniqueSortedNums[i];
        if (curr - prev > 1) {
          for (let missing = prev + 1; missing < curr; missing += 1) {
            missingNumbers.push(missing);
            if (missingNumbers.length >= 15) break;
          }
        }
        if (missingNumbers.length >= 15) break;
      }
    }

    return {
      emptyBlocks,
      missingNumbers,
    };
  }, [bloques, questionCountByBlock, questions]);

  function handleTitleChange(nextTitle: string) {
    setTitulo(nextTitle);
    if (!isSlugManual) {
      setSlug(slugify(nextTitle));
    }
  }

  function handleApplyTemplate(
    templateId: SimulacroTemplateId,
    nextBloques: BloqueDraft[]
  ) {
    setSelectedTemplateId(templateId);
    setBloques(nextBloques);

    const tplInfo = SIMULACRO_TEMPLATES.find((t) => t.id === templateId);
    if (tplInfo?.areaSugerida) {
      const isDefaultOrTemplateArea =
        area === "GENERAL" ||
        SIMULACRO_TEMPLATES.some((t) => t.areaSugerida === area);
      if (isDefaultOrTemplateArea) {
        setArea(tplInfo.areaSugerida);
      }
    }

    if (questions.length > 0) {
      const fallbackId = nextBloques[0]?.tempId ?? "";
      setQuestions((prev) =>
        prev.map((question) => {
          const cleanAlts = { ...question.alternativas };
          delete cleanAlts._actitudinal;
          delete cleanAlts._puntajes;
          delete cleanAlts._pesos_unac;
          return applyTemplateBlocksToQuestion(
            { ...question, alternativas: cleanAlts },
            nextBloques,
            fallbackId
          );
        })
      );
    }
  }

  function handleSyncActitudinalBlock(bloque: BloqueDraft) {
    const weights =
      bloque.puntajes_actitudinales ?? DEFAULT_ACTITUDINAL_PUNTAJES;
    setQuestions((prev) =>
      prev.map((question) => {
        if (question.bloque_temp_id !== bloque.tempId) return question;
        return {
          ...question,
          alternativas: {
            ...question.alternativas,
            _actitudinal: true,
            _puntajes: { ...weights },
          },
        };
      })
    );
    setSuccessMessage(
      `Se aplicaron los puntajes actitudinales a todas las preguntas del bloque "${bloque.nombre}".`
    );
  }

  function buildQuestionsPayload(
    targetSimulacroId: string,
    blockIdMap: Map<string, string>,
    fallbackPersistedBlockId: string
  ) {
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

  function validateForm(): {
    trimmedTitle: string;
    normalizedSlug: string;
    parsedStartDate: Date;
    parsedDuration: number;
  } | null {
    const trimmedTitle = titulo.trim();
    const normalizedSlug = slugify(slug);
    const parsedStartDate = new Date(fechaInicioLocal);
    const parsedDuration = Number.parseInt(duracionMinutos, 10);

    if (!trimmedTitle) {
      setErrorMessage("Ingresa el título del simulacro.");
      return null;
    }
    if (!normalizedSlug) {
      setErrorMessage("Ingresa un identificador URL (slug) válido.");
      return null;
    }
    if (Number.isNaN(parsedStartDate.getTime())) {
      setErrorMessage("Selecciona una fecha y hora de inicio válidas.");
      return null;
    }
    if (!Number.isFinite(parsedDuration) || parsedDuration < 1) {
      setErrorMessage("La duración debe ser de al menos 1 minuto.");
      return null;
    }
    if (bloques.length === 0) {
      setErrorMessage("Debe existir al menos un bloque de evaluación.");
      return null;
    }
    if (bloques.some((bloque) => !bloque.nombre.trim())) {
      setErrorMessage("Todos los bloques deben tener un nombre.");
      return null;
    }
    if (questions.length === 0) {
      setErrorMessage(
        "Agrega al menos una pregunta (importando PDF o manualmente) antes de guardar."
      );
      return null;
    }

    const seenNumbers = new Set<number>();
    for (const question of questions) {
      if (
        !Number.isFinite(question.numero_pregunta) ||
        question.numero_pregunta < 1
      ) {
        setErrorMessage(
          "Todas las preguntas deben tener un número válido mayor a 0."
        );
        return null;
      }
      if (seenNumbers.has(question.numero_pregunta)) {
        setErrorMessage(
          `El número de pregunta ${question.numero_pregunta} está repetido. Usa 'Renumerar 1..N' o corrige la numeración antes de guardar.`
        );
        return null;
      }
      seenNumbers.add(question.numero_pregunta);
      if (!question.enunciado.trim() && !question.imagen_url) {
        setErrorMessage(
          `La pregunta N° ${question.numero_pregunta} no tiene enunciado ni imagen adjunta.`
        );
        return null;
      }
    }

    if (restringirPadron && padronEntries.length === 0) {
      setErrorMessage(
        "Activaste 'Restringir acceso por padrón', pero la lista de habilitados está vacía."
      );
      return null;
    }

    return { trimmedTitle, normalizedSlug, parsedStartDate, parsedDuration };
  }

  async function saveEditedSimulacro(shouldRecalculate: boolean) {
    if (!simulacroId) return;
    setErrorMessage(null);
    setSuccessMessage(null);

    const validated = validateForm();
    if (!validated) return;

    if (shouldRecalculate) {
      setIsRecalculating(true);
    } else {
      setIsSaving(true);
    }

    try {
      const supabase = createClient();

      const simUpdateBase = {
        titulo: validated.trimmedTitle,
        slug: validated.normalizedSlug,
        area: area.trim() || "GENERAL",
        fecha_inicio: validated.parsedStartDate.toISOString(),
        duracion_minutos: validated.parsedDuration,
        restringir_padron: restringirPadron,
        mostrar_resultados_alumno: mostrarResultadosAlumno,
        carpeta_id: carpetaId || null,
        salon: salon.trim() || null,
      };

      let { error: simUpdateError } = await supabase
        .from("simulacros")
        .update({
          ...simUpdateBase,
          modalidad,
        })
        .eq("id", simulacroId);

      if (
        simUpdateError &&
        (simUpdateError.code === "PGRST204" ||
          simUpdateError.code === "42703" ||
          simUpdateError.message.includes("modalidad"))
      ) {
        const fallbackUpdate = await supabase
          .from("simulacros")
          .update(simUpdateBase)
          .eq("id", simulacroId);
        simUpdateError = fallbackUpdate.error;
      }

      if (simUpdateError) {
        if (simUpdateError.code === "23505") {
          setErrorMessage(
            `El slug "${validated.normalizedSlug}" ya existe. Cambia el identificador URL e intenta de nuevo.`
          );
        } else {
          setErrorMessage(
            `Error actualizando simulacro: ${simUpdateError.message}`
          );
        }
        return;
      }

      const blockIdMap = new Map<string, string>();
      const keptPersistedIds = new Set<string>();
      const persistedBloques: Bloque[] = [];

      for (let index = 0; index < bloques.length; index += 1) {
        const draftBlock = bloques[index];
        const payload = {
          nombre: draftBlock.nombre.trim(),
          orden: index + 1,
          puntos_favor: draftBlock.puntos_favor,
          puntos_contra: draftBlock.puntos_contra,
          puntos_blanco: draftBlock.puntos_blanco,
        };

        if (draftBlock.persistedId) {
          const { data: updatedBlock, error: blockUpdErr } = await supabase
            .from("bloques")
            .update(payload)
            .eq("id", draftBlock.persistedId)
            .select("*")
            .single();

          if (blockUpdErr || !updatedBlock) {
            setErrorMessage(
              `Error actualizando bloque "${draftBlock.nombre}": ${
                blockUpdErr?.message ?? "Respuesta vacía"
              }`
            );
            return;
          }
          blockIdMap.set(draftBlock.tempId, updatedBlock.id);
          keptPersistedIds.add(updatedBlock.id);
          persistedBloques.push(updatedBlock);
        } else {
          const { data: insertedBlock, error: blockInsErr } = await supabase
            .from("bloques")
            .insert({
              simulacro_id: simulacroId,
              ...payload,
            })
            .select("*")
            .single();

          if (blockInsErr || !insertedBlock) {
            setErrorMessage(
              `Error creando bloque "${draftBlock.nombre}": ${
                blockInsErr?.message ?? "Respuesta vacía"
              }`
            );
            return;
          }
          blockIdMap.set(draftBlock.tempId, insertedBlock.id);
          keptPersistedIds.add(insertedBlock.id);
          persistedBloques.push(insertedBlock);
        }
      }

      const fallbackPersistedBlockId = persistedBloques[0]?.id;
      if (!fallbackPersistedBlockId) {
        setErrorMessage("No se encontró ningún bloque válido al guardar.");
        return;
      }

      // Reemplazar preguntas primero para liberar FKs hacia bloques eliminados
      const { error: deletePregErr } = await supabase
        .from("preguntas")
        .delete()
        .eq("simulacro_id", simulacroId);

      if (deletePregErr) {
        setErrorMessage(
          `Error limpiando preguntas anteriores: ${deletePregErr.message}`
        );
        return;
      }

      const preguntasPayload = buildQuestionsPayload(
        simulacroId,
        blockIdMap,
        fallbackPersistedBlockId
      );

      const insertedPreguntas: Pregunta[] = [];
      for (let i = 0; i < preguntasPayload.length; i += 100) {
        const chunk = preguntasPayload.slice(i, i + 100);
        const { data: chunkRows, error: pregInsErr } = await supabase
          .from("preguntas")
          .insert(chunk)
          .select("*");
        if (pregInsErr) {
          setErrorMessage(`Error guardando preguntas: ${pregInsErr.message}`);
          return;
        }
        if (chunkRows) {
          insertedPreguntas.push(...chunkRows);
        }
      }

      // Eliminar bloques que el usuario removió
      const removedBlockIds = originalBlockIds.filter(
        (id) => !keptPersistedIds.has(id)
      );
      if (removedBlockIds.length > 0) {
        const { error: delBlockErr } = await supabase
          .from("bloques")
          .delete()
          .in("id", removedBlockIds);
        if (delBlockErr) {
          setErrorMessage(
            `Error eliminando bloques removidos: ${delBlockErr.message}`
          );
          return;
        }
      }

      // Sincronizar padrón
      const { error: delPadronErr } = await supabase
        .from("padron_habilitados")
        .delete()
        .eq("simulacro_id", simulacroId);
      if (delPadronErr) {
        setErrorMessage(`Error actualizando padrón: ${delPadronErr.message}`);
        return;
      }

      if (padronEntries.length > 0) {
        const padronPayload = padronEntries.map((entry) => ({
          simulacro_id: simulacroId,
          dni_codigo: entry.dni_codigo.trim(),
          nombre_completo: entry.nombre_completo.trim() || null,
          aula_turno: entry.aula_turno.trim() || null,
        }));

        for (let i = 0; i < padronPayload.length; i += 200) {
          const chunk = padronPayload.slice(i, i + 200);
          const { error: padronInsErr } = await supabase
            .from("padron_habilitados")
            .insert(chunk);
          if (padronInsErr) {
            setErrorMessage(
              `Error guardando padrón: ${padronInsErr.message}`
            );
            return;
          }
        }
      }

      setOriginalBlockIds(persistedBloques.map((b) => b.id));
      setBloques((prev) =>
        prev.map((b, idx) => ({
          ...b,
          tempId: persistedBloques[idx]?.id ?? b.tempId,
          persistedId: persistedBloques[idx]?.id ?? b.persistedId,
        }))
      );

      if (shouldRecalculate) {
        const { data: activeEntregas, error: entregasErr } = await supabase
          .from("entregas_alumnos")
          .select("*")
          .eq("simulacro_id", simulacroId);

        if (entregasErr) {
          setErrorMessage(
            `Cambios guardados, pero falló leer entregas para recalcular: ${entregasErr.message}`
          );
          return;
        }

        const list = activeEntregas ?? [];
        for (const entrega of list) {
          const recalculated = calculateExamScore({
            bloques: persistedBloques,
            preguntas: insertedPreguntas,
            respuestas: entrega.respuestas ?? {},
          });

          const { error: updEntregaErr } = await supabase
            .from("entregas_alumnos")
            .update({
              detalle_bloques: recalculated.detalle_bloques,
              puntaje_total: recalculated.puntaje_total,
              total_buenas: recalculated.total_buenas,
              total_malas: recalculated.total_malas,
              total_blancos: recalculated.total_blancos,
            })
            .eq("id", entrega.id);

          if (updEntregaErr) {
            setErrorMessage(
              `Error recalculando entrega de ${entrega.nombre_completo}: ${updEntregaErr.message}`
            );
            return;
          }
        }

        setExistingEntregasCount(list.length);
        setSuccessMessage(
          list.length > 0
            ? `Cambios guardados y puntajes recalculados para ${list.length} entrega(s).`
            : "Cambios guardados. No hay entregas registradas todavía para recalcular."
        );
        return;
      }

      setSuccessMessage("¡Cambios del simulacro guardados correctamente!");
      router.refresh();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Error inesperado al guardar."
      );
    } finally {
      setIsSaving(false);
      setIsRecalculating(false);
    }
  }

  async function handleCreateSimulacro() {
    setErrorMessage(null);
    setSuccessMessage(null);

    const validated = validateForm();
    if (!validated) return;

    setIsSaving(true);
    let createdSimulacroId: string | null = null;

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const simInsertBase = {
        titulo: validated.trimmedTitle,
        slug: validated.normalizedSlug,
        area: area.trim() || "GENERAL",
        fecha_inicio: validated.parsedStartDate.toISOString(),
        duracion_minutos: validated.parsedDuration,
        restringir_padron: restringirPadron,
        mostrar_resultados_alumno: mostrarResultadosAlumno,
        carpeta_id: carpetaId || null,
        salon: salon.trim() || null,
        tutor_id: user?.id ?? null,
      };

      let { data: createdSimulacro, error: simulacroError } = await supabase
        .from("simulacros")
        .insert({
          ...simInsertBase,
          modalidad,
        })
        .select("*")
        .single();

      if (
        simulacroError &&
        (simulacroError.code === "PGRST204" ||
          simulacroError.code === "42703" ||
          simulacroError.message.includes("modalidad"))
      ) {
        const fallbackInsert = await supabase
          .from("simulacros")
          .insert(simInsertBase)
          .select("*")
          .single();
        createdSimulacro = fallbackInsert.data;
        simulacroError = fallbackInsert.error;
      }

      if (simulacroError || !createdSimulacro) {
        if (simulacroError?.code === "23505") {
          setErrorMessage(
            `El slug "${validated.normalizedSlug}" ya existe. Cambia el identificador URL e intenta de nuevo.`
          );
        } else {
          setErrorMessage(
            `Error creando simulacro: ${
              simulacroError?.message ?? "Respuesta vacía de Supabase"
            }`
          );
        }
        return;
      }

      createdSimulacroId = createdSimulacro.id;

      const bloquesPayload = bloques.map((bloque, index) => ({
        simulacro_id: createdSimulacro.id,
        nombre: bloque.nombre.trim(),
        orden: index + 1,
        puntos_favor: bloque.puntos_favor,
        puntos_contra: bloque.puntos_contra,
        puntos_blanco: bloque.puntos_blanco,
      }));

      const { data: insertedBloques, error: bloquesError } = await supabase
        .from("bloques")
        .insert(bloquesPayload)
        .select("*")
        .order("orden", { ascending: true });

      if (bloquesError || !insertedBloques || insertedBloques.length === 0) {
        await supabase
          .from("simulacros")
          .delete()
          .eq("id", createdSimulacro.id);
        setErrorMessage(
          `Error guardando bloques: ${
            bloquesError?.message ?? "No se devolvieron bloques insertados"
          }`
        );
        return;
      }

      const blockIdMap = new Map<string, string>();
      bloques.forEach((draftBlock, index) => {
        const persisted = insertedBloques[index];
        if (persisted) {
          blockIdMap.set(draftBlock.tempId, persisted.id);
        }
      });
      const fallbackPersistedBlockId = insertedBloques[0].id;

      const preguntasPayload = buildQuestionsPayload(
        createdSimulacro.id,
        blockIdMap,
        fallbackPersistedBlockId
      );

      for (let i = 0; i < preguntasPayload.length; i += 100) {
        const chunk = preguntasPayload.slice(i, i + 100);
        const { error: preguntasError } = await supabase
          .from("preguntas")
          .insert(chunk);
        if (preguntasError) {
          await supabase
            .from("simulacros")
            .delete()
            .eq("id", createdSimulacro.id);
          setErrorMessage(
            `Error guardando preguntas: ${preguntasError.message}`
          );
          return;
        }
      }

      if (padronEntries.length > 0) {
        const padronPayload = padronEntries.map((entry) => ({
          simulacro_id: createdSimulacro.id,
          dni_codigo: entry.dni_codigo.trim(),
          nombre_completo: entry.nombre_completo.trim() || null,
          aula_turno: entry.aula_turno.trim() || null,
        }));

        for (let i = 0; i < padronPayload.length; i += 200) {
          const chunk = padronPayload.slice(i, i + 200);
          const { error: padronError } = await supabase
            .from("padron_habilitados")
            .insert(chunk);
          if (padronError) {
            await supabase
              .from("simulacros")
              .delete()
              .eq("id", createdSimulacro.id);
            setErrorMessage(`Error guardando padrón: ${padronError.message}`);
            return;
          }
        }
      }

      setSuccessMessage("¡Simulacro publicado correctamente! Redirigiendo...");
      router.push("/admin");
      router.refresh();
    } catch (err) {
      if (createdSimulacroId) {
        try {
          const supabase = createClient();
          await supabase
            .from("simulacros")
            .delete()
            .eq("id", createdSimulacroId);
        } catch {
          // Best-effort cleanup if connection drops mid-save.
        }
      }
      setErrorMessage(
        err instanceof Error ? err.message : "Error inesperado al guardar."
      );
    } finally {
      setIsSaving(false);
    }
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isEditMode) {
      void saveEditedSimulacro(false);
    } else {
      void handleCreateSimulacro();
    }
  }

  if (isLoadingInitial) {
    return (
      <BeeLoader
        fullScreen
        subtitle="Cargando datos del simulacro..."
      />
    );
  }

  return (
    <div className="min-h-[100dvh] bg-app-bg text-app-text">
      <header className="static mb-5 border-b border-slate-200 bg-app-surface dark:border-slate-800">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 transition-opacity hover:opacity-85 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Panel</span>
            </Link>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-app-text">
                {isEditMode
                  ? "Editar Simulacro Existente"
                  : "Crear / Combinar Simulacro"}
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Configura horario, pesos por bloque, preguntas, claves y padrón
              </p>
            </div>
          </div>

          {isEditMode && simulacroId ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                {existingEntregasCount} intento(s) registrado(s)
              </span>
              <button
                type="button"
                disabled={isSaving || isRecalculating}
                onClick={() => void saveEditedSimulacro(true)}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-brand-border bg-brand-soft px-4 text-sm font-bold text-brand-soft-text hover:opacity-90 disabled:opacity-50"
              >
                <Calculator className="h-4 w-4" />
                <span>
                  {isRecalculating
                    ? "Recalculando..."
                    : "Recalcular puntajes"}
                </span>
              </button>
            </div>
          ) : null}
        </div>
      </header>

      <main className="gpu-smooth animate-page-enter mx-auto max-w-6xl px-4 pb-10 sm:px-6">
        <form onSubmit={handleFormSubmit} className="space-y-4" noValidate>
          {/* Datos Generales */}
          <section className="rounded-2xl border border-slate-200 bg-app-surface p-5 shadow-sm sm:p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold text-app-text">
              <CalendarClock className="h-5 w-5 text-brand" />
              <span>Datos Generales y Programación</span>
            </h2>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="sim-titulo"
                  className="mb-1 block text-sm font-semibold text-slate-800"
                >
                  Título del Simulacro *
                </label>
                <input
                  id="sim-titulo"
                  type="text"
                  required
                  value={titulo}
                  onChange={(event) => handleTitleChange(event.target.value)}
                  placeholder="Ej. Simulacro General Área A — Semana 6"
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="sim-slug"
                  className="mb-1 block text-sm font-semibold text-slate-800"
                >
                  Enlace público (slug) *
                </label>
                <div className="flex items-center overflow-hidden rounded-xl border border-slate-300 bg-slate-50 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20">
                  <span className="px-3 text-xs font-medium text-slate-500">
                    /simulacro/
                  </span>
                  <input
                    id="sim-slug"
                    type="text"
                    required
                    value={slug}
                    onChange={(event) => {
                      setIsSlugManual(true);
                      setSlug(event.target.value);
                    }}
                    placeholder="simulacro-semana-6"
                    className="min-h-[48px] w-full bg-white px-3 font-mono text-sm text-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="sim-area"
                  className="mb-1 block text-sm font-semibold text-slate-800"
                >
                  Área / Proceso
                </label>
                <input
                  id="sim-area"
                  type="text"
                  list="simulacro-areas"
                  value={area}
                  onChange={(event) => setArea(event.target.value)}
                  placeholder="GENERAL"
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
                />
                <datalist id="simulacro-areas">
                  <option value="GENERAL" />
                  <option value="UNAC — Multi-Bloque (Bloques I, II y III)" />
                  <option value="UNMSM — Ordinario" />
                  <option value="Área A — Ciencias de la Salud" />
                  <option value="Área B — Ciencias Básicas" />
                  <option value="Área C — Ingenierías" />
                  <option value="Área D — Ciencias Económicas y de la Gestión" />
                  <option value="Área E — Humanidades y Ciencias Jurídicas" />
                  <option value="CEPREUNMSM" />
                </datalist>
              </div>

              <div>
                <label
                  htmlFor="sim-inicio"
                  className="mb-1 block text-sm font-semibold text-slate-800"
                >
                  Fecha y hora de inicio *
                </label>
                <input
                  id="sim-inicio"
                  type="datetime-local"
                  required
                  value={fechaInicioLocal}
                  onChange={(event) => setFechaInicioLocal(event.target.value)}
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="sim-duracion"
                  className="mb-1 block text-sm font-semibold text-slate-800"
                >
                  Duración total (minutos) *
                </label>
                <input
                  id="sim-duracion"
                  type="number"
                  min={1}
                  required
                  value={duracionMinutos}
                  onChange={(event) => setDuracionMinutos(event.target.value)}
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="sim-carpeta"
                  className="mb-1 block text-sm font-semibold text-slate-800"
                >
                  Carpeta / Ciclo (Opcional)
                </label>
                <select
                  id="sim-carpeta"
                  value={carpetaId}
                  onChange={(event) => setCarpetaId(event.target.value)}
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
                >
                  <option value="">Sin carpeta</option>
                  {carpetas.map((carpeta) => (
                    <option key={carpeta.id} value={carpeta.id}>
                      {carpeta.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="sim-salon"
                  className="mb-1 block text-sm font-semibold text-slate-800"
                >
                  Salón / Aula (Opcional)
                </label>
                <input
                  id="sim-salon"
                  type="text"
                  value={salon}
                  onChange={(event) => setSalon(event.target.value)}
                  placeholder="Ej. Salón A, Turno Mañana"
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <span className="mb-2 block text-sm font-semibold text-slate-800">
                  Modalidad de Aplicación
                </span>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label
                    className={`flex min-h-[48px] cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                      modalidad === "presencial"
                        ? "border-brand bg-brand-soft/60 ring-1 ring-brand"
                        : "border-slate-200 bg-slate-50 hover:bg-slate-100"
                    }`}
                  >
                    <input
                      type="radio"
                      name="sim-modalidad"
                      value="presencial"
                      checked={modalidad === "presencial"}
                      onChange={() => setModalidad("presencial")}
                      className="mt-1 h-4 w-4 accent-brand"
                    />
                    <div>
                      <span className="block text-sm font-bold text-slate-900">
                        Presencial (Horario Estricto)
                      </span>
                      <span className="text-xs text-slate-600 break-words">
                        Todos comparten la misma ventana global (fecha de inicio
                        + duración).
                      </span>
                    </div>
                  </label>

                  <label
                    className={`flex min-h-[48px] cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                      modalidad === "virtual"
                        ? "border-brand bg-brand-soft/60 ring-1 ring-brand"
                        : "border-slate-200 bg-slate-50 hover:bg-slate-100"
                    }`}
                  >
                    <input
                      type="radio"
                      name="sim-modalidad"
                      value="virtual"
                      checked={modalidad === "virtual"}
                      onChange={() => setModalidad("virtual")}
                      className="mt-1 h-4 w-4 accent-brand"
                    />
                    <div>
                      <span className="block text-sm font-bold text-slate-900">
                        Virtual (Flexible al Ingresar)
                      </span>
                      <span className="text-xs text-slate-600 break-words">
                        Habilitado desde la hora de inicio; cada alumno recibe
                        sus minutos completos al entrar.
                      </span>
                    </div>
                  </label>
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 hover:bg-slate-100">
                <input
                  type="checkbox"
                  checked={restringirPadron}
                  onChange={(event) =>
                    setRestringirPadron(event.target.checked)
                  }
                  className="mt-1 h-4 w-4 accent-brand"
                />
                <div>
                  <span className="block text-sm font-semibold text-slate-900">
                    Restringir acceso por padrón de DNI/Código
                  </span>
                  <span className="text-xs text-slate-600 break-words">
                    Solo ingresan alumnos previamente cargados en el padrón.
                  </span>
                </div>
              </label>

              <label className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 hover:bg-slate-100">
                <input
                  type="checkbox"
                  checked={mostrarResultadosAlumno}
                  onChange={(event) =>
                    setMostrarResultadosAlumno(event.target.checked)
                  }
                  className="mt-1 h-4 w-4 accent-brand"
                />
                <div>
                  <span className="block text-sm font-semibold text-slate-900">
                    Mostrar puntaje al alumno al finalizar
                  </span>
                  <span className="text-xs text-slate-600 break-words">
                    Si está desactivado, oculta claves y notas para evitar
                    filtraciones.
                  </span>
                </div>
              </label>
            </div>
          </section>

          {/* Editor de Bloques y Puntajes */}
          <BlockScoreEditor
            bloques={bloques}
            onChange={setBloques}
            questionCountByBlock={questionCountByBlock}
            selectedTemplateId={selectedTemplateId}
            onApplyTemplate={handleApplyTemplate}
            onSyncActitudinalBlock={handleSyncActitudinalBlock}
          />

          {/* Importador PDF y Tabla de Verificación */}
          <PdfDropzoneParser
            bloques={bloques}
            questions={questions}
            onChangeQuestions={setQuestions}
          />

          {/* Cargador de Padrón */}
          <PadronUploader
            enabled={restringirPadron}
            entries={padronEntries}
            onChange={setPadronEntries}
          />

          {editorPreventiveWarnings.emptyBlocks.length > 0 ||
          editorPreventiveWarnings.missingNumbers.length > 0 ? (
            <div
              role="status"
              className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                <div className="min-w-0 space-y-1">
                  <p className="font-bold">
                    Revisión preventiva antes de guardar:
                  </p>
                  {editorPreventiveWarnings.emptyBlocks.length > 0 ? (
                    <p className="text-xs break-words">
                      <strong>Bloques con 0 preguntas:</strong>{" "}
                      {editorPreventiveWarnings.emptyBlocks.join(", ")}.
                    </p>
                  ) : null}
                  {editorPreventiveWarnings.missingNumbers.length > 0 ? (
                    <p className="text-xs break-words">
                      <strong>Saltos en la numeración (faltan):</strong>{" "}
                      {editorPreventiveWarnings.missingNumbers
                        .slice(0, 12)
                        .join(", ")}
                      {editorPreventiveWarnings.missingNumbers.length > 12
                        ? "..."
                        : ""}
                      .
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}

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

          <div className="flex flex-col-reverse gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-600 break-words">
              Resumen: <strong>{bloques.length}</strong> bloque(s) ·{" "}
              <strong>{questions.length}</strong> pregunta(s) ·{" "}
              <strong>{padronEntries.length}</strong> alumno(s) en padrón.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {isEditMode ? (
                <button
                  type="button"
                  disabled={isSaving || isRecalculating}
                  onClick={() => void saveEditedSimulacro(true)}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-brand-border bg-brand-soft px-5 py-3 text-sm font-bold text-brand-soft-text hover:opacity-90 disabled:opacity-60"
                >
                  <Calculator className="h-4 w-4" />
                  <span>
                    {isRecalculating
                      ? "Recalculando..."
                      : "Guardar y Recalcular puntajes"}
                  </span>
                </button>
              ) : null}
              <button
                type="submit"
                disabled={isSaving || isRecalculating}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-brand px-6 py-3 text-base font-bold text-white transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Save className="h-5 w-5" />
                <span>
                  {isSaving
                    ? "Guardando simulacro..."
                    : isEditMode
                      ? "Guardar Cambios"
                      : "Publicar Simulacro"}
                </span>
              </button>
            </div>
          </div>
        </form>
      </main>
    </div>
  );
}
