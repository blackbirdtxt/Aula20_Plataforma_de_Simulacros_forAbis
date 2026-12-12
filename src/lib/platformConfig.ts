import { createClient } from "@/lib/supabase/client";
import { BRAND_EVAL, BRAND_STUDIOS } from "@/lib/brand";
import type {
  ConfiguracionPlataforma,
  EstadoCuentaTutor,
  PlanTutor,
} from "@/types/database";

export type ThemeColors = {
  color_primario: string;
  color_primario_hover: string;
  color_acento_suave: string;
  color_acento_texto: string;
  color_fondo: string;
  color_superficie: string;
  color_texto: string;
};

export type AvatarUrls = {
  avatar_advertencia_url: string | null;
  avatar_duda_url: string | null;
  avatar_exito_url: string | null;
};

export type BrandIdentityConfig = {
  nombre_marca: string;
  subtitulo_marca: string;
  mensaje_advertencia: string;
  mensaje_exito: string;
};

export type AccountMetaConfig = {
  plan: PlanTutor;
  estado_cuenta: EstadoCuentaTutor;
  fecha_vencimiento: string | null;
  email_tutor: string | null;
};

export type PlatformConfig = ThemeColors &
  AvatarUrls &
  BrandIdentityConfig &
  AccountMetaConfig;

export type ThemePreset = {
  id: string;
  nombre: string;
  descripcion: string;
  colors: ThemeColors;
};

export const CONFIG_ROW_ID = "default";
export const PLATFORM_CONFIG_CACHE_KEY = "platform_config_v2";
export const SUPPORT_WHATSAPP_URL =
  "https://wa.me/51944802270?text=Hola,%20necesito%20ayuda%20con%20AbiBee%20Studios";
export const AVATAR_BUCKET_NAME = "avatar-tutora";
export const AVATAR_MAX_BYTES = 1024 * 1024; // 1 MB

export const ALLOWED_AVATAR_MIME_TYPES = [
  "image/png",
  "image/webp",
  "image/svg+xml",
  "image/gif",
] as const;

export const ALLOWED_AVATAR_EXTENSIONS = ["png", "webp", "svg", "gif"] as const;

export const DEFAULT_THEME_COLORS: ThemeColors = {
  color_primario: "#4338ca",
  color_primario_hover: "#3730a3",
  color_acento_suave: "#eef2ff",
  color_acento_texto: "#3730a3",
  color_fondo: "#f8fafc",
  color_superficie: "#ffffff",
  color_texto: "#0f172a",
};

export const DEFAULT_BRAND_IDENTITY: BrandIdentityConfig = {
  nombre_marca: BRAND_STUDIOS,
  subtitulo_marca: `${BRAND_EVAL} · Evaluación Virtual`,
  mensaje_advertencia:
    "Lee atentamente las reglas anti-trampa antes de comenzar. Cualquier salida de la pestaña reinicia tu examen en la pregunta 1.",
  mensaje_exito:
    "Tus respuestas fueron registradas correctamente. Tu tutoría publicará las actas oficiales al culminar la jornada.",
};

export const DEFAULT_PLATFORM_CONFIG: PlatformConfig = {
  ...DEFAULT_THEME_COLORS,
  ...DEFAULT_BRAND_IDENTITY,
  avatar_advertencia_url: null,
  avatar_duda_url: null,
  avatar_exito_url: null,
  plan: "pro",
  estado_cuenta: "activo",
  fecha_vencimiento: null,
  email_tutor: null,
};

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "indigo-institucional",
    nombre: "Índigo Institucional (Original)",
    descripcion: "Paleta institucional clásica de alto contraste.",
    colors: DEFAULT_THEME_COLORS,
  },
  {
    id: "unmsm-guinda",
    nombre: "UNMSM Guinda",
    descripcion: "Rojo carmesí clásico de San Marcos.",
    colors: {
      color_primario: "#9f1239",
      color_primario_hover: "#881337",
      color_acento_suave: "#fff1f2",
      color_acento_texto: "#881337",
      color_fondo: "#fafaf9",
      color_superficie: "#ffffff",
      color_texto: "#0f172a",
    },
  },
  {
    id: "esmeralda-academico",
    nombre: "Esmeralda Académico",
    descripcion: "Verde institucional sereno y legible.",
    colors: {
      color_primario: "#047857",
      color_primario_hover: "#065f46",
      color_acento_suave: "#ecfdf5",
      color_acento_texto: "#065f46",
      color_fondo: "#f8fafc",
      color_superficie: "#ffffff",
      color_texto: "#0f172a",
    },
  },
  {
    id: "azul-real",
    nombre: "Azul Real",
    descripcion: "Azul intenso limpio para lectura prolongada.",
    colors: {
      color_primario: "#1d4ed8",
      color_primario_hover: "#1e40af",
      color_acento_suave: "#eff6ff",
      color_acento_texto: "#1e40af",
      color_fondo: "#f8fafc",
      color_superficie: "#ffffff",
      color_texto: "#0f172a",
    },
  },
  {
    id: "violeta-cepre",
    nombre: "Violeta CEPRE",
    descripcion: "Morado moderno con fondo cálido suave.",
    colors: {
      color_primario: "#6d28d9",
      color_primario_hover: "#5b21b6",
      color_acento_suave: "#f5f3ff",
      color_acento_texto: "#5b21b6",
      color_fondo: "#fafaf9",
      color_superficie: "#ffffff",
      color_texto: "#0f172a",
    },
  },
];

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

