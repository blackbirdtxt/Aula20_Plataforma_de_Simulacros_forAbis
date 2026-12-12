import type { Dispatch, SetStateAction } from "react";
import type { SimulacroTemplateId } from "@/components/admin/BlockScoreEditor";
import type { PadronDraft } from "@/components/admin/PadronUploader";
import { buildQuestionsPayload } from "@/components/admin/editor/buildQuestionsPayload";
import type { EditableBloqueDraft } from "@/components/admin/editor/types";
import { validateSimulacroForm } from "@/components/admin/editor/editorValidation";
import type { ParsedQuestionDraft } from "@/lib/pdfParser";
import { calculateExamScore } from "@/lib/scoreCalculator";
import { createClient } from "@/lib/supabase/client";
import type {
  Bloque,
  ModalidadSimulacro,
  Pregunta,
} from "@/types/database";

export type SimulacroSaveContext = {
  simulacroId: string | undefined;
  titulo: string;
  slug: string;
  area: string;
  fechaInicioLocal: string;
  duracionMinutos: string;
  modalidad: ModalidadSimulacro;
  restringirPadron: boolean;
  mostrarResultadosAlumno: boolean;
  carpetaId: string;
  salon: string;
  selectedTemplateId: SimulacroTemplateId;
  bloques: EditableBloqueDraft[];
  questions: ParsedQuestionDraft[];
  padronEntries: PadronDraft[];
  originalBlockIds: string[];
  router: { push: (href: string) => void; refresh: () => void };
  setErrorMessage: (value: string | null) => void;
  setSuccessMessage: (value: string | null) => void;
  /** Pop-up animado de guardado/confirmación (SaveSuccessModal). */
  notifySaveSuccess?: (message: string) => void;
  setIsSaving: Dispatch<SetStateAction<boolean>>;
  setIsRecalculating: Dispatch<SetStateAction<boolean>>;
  setOriginalBlockIds: (value: string[]) => void;
  setBloques: Dispatch<SetStateAction<EditableBloqueDraft[]>>;
  setExistingEntregasCount: (value: number) => void;
};

