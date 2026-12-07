"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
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
import type { ParsedQuestionDraft } from "@/lib/pdfParser";
import {
  DEFAULT_ACTITUDINAL_PUNTAJES,
  getUnacCourseWeights,
} from "@/lib/scoreCalculator";
import { createClient } from "@/lib/supabase/client";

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

function createInitialBlocks(): BloqueDraft[] {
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

export default function AdminCrearSimulacroPage() {
  const router = useRouter();

  const [titulo, setTitulo] = useState("");
  const [slug, setSlug] = useState("");
  const [isSlugManual, setIsSlugManual] = useState(false);
  const [area, setArea] = useState("GENERAL");
  const [fechaInicioLocal, setFechaInicioLocal] = useState("");
  const [duracionMinutos, setDuracionMinutos] = useState("180");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setFechaInicioLocal((prev) => prev || getDefaultDateTimeLocal());
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  const [restringirPadron, setRestringirPadron] = useState(false);
  const [mostrarResultadosAlumno, setMostrarResultadosAlumno] = useState(false);

  const [selectedTemplateId, setSelectedTemplateId] =
    useState<SimulacroTemplateId>("personalizado");
  const [bloques, setBloques] = useState<BloqueDraft[]>(createInitialBlocks);
  const [questions, setQuestions] = useState<ParsedQuestionDraft[]>([]);
  const [padronEntries, setPadronEntries] = useState<PadronDraft[]>([]);

  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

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
          // Limpiar metadatos heredados de una plantilla previa antes de reasignar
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

  async function handleSaveSimulacro(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const trimmedTitle = titulo.trim();
    const normalizedSlug = slugify(slug);
    const parsedStartDate = new Date(fechaInicioLocal);
    const parsedDuration = Number.parseInt(duracionMinutos, 10);

    if (!trimmedTitle) {
      setErrorMessage("Ingresa el título del simulacro.");
      return;
    }
    if (!normalizedSlug) {
      setErrorMessage("Ingresa un identificador URL (slug) válido.");
      return;
    }
    if (Number.isNaN(parsedStartDate.getTime())) {
      setErrorMessage("Selecciona una fecha y hora de inicio válidas.");
      return;
    }
    if (!Number.isFinite(parsedDuration) || parsedDuration < 1) {
      setErrorMessage("La duración debe ser de al menos 1 minuto.");
      return;
    }
    if (bloques.length === 0) {
      setErrorMessage("Debe existir al menos un bloque de evaluación.");
      return;
    }
    if (bloques.some((bloque) => !bloque.nombre.trim())) {
      setErrorMessage("Todos los bloques deben tener un nombre.");
      return;
    }
    if (questions.length === 0) {
      setErrorMessage(
        "Agrega al menos una pregunta (importando PDF o manualmente) antes de guardar."
      );
      return;
    }

    const seenNumbers = new Set<number>();
    for (const question of questions) {
      if (!Number.isFinite(question.numero_pregunta) || question.numero_pregunta < 1) {
        setErrorMessage("Todas las preguntas deben tener un número válido mayor a 0.");
        return;
      }
      if (seenNumbers.has(question.numero_pregunta)) {
        setErrorMessage(
          `El número de pregunta ${question.numero_pregunta} está repetido. Usa 'Renumerar 1..N' o corrige la numeración antes de guardar.`
        );
        return;
      }
      seenNumbers.add(question.numero_pregunta);
      if (!question.enunciado.trim() && !question.imagen_url) {
        setErrorMessage(
          `La pregunta N° ${question.numero_pregunta} no tiene enunciado ni imagen adjunta.`
        );
        return;
      }
    }

    if (restringirPadron && padronEntries.length === 0) {
      setErrorMessage(
        "Activaste 'Restringir acceso por padrón', pero la lista de habilitados está vacía."
      );
      return;
    }

    setIsSaving(true);
    let createdSimulacroId: string | null = null;

    try {
      const supabase = createClient();

      const { data: createdSimulacro, error: simulacroError } = await supabase
        .from("simulacros")
        .insert({
          titulo: trimmedTitle,
          slug: normalizedSlug,
          area: area.trim() || "GENERAL",
          fecha_inicio: parsedStartDate.toISOString(),
          duracion_minutos: parsedDuration,
          restringir_padron: restringirPadron,
          mostrar_resultados_alumno: mostrarResultadosAlumno,
        })
        .select("*")
        .single();

      if (simulacroError || !createdSimulacro) {
        if (simulacroError?.code === "23505") {
          setErrorMessage(
            `El slug "${normalizedSlug}" ya existe. Cambia el identificador URL e intenta de nuevo.`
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
        await supabase.from("simulacros").delete().eq("id", createdSimulacro.id);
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

      const isMultiBloqueMode =
        selectedTemplateId === "unac-multibloque" ||
        bloques.some((b) => Boolean(b.pesos_unac));
      const draftBlockById = new Map(bloques.map((b) => [b.tempId, b]));
      const fallbackDraftBlock = bloques[0];

      const preguntasPayload = questions.map((question) => {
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
          simulacro_id: createdSimulacro.id,
          bloque_id:
            blockIdMap.get(question.bloque_temp_id) ?? fallbackPersistedBlockId,
          numero_pregunta: question.numero_pregunta,
          origen_proceso: question.origen_proceso.trim() || "GENERAL",
          enunciado:
            question.enunciado.trim() ||
            `Pregunta ${question.numero_pregunta} (ver gráfico adjunto)`,
          imagen_url: question.imagen_url,
          alternativas: cleanAlternativas,
          clave_correcta: question.clave_correcta,
        };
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
      const msg =
        err instanceof Error ? err.message : "Error inesperado al guardar.";
      setErrorMessage(msg);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="min-h-[100dvh] bg-app-bg text-app-text">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-app-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 hover:bg-slate-100"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Volver</span>
            </Link>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-app-text">
                Crear / Combinar Simulacro
              </h1>
              <p className="text-xs text-slate-600">
                Configura horario, pesos por bloque, preguntas PDF y padrón
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <form onSubmit={handleSaveSimulacro} className="space-y-6" noValidate>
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
                    className="min-h-[48px] w-full bg-white px-3 text-sm font-mono text-slate-900 focus:outline-none"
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
                  list="aula20-areas"
                  value={area}
                  onChange={(event) => setArea(event.target.value)}
                  placeholder="GENERAL"
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
                />
                <datalist id="aula20-areas">
                  <option value="GENERAL" />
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
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-brand px-6 py-3 text-base font-bold text-white transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Save className="h-5 w-5" />
              <span>
                {isSaving ? "Guardando simulacro..." : "Publicar Simulacro"}
              </span>
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