export function normalizeHexColor(value: unknown, fallback: string): string {
  if (typeof value === "string" && HEX_COLOR_REGEX.test(value.trim())) {
    return value.trim().toLowerCase();
  }
  return fallback;
}

function normalizeTextField(value: unknown, fallback: string): string {
  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }
  return fallback;
}

export function normalizePlatformConfig(
  raw?: Partial<ConfiguracionPlataforma> | Partial<PlatformConfig> | null
): PlatformConfig {
  return {
    nombre_marca: normalizeTextField(
      raw?.nombre_marca,
      DEFAULT_PLATFORM_CONFIG.nombre_marca
    ),
    subtitulo_marca: normalizeTextField(
      raw?.subtitulo_marca,
      DEFAULT_PLATFORM_CONFIG.subtitulo_marca
    ),
    mensaje_advertencia: normalizeTextField(
      raw?.mensaje_advertencia,
      DEFAULT_PLATFORM_CONFIG.mensaje_advertencia
    ),
    mensaje_exito: normalizeTextField(
      raw?.mensaje_exito,
      DEFAULT_PLATFORM_CONFIG.mensaje_exito
    ),
    color_primario: normalizeHexColor(
      raw?.color_primario,
      DEFAULT_PLATFORM_CONFIG.color_primario
    ),
    color_primario_hover: normalizeHexColor(
      raw?.color_primario_hover,
      DEFAULT_PLATFORM_CONFIG.color_primario_hover
    ),
    color_acento_suave: normalizeHexColor(
      raw?.color_acento_suave,
      DEFAULT_PLATFORM_CONFIG.color_acento_suave
    ),
    color_acento_texto: normalizeHexColor(
      raw?.color_acento_texto,
      DEFAULT_PLATFORM_CONFIG.color_acento_texto
    ),
    color_fondo: normalizeHexColor(
      raw?.color_fondo,
      DEFAULT_PLATFORM_CONFIG.color_fondo
    ),
    color_superficie: normalizeHexColor(
      raw?.color_superficie,
      DEFAULT_PLATFORM_CONFIG.color_superficie
    ),
    color_texto: normalizeHexColor(
      raw?.color_texto,
      DEFAULT_PLATFORM_CONFIG.color_texto
    ),
    avatar_advertencia_url:
      typeof raw?.avatar_advertencia_url === "string" &&
      raw.avatar_advertencia_url.trim()
        ? raw.avatar_advertencia_url.trim()
        : null,
    avatar_duda_url:
      typeof raw?.avatar_duda_url === "string" && raw.avatar_duda_url.trim()
        ? raw.avatar_duda_url.trim()
        : null,
    avatar_exito_url:
      typeof raw?.avatar_exito_url === "string" && raw.avatar_exito_url.trim()
        ? raw.avatar_exito_url.trim()
        : null,
    plan: raw?.plan === "basico" ? "basico" : "pro",
    estado_cuenta:
      raw?.estado_cuenta === "suspendido" ? "suspendido" : "activo",
    fecha_vencimiento:
      typeof raw?.fecha_vencimiento === "string" && raw.fecha_vencimiento.trim()
        ? raw.fecha_vencimiento.trim()
        : null,
    email_tutor:
      typeof raw?.email_tutor === "string" && raw.email_tutor.trim()
        ? raw.email_tutor.trim()
        : null,
  };
}

export function applyThemeColorsToDocument(colors: ThemeColors): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const isDark = root.classList.contains("dark");
  root.style.setProperty("--brand-primary", colors.color_primario);
  root.style.setProperty("--brand-primary-hover", colors.color_primario_hover);
  if (isDark) {
    root.style.removeProperty("--brand-soft");
    root.style.removeProperty("--brand-soft-text");
    root.style.removeProperty("--app-bg");
    root.style.removeProperty("--app-surface");
    root.style.removeProperty("--app-text");
  } else {
    root.style.setProperty("--brand-soft", colors.color_acento_suave);
    root.style.setProperty("--brand-soft-text", colors.color_acento_texto);
    root.style.setProperty("--app-bg", colors.color_fondo);
    root.style.setProperty("--app-surface", colors.color_superficie);
    root.style.setProperty("--app-text", colors.color_texto);
  }
}

