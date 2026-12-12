"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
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
import { EditorPreventiveWarnings } from "@/components/admin/editor/EditorPreventiveWarnings";
import {
  createSimulacro as createSimulacroPersist,
  saveEditedSimulacro as saveEditedSimulacroPersist,
  type SimulacroSaveContext,
} from "@/components/admin/editor/editorPersistence";
import { EditorStatusMessages } from "@/components/admin/editor/EditorStatusMessages";
import { loadSimulacroForEdit } from "@/components/admin/editor/loadSimulacroForEdit";
import { SimulacroEditorFooter } from "@/components/admin/editor/SimulacroEditorFooter";
import { SimulacroEditorHeader } from "@/components/admin/editor/SimulacroEditorHeader";
import { SimulacroGeneralDataSection } from "@/components/admin/editor/SimulacroGeneralDataSection";
import type { EditableBloqueDraft } from "@/components/admin/editor/types";
import {
  createInitialBlocks,
  getDefaultDateTimeLocal,
  slugify,
} from "@/components/admin/editor/utils";
import { BeeLoader } from "@/components/ui/BeeLoader";
import { SaveSuccessModal } from "@/components/ui/SaveSuccessModal";
import type { ParsedQuestionDraft } from "@/lib/pdfParser";
import { DEFAULT_ACTITUDINAL_PUNTAJES } from "@/lib/scoreCalculator";
import { createClient } from "@/lib/supabase/client";
import type {
  CarpetaSimulacro,
  ModalidadSimulacro,
} from "@/types/database";

interface SimulacroEditorFormProps {
  mode: "create" | "edit";
  simulacroId?: string;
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
  const [saveModalMessage, setSaveModalMessage] = useState<string | null>(null);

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
      const loaded = await loadSimulacroForEdit(simulacroId);
      setTitulo(loaded.titulo);
      setSlug(loaded.slug);
      setIsSlugManual(true);
      setArea(loaded.area);
      setFechaInicioLocal(loaded.fechaInicioLocal);
      setDuracionMinutos(loaded.duracionMinutos);
      setModalidad(loaded.modalidad);
      setRestringirPadron(loaded.restringirPadron);
      setMostrarResultadosAlumno(loaded.mostrarResultadosAlumno);
      setCarpetaId(loaded.carpetaId);
      setSalon(loaded.salon);
      setSelectedTemplateId(loaded.selectedTemplateId);
      setBloques(loaded.bloques);
      setOriginalBlockIds(loaded.originalBlockIds);
      setQuestions(loaded.questions);
      setPadronEntries(loaded.padronEntries);
      setExistingEntregasCount(loaded.existingEntregasCount);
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

  function buildSaveContext(): SimulacroSaveContext {
    return {
      simulacroId,
      titulo,
      slug,
      area,
      fechaInicioLocal,
      duracionMinutos,
      modalidad,
      restringirPadron,
      mostrarResultadosAlumno,
      carpetaId,
      salon,
      selectedTemplateId,
      bloques,
      questions,
      padronEntries,
      originalBlockIds,
      router,
      setErrorMessage,
      setSuccessMessage,
      notifySaveSuccess: setSaveModalMessage,
      setIsSaving,
      setIsRecalculating,
      setOriginalBlockIds,
      setBloques,
      setExistingEntregasCount,
    };
  }

  function saveEditedSimulacro(shouldRecalculate: boolean) {
    return saveEditedSimulacroPersist(buildSaveContext(), shouldRecalculate);
  }

  function handleCreateSimulacro() {
    return createSimulacroPersist(buildSaveContext());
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
      <SimulacroEditorHeader
        isEditMode={isEditMode}
        showRecalculate={isEditMode && Boolean(simulacroId)}
        existingEntregasCount={existingEntregasCount}
        isSaving={isSaving}
        isRecalculating={isRecalculating}
        onRecalculate={() => void saveEditedSimulacro(true)}
      />

      <main className="gpu-smooth animate-page-enter mx-auto max-w-6xl px-4 pb-10 sm:px-6">
        <form onSubmit={handleFormSubmit} className="space-y-4" noValidate>
          {/* Datos Generales */}
          <SimulacroGeneralDataSection
            titulo={titulo}
            onTituloChange={handleTitleChange}
            slug={slug}
            onSlugChange={(value) => {
              setIsSlugManual(true);
              setSlug(value);
            }}
            area={area}
            onAreaChange={setArea}
            fechaInicioLocal={fechaInicioLocal}
            onFechaInicioChange={setFechaInicioLocal}
            duracionMinutos={duracionMinutos}
            onDuracionChange={setDuracionMinutos}
            carpetaId={carpetaId}
            onCarpetaChange={setCarpetaId}
            carpetas={carpetas}
            salon={salon}
            onSalonChange={setSalon}
            modalidad={modalidad}
            onModalidadChange={setModalidad}
            restringirPadron={restringirPadron}
            onRestringirPadronChange={setRestringirPadron}
            mostrarResultadosAlumno={mostrarResultadosAlumno}
            onMostrarResultadosAlumnoChange={setMostrarResultadosAlumno}
          />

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

          <EditorPreventiveWarnings
            emptyBlocks={editorPreventiveWarnings.emptyBlocks}
            missingNumbers={editorPreventiveWarnings.missingNumbers}
          />

          <EditorStatusMessages
            errorMessage={errorMessage}
            successMessage={successMessage}
          />

          <SimulacroEditorFooter
            isEditMode={isEditMode}
            isSaving={isSaving}
            isRecalculating={isRecalculating}
            bloquesCount={bloques.length}
            questionsCount={questions.length}
            padronCount={padronEntries.length}
            onSaveAndRecalculate={() => void saveEditedSimulacro(true)}
          />
        </form>
      </main>

      <SaveSuccessModal
        open={saveModalMessage !== null}
        message={saveModalMessage ?? "¡Cambios guardados con éxito!"}
        onFinished={() => setSaveModalMessage(null)}
      />
    </div>
  );
}