export async function saveEditedSimulacro(
  ctx: SimulacroSaveContext,
  shouldRecalculate: boolean
) {
  const { simulacroId } = ctx;
  if (!simulacroId) return;
  ctx.setErrorMessage(null);
  ctx.setSuccessMessage(null);

  const validated = validateSimulacroForm({
    titulo: ctx.titulo,
    slug: ctx.slug,
    fechaInicioLocal: ctx.fechaInicioLocal,
    duracionMinutos: ctx.duracionMinutos,
    bloques: ctx.bloques,
    questions: ctx.questions,
    restringirPadron: ctx.restringirPadron,
    padronEntries: ctx.padronEntries,
  });
  if (!validated.ok) {
    ctx.setErrorMessage(validated.error);
    return;
  }

  if (shouldRecalculate) {
    ctx.setIsRecalculating(true);
  } else {
    ctx.setIsSaving(true);
  }

  try {
    const supabase = createClient();

    const simUpdateBase = {
      titulo: validated.trimmedTitle,
      slug: validated.normalizedSlug,
      area: ctx.area.trim() || "GENERAL",
      fecha_inicio: validated.parsedStartDate.toISOString(),
      duracion_minutos: validated.parsedDuration,
      restringir_padron: ctx.restringirPadron,
      mostrar_resultados_alumno: ctx.mostrarResultadosAlumno,
      carpeta_id: ctx.carpetaId || null,
      salon: ctx.salon.trim() || null,
    };

    let { error: simUpdateError } = await supabase
      .from("simulacros")
      .update({
        ...simUpdateBase,
        modalidad: ctx.modalidad,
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
        ctx.setErrorMessage(
          `El slug "${validated.normalizedSlug}" ya existe. Cambia el identificador URL e intenta de nuevo.`
        );
      } else {
        ctx.setErrorMessage(
          `Error actualizando simulacro: ${simUpdateError.message}`
        );
      }
      return;
    }

    const blockIdMap = new Map<string, string>();
    const keptPersistedIds = new Set<string>();
    const persistedBloques: Bloque[] = [];

    for (let index = 0; index < ctx.bloques.length; index += 1) {
      const draftBlock = ctx.bloques[index];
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
          ctx.setErrorMessage(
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
          ctx.setErrorMessage(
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
      ctx.setErrorMessage("No se encontró ningún bloque válido al guardar.");
      return;
    }

    // Reemplazar preguntas primero para liberar FKs hacia bloques eliminados
    const { error: deletePregErr } = await supabase
      .from("preguntas")
      .delete()
      .eq("simulacro_id", simulacroId);

    if (deletePregErr) {
      ctx.setErrorMessage(
        `Error limpiando preguntas anteriores: ${deletePregErr.message}`
      );
      return;
    }

    const preguntasPayload = buildQuestionsPayload({
      targetSimulacroId: simulacroId,
      blockIdMap,
      fallbackPersistedBlockId,
      selectedTemplateId: ctx.selectedTemplateId,
      bloques: ctx.bloques,
      questions: ctx.questions,
    });

    const insertedPreguntas: Pregunta[] = [];
    for (let i = 0; i < preguntasPayload.length; i += 100) {
      const chunk = preguntasPayload.slice(i, i + 100);
      const { data: chunkRows, error: pregInsErr } = await supabase
        .from("preguntas")
        .insert(chunk)
        .select("*");
      if (pregInsErr) {
        ctx.setErrorMessage(`Error guardando preguntas: ${pregInsErr.message}`);
        return;
      }
      if (chunkRows) {
        insertedPreguntas.push(...chunkRows);
      }
    }

    // Eliminar bloques que el usuario removió
    const removedBlockIds = ctx.originalBlockIds.filter(
      (id) => !keptPersistedIds.has(id)
    );
    if (removedBlockIds.length > 0) {
      const { error: delBlockErr } = await supabase
        .from("bloques")
        .delete()
        .in("id", removedBlockIds);
      if (delBlockErr) {
        ctx.setErrorMessage(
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
      ctx.setErrorMessage(`Error actualizando padrón: ${delPadronErr.message}`);
      return;
    }

    if (ctx.padronEntries.length > 0) {
      const padronPayload = ctx.padronEntries.map((entry) => ({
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
          ctx.setErrorMessage(`Error guardando padrón: ${padronInsErr.message}`);
          return;
        }
      }
    }

    ctx.setOriginalBlockIds(persistedBloques.map((b) => b.id));
    ctx.setBloques((prev) =>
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
        ctx.setErrorMessage(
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
          ctx.setErrorMessage(
            `Error recalculando entrega de ${entrega.nombre_completo}: ${updEntregaErr.message}`
          );
          return;
        }
      }

      ctx.setExistingEntregasCount(list.length);
      const recalculatedMessage =
        list.length > 0
          ? `¡Cambios guardados y puntajes recalculados para ${list.length} entrega(s)!`
          : "¡Cambios guardados con éxito!";
      ctx.setSuccessMessage(
        list.length > 0
          ? `Cambios guardados y puntajes recalculados para ${list.length} entrega(s).`
          : "Cambios guardados. No hay entregas registradas todavía para recalcular."
      );
      ctx.notifySaveSuccess?.(recalculatedMessage);
      return;
    }

    ctx.setSuccessMessage("¡Cambios del simulacro guardados correctamente!");
    ctx.notifySaveSuccess?.("¡Cambios guardados con éxito!");
    ctx.router.refresh();
  } catch (err) {
    ctx.setErrorMessage(
      err instanceof Error ? err.message : "Error inesperado al guardar."
    );
  } finally {
    ctx.setIsSaving(false);
    ctx.setIsRecalculating(false);
  }
}

export async function createSimulacro(ctx: SimulacroSaveContext) {
  ctx.setErrorMessage(null);
  ctx.setSuccessMessage(null);

  const validated = validateSimulacroForm({
    titulo: ctx.titulo,
    slug: ctx.slug,
    fechaInicioLocal: ctx.fechaInicioLocal,
    duracionMinutos: ctx.duracionMinutos,
    bloques: ctx.bloques,
    questions: ctx.questions,
    restringirPadron: ctx.restringirPadron,
    padronEntries: ctx.padronEntries,
  });
  if (!validated.ok) {
    ctx.setErrorMessage(validated.error);
    return;
  }

  ctx.setIsSaving(true);
  let createdSimulacroId: string | null = null;

  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const simInsertBase = {
      titulo: validated.trimmedTitle,
      slug: validated.normalizedSlug,
      area: ctx.area.trim() || "GENERAL",
      fecha_inicio: validated.parsedStartDate.toISOString(),
      duracion_minutos: validated.parsedDuration,
      restringir_padron: ctx.restringirPadron,
      mostrar_resultados_alumno: ctx.mostrarResultadosAlumno,
      carpeta_id: ctx.carpetaId || null,
      salon: ctx.salon.trim() || null,
      tutor_id: user?.id ?? null,
    };

    let { data: createdSimulacro, error: simulacroError } = await supabase
      .from("simulacros")
      .insert({
        ...simInsertBase,
        modalidad: ctx.modalidad,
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
        ctx.setErrorMessage(
          `El slug "${validated.normalizedSlug}" ya existe. Cambia el identificador URL e intenta de nuevo.`
        );
      } else {
        ctx.setErrorMessage(
          `Error creando simulacro: ${
            simulacroError?.message ?? "Respuesta vacía de Supabase"
          }`
        );
      }
      return;
    }

    createdSimulacroId = createdSimulacro.id;

    const bloquesPayload = ctx.bloques.map((bloque, index) => ({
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
      ctx.setErrorMessage(
        `Error guardando bloques: ${
          bloquesError?.message ?? "No se devolvieron bloques insertados"
        }`
      );
      return;
    }

    const blockIdMap = new Map<string, string>();
    ctx.bloques.forEach((draftBlock, index) => {
      const persisted = insertedBloques[index];
      if (persisted) {
        blockIdMap.set(draftBlock.tempId, persisted.id);
      }
    });
    const fallbackPersistedBlockId = insertedBloques[0].id;

    const preguntasPayload = buildQuestionsPayload({
      targetSimulacroId: createdSimulacro.id,
      blockIdMap,
      fallbackPersistedBlockId,
      selectedTemplateId: ctx.selectedTemplateId,
      bloques: ctx.bloques,
      questions: ctx.questions,
    });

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
        ctx.setErrorMessage(`Error guardando preguntas: ${preguntasError.message}`);
        return;
      }
    }

    if (ctx.padronEntries.length > 0) {
      const padronPayload = ctx.padronEntries.map((entry) => ({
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
          ctx.setErrorMessage(`Error guardando padrón: ${padronError.message}`);
          return;
        }
      }
    }

    ctx.setSuccessMessage("¡Simulacro publicado correctamente! Redirigiendo...");
    ctx.notifySaveSuccess?.("¡Simulacro publicado con éxito!");
    // Deja ver el pop-up de confirmación antes de navegar al panel.
    if (ctx.notifySaveSuccess) {
      await new Promise((resolve) => setTimeout(resolve, 1700));
    }
    ctx.router.push("/admin");
    ctx.router.refresh();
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
    ctx.setErrorMessage(
      err instanceof Error ? err.message : "Error inesperado al guardar."
    );
  } finally {
    ctx.setIsSaving(false);
  }
}