export function readCachedPlatformConfig(): PlatformConfig | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PLATFORM_CONFIG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PlatformConfig>;
    return normalizePlatformConfig(parsed);
  } catch {
    return null;
  }
}

export function writeCachedPlatformConfig(config: PlatformConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      PLATFORM_CONFIG_CACHE_KEY,
      JSON.stringify(config)
    );
  } catch {
    // Ignore storage quota errors.
  }
}

export async function fetchPlatformConfig(tutorId?: string | null): Promise<{
  config: PlatformConfig;
  tableAvailable: boolean;
}> {
  try {
    const supabase = createClient();
    const resolvedTutorId = tutorId?.trim() || null;

    if (resolvedTutorId) {
      const { data: tutorData, error: tutorError } = await supabase
        .from("configuracion_plataforma")
        .select("*")
        .eq("tutor_id", resolvedTutorId)
        .maybeSingle();

      if (!tutorError && tutorData) {
        const normalized = normalizePlatformConfig(tutorData);
        writeCachedPlatformConfig(normalized);
        return {
          config: normalized,
          tableAvailable: true,
        };
      }
    }

    const { data, error } = await supabase
      .from("configuracion_plataforma")
      .select("*")
      .eq("id", CONFIG_ROW_ID)
      .maybeSingle();

    if (error) {
      return {
        config: readCachedPlatformConfig() ?? DEFAULT_PLATFORM_CONFIG,
        tableAvailable: false,
      };
    }

    const normalized = normalizePlatformConfig(data);
    writeCachedPlatformConfig(normalized);
    return {
      config: normalized,
      tableAvailable: true,
    };
  } catch {
    return {
      config: readCachedPlatformConfig() ?? DEFAULT_PLATFORM_CONFIG,
      tableAvailable: false,
    };
  }
}

export async function ensureTutorConfigRow(user: {
  id: string;
  email?: string | null;
}): Promise<PlatformConfig | null> {
  try {
    const supabase = createClient();
    const { data: existing, error: selectError } = await supabase
      .from("configuracion_plataforma")
      .select("*")
      .eq("tutor_id", user.id)
      .maybeSingle();

    if (selectError) return null;

    if (existing) {
      if (!existing.email_tutor && user.email) {
        await supabase
          .from("configuracion_plataforma")
          .update({ email_tutor: user.email })
          .eq("id", existing.id);
      }
      return normalizePlatformConfig({
        ...existing,
        email_tutor: existing.email_tutor ?? user.email ?? null,
      });
    }

    const { data: inserted, error: insertError } = await supabase
      .from("configuracion_plataforma")
      .upsert(
        {
          id: user.id,
          tutor_id: user.id,
          email_tutor: user.email ?? null,
          plan: "basico",
          estado_cuenta: "activo",
          nombre_marca: DEFAULT_BRAND_IDENTITY.nombre_marca,
          subtitulo_marca: DEFAULT_BRAND_IDENTITY.subtitulo_marca,
          mensaje_advertencia: DEFAULT_BRAND_IDENTITY.mensaje_advertencia,
          mensaje_exito: DEFAULT_BRAND_IDENTITY.mensaje_exito,
          ...DEFAULT_THEME_COLORS,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id", ignoreDuplicates: true }
      )
      .select("*")
      .maybeSingle();

    if (insertError || !inserted) return null;
    return normalizePlatformConfig(inserted);
  } catch {
    return null;
  }
}

export function validateAvatarFile(file: File): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const isAllowedMime = (ALLOWED_AVATAR_MIME_TYPES as readonly string[]).includes(
    file.type
  );
  const isAllowedExt = (ALLOWED_AVATAR_EXTENSIONS as readonly string[]).includes(
    ext
  );

  if (!isAllowedMime && !isAllowedExt) {
    return "Formato no permitido. Usa PNG (transparente o normal), WebP, SVG o GIF animado.";
  }

  if (file.size <= 0) {
    return "El archivo seleccionado está vacío.";
  }

  if (file.size > AVATAR_MAX_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    return `La imagen pesa ${sizeMb} MB y supera el máximo permitido de 1 MB para mantener rápida la carga en celulares.`;
  }

  return null;
}

export function formatFileSizeKb(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${Math.round(bytes / 1024)} KB`;
}

export function buildAvatarFilePath(estado: string, fileName: string): string {
  const rawExt = fileName.split(".").pop()?.toLowerCase() ?? "png";
  const safeExt = ["png", "webp", "svg", "gif"].includes(rawExt)
    ? rawExt
    : "png";
  return `tutora-${estado}-${Date.now()}.${safeExt}`;
}
