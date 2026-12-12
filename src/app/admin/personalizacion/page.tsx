"use client";

import { ChangeEvent, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Crown,
  Database,
  ImageUp,
  Lock,
  Palette,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { usePlatformConfig } from "@/components/shared/PlatformConfigProvider";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { SaveSuccessModal } from "@/components/ui/SaveSuccessModal";
import {
  TutorAvatar,
  type TutorAvatarEstado,
} from "@/components/shared/TutorAvatar";
import {
  AVATAR_BUCKET_NAME,
  buildAvatarFilePath,
  CONFIG_ROW_ID,
  DEFAULT_BRAND_IDENTITY,
  DEFAULT_THEME_COLORS,
  formatFileSizeKb,
  normalizeHexColor,
  THEME_PRESETS,
  validateAvatarFile,
  type BrandIdentityConfig,
  type PlatformConfig,
  type ThemeColors,
} from "@/lib/platformConfig";
import { createClient } from "@/lib/supabase/client";

type AvatarStateCardMeta = {
  estado: TutorAvatarEstado;
  titulo: string;
  uso: string;
  column: "avatar_advertencia_url" | "avatar_duda_url" | "avatar_exito_url";
};

const AVATAR_CARDS: AvatarStateCardMeta[] = [
  {
    estado: "advertencia",
    titulo: "1. Estado Advertencia",
    uso: "Se muestra en la Sala de Espera y al recordar las reglas anti-trampa.",
    column: "avatar_advertencia_url",
  },
  {
    estado: "duda",
    titulo: "2. Estado Duda / Confirmación",
    uso: "Se muestra al avisar sobre preguntas en blanco antes de entregar.",
    column: "avatar_duda_url",
  },
  {
    estado: "exito",
    titulo: "3. Estado Éxito / Bienvenida",
    uso: "Se muestra en el inicio, login y pantalla final de examen enviado.",
    column: "avatar_exito_url",
  },
];

type ColorFieldMeta = {
  key: keyof ThemeColors;
  label: string;
  hint: string;
};

const COLOR_FIELDS: ColorFieldMeta[] = [
  {
    key: "color_primario",
    label: "Color principal",
    hint: "Botones principales, íconos y selecciones activas.",
  },
  {
    key: "color_primario_hover",
    label: "Color principal (Hover)",
    hint: "Tono más oscuro al pasar el cursor o presionar.",
  },
  {
    key: "color_acento_suave",
    label: "Fondo de etiquetas",
    hint: "Fondos suaves de insignias, chips y avisos destacados.",
  },
  {
    key: "color_acento_texto",
    label: "Texto en etiquetas",
    hint: "Texto sobre el fondo de etiquetas (mantener buen contraste).",
  },
  {
    key: "color_fondo",
    label: "Fondo general",
    hint: "Color base de las páginas de la plataforma.",
  },
  {
    key: "color_superficie",
    label: "Fondo de tarjetas",
    hint: "Superficie de formularios, modales y preguntas.",
  },
  {
    key: "color_texto",
    label: "Texto principal",
    hint: "Color de títulos y enunciados (recomendado oscuro sobre claro).",
  },
];

export default function AdminPersonalizacionPage() {
  const { config, isTableAvailable, applyConfigLocally, refreshConfig } =
    usePlatformConfig();
  const isBasico = config.plan === "basico";

  const [draftConfig, setDraftConfig] = useState<PlatformConfig>(config);
  const [animatePreview, setAnimatePreview] = useState(true);
  const [isSavingColors, setIsSavingColors] = useState(false);
  const [uploadingEstado, setUploadingEstado] =
    useState<TutorAvatarEstado | null>(null);
  const [fileSizesByEstado, setFileSizesByEstado] = useState<
    Partial<Record<TutorAvatarEstado, string>>
  >({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [savedModalMessage, setSavedModalMessage] = useState<string | null>(
    null
  );

  useEffect(() => {
    const syncTimer = window.setTimeout(() => {
      setDraftConfig(config);
    }, 0);
    return () => window.clearTimeout(syncTimer);
  }, [config]);

  function handleColorFieldChange(key: keyof ThemeColors, value: string) {
    setDraftConfig((prev) => {
      const next: PlatformConfig = { ...prev, [key]: value };
      if (/^#[0-9a-fA-F]{6}$/.test(value.trim())) {
        applyConfigLocally(next, false);
      }
      return next;
    });
  }

  function handleColorFieldBlur(key: keyof ThemeColors) {
    setDraftConfig((prev) => {
      const normalized = normalizeHexColor(
        prev[key],
        DEFAULT_THEME_COLORS[key]
      );
      const next: PlatformConfig = { ...prev, [key]: normalized };
      applyConfigLocally(next, false);
      return next;
    });
  }

  function handleApplyPreset(colors: ThemeColors) {
    const next: PlatformConfig = { ...draftConfig, ...colors };
    setDraftConfig(next);
    applyConfigLocally(next, false);
    setStatusMessage(
      "Vista previa actualizada. Pulsa 'Guardar Gama de Colores' para publicarla."
    );
    setErrorMessage(null);
  }

  function handleBrandFieldChange(
    key: keyof BrandIdentityConfig,
    value: string
  ) {
    setDraftConfig((prev) => ({
      ...prev,
      [key]: value,
    }));
  }

  function handleRestoreDefaultColors() {
    handleApplyPreset(DEFAULT_THEME_COLORS);
  }

  async function persistPlatformConfig(nextFull: PlatformConfig) {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const rowId = user?.id ?? CONFIG_ROW_ID;

    const { error } = await supabase
      .from("configuracion_plataforma")
      .upsert(
        {
          id: rowId,
          tutor_id: user?.id ?? null,
          nombre_marca:
            nextFull.nombre_marca.trim() || DEFAULT_BRAND_IDENTITY.nombre_marca,
          subtitulo_marca:
            nextFull.subtitulo_marca.trim() ||
            DEFAULT_BRAND_IDENTITY.subtitulo_marca,
          mensaje_advertencia:
            nextFull.mensaje_advertencia.trim() ||
            DEFAULT_BRAND_IDENTITY.mensaje_advertencia,
          mensaje_exito:
            nextFull.mensaje_exito.trim() ||
            DEFAULT_BRAND_IDENTITY.mensaje_exito,
          color_primario: nextFull.color_primario,
          color_primario_hover: nextFull.color_primario_hover,
          color_acento_suave: nextFull.color_acento_suave,
          color_acento_texto: nextFull.color_acento_texto,
          color_fondo: nextFull.color_fondo,
          color_superficie: nextFull.color_superficie,
          color_texto: nextFull.color_texto,
          avatar_advertencia_url: nextFull.avatar_advertencia_url,
          avatar_duda_url: nextFull.avatar_duda_url,
          avatar_exito_url: nextFull.avatar_exito_url,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      );

    return { error, tutorId: user?.id ?? null };
  }

  async function handleSaveColors() {
    setIsSavingColors(true);
    setErrorMessage(null);
    setStatusMessage(null);

    const normalizedColors: ThemeColors = {
      color_primario: normalizeHexColor(
        draftConfig.color_primario,
        DEFAULT_THEME_COLORS.color_primario
      ),
      color_primario_hover: normalizeHexColor(
        draftConfig.color_primario_hover,
        DEFAULT_THEME_COLORS.color_primario_hover
      ),
      color_acento_suave: normalizeHexColor(
        draftConfig.color_acento_suave,
        DEFAULT_THEME_COLORS.color_acento_suave
      ),
      color_acento_texto: normalizeHexColor(
        draftConfig.color_acento_texto,
        DEFAULT_THEME_COLORS.color_acento_texto
      ),
      color_fondo: normalizeHexColor(
        draftConfig.color_fondo,
        DEFAULT_THEME_COLORS.color_fondo
      ),
      color_superficie: normalizeHexColor(
        draftConfig.color_superficie,
        DEFAULT_THEME_COLORS.color_superficie
      ),
      color_texto: normalizeHexColor(
        draftConfig.color_texto,
        DEFAULT_THEME_COLORS.color_texto
      ),
    };

    const nextFull: PlatformConfig = {
      ...draftConfig,
      ...normalizedColors,
      nombre_marca:
        draftConfig.nombre_marca.trim() || DEFAULT_BRAND_IDENTITY.nombre_marca,
      subtitulo_marca:
        draftConfig.subtitulo_marca.trim() ||
        DEFAULT_BRAND_IDENTITY.subtitulo_marca,
      mensaje_advertencia:
        draftConfig.mensaje_advertencia.trim() ||
        DEFAULT_BRAND_IDENTITY.mensaje_advertencia,
      mensaje_exito:
        draftConfig.mensaje_exito.trim() ||
        DEFAULT_BRAND_IDENTITY.mensaje_exito,
    };

    try {
      const { error, tutorId } = await persistPlatformConfig(nextFull);

      if (error) {
        setErrorMessage(
          `No se pudo guardar la personalización en Supabase: ${error.message}. Verifica haber ejecutado supabase/actualizacion_whitelabel_multitutor.sql.`
        );
        return;
      }

      setDraftConfig(nextFull);
      applyConfigLocally(nextFull, true);
      await refreshConfig(tutorId);
      setStatusMessage(
        "Marca blanca, mensajes y gama de colores guardados y aplicados en toda la plataforma."
      );
      setSavedModalMessage("¡Personalización guardada con éxito!");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Error guardando configuración."
      );
    } finally {
      setIsSavingColors(false);
    }
  }

  async function handleUploadAvatar(
    card: AvatarStateCardMeta,
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setErrorMessage(null);
    setStatusMessage(null);

    const validationError = validateAvatarFile(file);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setUploadingEstado(card.estado);
    try {
      const supabase = createClient();
      const filePath = buildAvatarFilePath(card.estado, file.name);

      const { error: uploadError } = await supabase.storage
        .from(AVATAR_BUCKET_NAME)
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: true,
          contentType: file.type || undefined,
        });

      if (uploadError) {
        setErrorMessage(
          `Error subiendo la imagen al bucket "${AVATAR_BUCKET_NAME}": ${uploadError.message}. Verifica haber ejecutado supabase/personalizacion.sql.`
        );
        return;
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from(AVATAR_BUCKET_NAME).getPublicUrl(filePath);

      const nextConfig: PlatformConfig = {
        ...draftConfig,
        [card.column]: publicUrl,
      };

      const { error: dbError, tutorId } = await persistPlatformConfig(nextConfig);

      if (dbError) {
        setErrorMessage(
          `Imagen subida, pero falló guardar el enlace en configuración: ${dbError.message}`
        );
        return;
      }

      setDraftConfig(nextConfig);
      applyConfigLocally(nextConfig, true);
      setFileSizesByEstado((prev) => ({
        ...prev,
        [card.estado]: formatFileSizeKb(file.size),
      }));
      await refreshConfig(tutorId);
      setStatusMessage(
        `Avatar "${card.titulo}" actualizado (${formatFileSizeKb(file.size)}).`
      );
      setSavedModalMessage("¡Avatar actualizado con éxito!");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Error subiendo avatar."
      );
    } finally {
      setUploadingEstado(null);
    }
  }

  async function handleResetAvatarToDefault(card: AvatarStateCardMeta) {
    setUploadingEstado(card.estado);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const nextConfig: PlatformConfig = {
        ...draftConfig,
        [card.column]: null,
      };

      const { error, tutorId } = await persistPlatformConfig(nextConfig);

      if (error) {
        setErrorMessage(
          `No se pudo restaurar el avatar por defecto: ${error.message}`
        );
        return;
      }

      setDraftConfig(nextConfig);
      applyConfigLocally(nextConfig, true);
      setFileSizesByEstado((prev) => {
        const copy = { ...prev };
        delete copy[card.estado];
        return copy;
      });
      await refreshConfig(tutorId);
      setStatusMessage(
        `Avatar "${card.titulo}" restaurado al respaldo SVG/local por defecto.`
      );
      setSavedModalMessage("¡Avatar restaurado con éxito!");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Error restaurando avatar."
      );
    } finally {
      setUploadingEstado(null);
    }
  }

  return (
    <div className="min-h-[100dvh] bg-app-bg text-app-text">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-app-surface dark:border-slate-800">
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
                Personalización, Marca Blanca y Avatar
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Edita el nombre de tu institución, mensajes del avatar, colores
                y avatares
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              disabled={isSavingColors}
              onClick={() => void handleSaveColors()}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-hover disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              <span>
                {isSavingColors ? "Guardando..." : "Guardar Personalización"}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-6">
        {!isTableAvailable ? (
          <div
            role="status"
            className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
          >
            <Database className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div className="space-y-1">
              <p className="font-bold">
                Falta inicializar la tabla o el bucket de personalización en
                Supabase
              </p>
              <p className="text-xs leading-relaxed text-amber-900 break-words">
                Puedes probar la vista previa de colores aquí, pero para guardar
                los cambios y subir imágenes ejecuta el archivo{" "}
                <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono font-semibold">
                  supabase/actualizacion_whitelabel_multitutor.sql
                </code>{" "}
                en el SQL Editor de tu proyecto Supabase.
              </p>
            </div>
          </div>
        ) : null}

        {/* SECCIÓN 0: MARCA BLANCA Y MENSAJES */}
        <section className="rounded-2xl border border-slate-200 bg-app-surface p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-app-text">
                  Identidad de Marca y Mensajes del Avatar
                </h2>
                <p className="text-xs text-slate-600">
                  Personaliza el nombre que verán tus alumnos en toda la app y
                  en las actas PDF/Excel.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                setDraftConfig((prev) => ({
                  ...prev,
                  ...DEFAULT_BRAND_IDENTITY,
                }))
              }
              className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-800 hover:bg-slate-100"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Restaurar textos por defecto</span>
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="brand-name"
                className="mb-1.5 block text-xs font-bold text-slate-900"
              >
                Nombre de la marca / institución
              </label>
              <input
                id="brand-name"
                type="text"
                value={draftConfig.nombre_marca}
                onChange={(e) =>
                  handleBrandFieldChange("nombre_marca", e.target.value)
                }
                placeholder={DEFAULT_BRAND_IDENTITY.nombre_marca}
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-brand focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="brand-subtitle"
                className="mb-1.5 block text-xs font-bold text-slate-900"
              >
                Subtítulo de marca
              </label>
              <input
                id="brand-subtitle"
                type="text"
                value={draftConfig.subtitulo_marca}
                onChange={(e) =>
                  handleBrandFieldChange("subtitulo_marca", e.target.value)
                }
                placeholder={DEFAULT_BRAND_IDENTITY.subtitulo_marca}
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-brand focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="brand-msg-warn"
                className="mb-1.5 block text-xs font-bold text-slate-900"
              >
                Mensaje del avatar en Sala de Espera (Advertencia)
              </label>
              <textarea
                id="brand-msg-warn"
                rows={3}
                value={draftConfig.mensaje_advertencia}
                onChange={(e) =>
                  handleBrandFieldChange("mensaje_advertencia", e.target.value)
                }
                placeholder={DEFAULT_BRAND_IDENTITY.mensaje_advertencia}
                className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-brand focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="brand-msg-success"
                className="mb-1.5 block text-xs font-bold text-slate-900"
              >
                Mensaje del avatar al finalizar el examen (Éxito)
              </label>
              <textarea
                id="brand-msg-success"
                rows={3}
                value={draftConfig.mensaje_exito}
                onChange={(e) =>
                  handleBrandFieldChange("mensaje_exito", e.target.value)
                }
                placeholder={DEFAULT_BRAND_IDENTITY.mensaje_exito}
                className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-brand focus:outline-none"
              />
            </div>
          </div>
        </section>

        {errorMessage ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <p className="break-words">{errorMessage}</p>
          </div>
        ) : null}

        {statusMessage ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
          >
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <p className="break-words">{statusMessage}</p>
          </div>
        ) : null}

        {/* SECCIÓN 1: GAMA DE COLORES */}
        <section className="rounded-2xl border border-slate-200 bg-app-surface p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <Palette className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-app-text">
                    Gama de Colores de la Plataforma
                  </h2>
                  {isBasico ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                      <Crown className="h-3 w-3" />
                      Plan Pro
                    </span>
                  ) : null}
                </div>
                <p className="text-xs text-slate-600">
                  Los cambios se reflejan en tiempo real en vista previa. Los
                  colores de alerta Anti-Trampa y aciertos/errores se mantienen
                  protegidos.
                </p>
              </div>
            </div>

            {isBasico ? (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">
                <Lock className="h-3.5 w-3.5" />
                Disponible en Plan Pro
              </span>
            ) : (
              <button
                type="button"
                onClick={handleRestoreDefaultColors}
                className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-800 hover:bg-slate-100"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Restaurar por defecto</span>
              </button>
            )}
          </div>

          {isBasico ? (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-950">
              Tu cuenta está en <strong>Plan Básico</strong>. Puedes editar tu
              nombre de marca y mensajes arriba; los colores personalizados
              están reservados para el <strong>Plan Pro</strong>.
            </div>
          ) : null}

          <div className={isBasico ? "pointer-events-none opacity-50 select-none" : ""}>

          {/* Paletas rápidas */}
          <div className="mt-5">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
              Paletas rápidas recomendadas
            </p>
            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              {THEME_PRESETS.map((preset) => {
                const isSelected =
                  draftConfig.color_primario.toLowerCase() ===
                    preset.colors.color_primario.toLowerCase() &&
                  draftConfig.color_fondo.toLowerCase() ===
                    preset.colors.color_fondo.toLowerCase();

                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyPreset(preset.colors)}
                    className={`flex min-h-[48px] flex-col items-start gap-1.5 rounded-xl border p-3 text-left transition-colors ${
                      isSelected
                        ? "border-brand bg-brand-soft"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-4 w-4 rounded-full border border-black/15"
                        style={{ backgroundColor: preset.colors.color_primario }}
                      />
                      <span
                        className="h-4 w-4 rounded-full border border-black/15"
                        style={{
                          backgroundColor: preset.colors.color_acento_suave,
                        }}
                      />
                      <span
                        className="h-4 w-4 rounded-full border border-black/15"
                        style={{ backgroundColor: preset.colors.color_fondo }}
                      />
                    </div>
                    <span className="text-xs font-bold text-slate-900">
                      {preset.nombre}
                    </span>
                    <span className="text-[11px] leading-snug text-slate-600">
                      {preset.descripcion}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selectores individuales + Vista previa en vivo */}
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:col-span-2">
              {COLOR_FIELDS.map((field) => {
                const currentVal = draftConfig[field.key];
                const pickerSafeVal = /^#[0-9a-fA-F]{6}$/.test(currentVal)
                  ? currentVal
                  : DEFAULT_THEME_COLORS[field.key];

                return (
                  <div
                    key={field.key}
                    className="rounded-xl border border-slate-200 bg-white p-3.5"
                  >
                    <label
                      htmlFor={`color-${field.key}`}
                      className="block text-xs font-bold text-slate-900"
                    >
                      {field.label}
                    </label>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {field.hint}
                    </p>
                    <div className="mt-2.5 flex items-center gap-2.5">
                      <input
                        id={`color-${field.key}`}
                        type="color"
                        value={pickerSafeVal}
                        onChange={(e) =>
                          handleColorFieldChange(field.key, e.target.value)
                        }
                        className="h-11 w-14 cursor-pointer rounded-lg border border-slate-300 bg-white p-1"
                      />
                      <input
                        type="text"
                        value={currentVal}
                        onChange={(e) =>
                          handleColorFieldChange(field.key, e.target.value)
                        }
                        onBlur={() => handleColorFieldBlur(field.key)}
                        maxLength={7}
                        aria-label={`Código hex para ${field.label}`}
                        className="min-h-[44px] flex-1 rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm uppercase text-slate-900 focus:border-brand focus:outline-none"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Tarjeta de vista previa en vivo */}
            <div className="rounded-2xl border border-slate-200 bg-app-bg p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
                Vista previa en vivo
              </p>

              <div className="mt-3 rounded-2xl border border-slate-200 bg-app-surface p-4 shadow-sm">
                <span className="inline-flex items-center rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand-soft-text">
                  {draftConfig.nombre_marca || DEFAULT_BRAND_IDENTITY.nombre_marca}{" "}
                  ·{" "}
                  {draftConfig.subtitulo_marca ||
                    DEFAULT_BRAND_IDENTITY.subtitulo_marca}
                </span>

                <h3 className="mt-3 text-base font-extrabold text-app-text">
                  Pregunta 1 · Habilidad Verbal
                </h3>
                <p className="mt-1 text-xs text-slate-600">
                  Así lucirán las tarjetas, etiquetas y botones para tus alumnos
                  y en el panel de tutoría.
                </p>

                <div className="mt-3 flex items-center gap-2 rounded-xl border-2 border-brand bg-brand px-3.5 py-2.5 text-xs font-bold text-white">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-white text-brand-soft-text">
                    A
                  </span>
                  <span>Alternativa seleccionada</span>
                </div>

                <button
                  type="button"
                  onClick={() => void handleSaveColors()}
                  className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-bold text-white transition-colors hover:bg-brand-hover"
                >
                  <Save className="h-4 w-4" />
                  <span>Aplicar y Guardar</span>
                </button>
              </div>
            </div>
          </div>
          </div>
        </section>

        {/* SECCIÓN 2: AVATAR EDITABLE (3 ESTADOS INDEPENDIENTES) */}
        <section className="rounded-2xl border border-slate-200 bg-app-surface p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-app-text">
                    Avatar de la Tutora (3 Estados Editables)
                  </h2>
                  {isBasico ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                      <Crown className="h-3 w-3" />
                      Plan Pro
                    </span>
                  ) : null}
                </div>
                <p className="text-xs text-slate-600">
                  Sube una imagen independiente por estado (PNG transparente,
                  WebP, SVG o GIF animado · Máximo 1 MB). Todas incluyen
                  animación CSS ultra ligera para celulares de gama baja.
                </p>
              </div>
            </div>

            {isBasico ? (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">
                <Lock className="h-3.5 w-3.5" />
                Disponible en Plan Pro
              </span>
            ) : (
              <label className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-800 hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={animatePreview}
                  onChange={(e) => setAnimatePreview(e.target.checked)}
                  className="h-4 w-4 accent-brand"
                />
                <span>Previsualizar animación suave</span>
              </label>
            )}
          </div>

          {isBasico ? (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-950">
              El avatar personalizado de 3 estados está reservado para el{" "}
              <strong>Plan Pro</strong>.
            </div>
          ) : null}

          <div className={isBasico ? "pointer-events-none opacity-50 select-none" : ""}>

          <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
            {AVATAR_CARDS.map((card) => {
              const currentUrl = draftConfig[card.column];
              const isUploadingThis = uploadingEstado === card.estado;
              const uploadedSizeLabel = fileSizesByEstado[card.estado];

              return (
                <article
                  key={card.estado}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-extrabold text-slate-900">
                        {card.titulo}
                      </h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          currentUrl
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {currentUrl ? "Personalizado" : "SVG Respaldo"}
                      </span>
                    </div>

                    <p className="mt-1 text-xs text-slate-600">{card.uso}</p>

                    {/* Vista previa en vivo del avatar con animación CSS */}
                    <div className="mt-4 flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 py-6">
                      <TutorAvatar
                        estado={card.estado}
                        size="lg"
                        srcOverride={currentUrl}
                        animate={animatePreview}
                      />
                      <p className="mt-3 text-[11px] font-semibold text-slate-500">
                        {uploadedSizeLabel
                          ? `Archivo actual: ${uploadedSizeLabel}`
                          : currentUrl
                            ? "Imagen personalizada activa"
                            : "Mostrando respaldo SVG / local"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2">
                    <label
                      className={`flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-hover ${
                        isUploadingThis ? "pointer-events-none opacity-60" : ""
                      }`}
                    >
                      <ImageUp className="h-4 w-4" />
                      <span>
                        {isUploadingThis
                          ? "Subiendo imagen..."
                          : currentUrl
                            ? "Reemplazar imagen"
                            : "Subir PNG / WebP / SVG / GIF"}
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/webp,image/svg+xml,image/gif"
                        disabled={uploadingEstado !== null}
                        onChange={(e) => void handleUploadAvatar(card, e)}
                        className="sr-only"
                      />
                    </label>

                    {currentUrl ? (
                      <button
                        type="button"
                        disabled={uploadingEstado !== null}
                        onClick={() => void handleResetAvatarToDefault(card)}
                        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4 text-red-600" />
                        <span>Restaurar SVG por defecto</span>
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
          </div>
        </section>
      </main>

      <SaveSuccessModal
        open={savedModalMessage !== null}
        message={savedModalMessage ?? "¡Cambios guardados con éxito!"}
        onFinished={() => setSavedModalMessage(null)}
      />
    </div>
  );
}
