"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { usePlatformConfig } from "@/components/shared/PlatformConfigProvider";
import { applyThemeColorsToDocument } from "@/lib/platformConfig";

export const THEME_STORAGE_KEY = "theme";

type ThemeMode = "light" | "dark";

export function ThemeToggle({
  className = "",
  compact = false,
  alwaysShowLabel = false,
}: {
  className?: string;
  compact?: boolean;
  /** Fuerza la etiqueta textual (ej. drawer móvil, donde hay ancho completo). */
  alwaysShowLabel?: boolean;
}) {
  const { config } = usePlatformConfig();
  const [theme, setTheme] = useState<ThemeMode>("light");

  useEffect(() => {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    const isDark =
      saved === "dark" ||
      (!saved && document.documentElement.classList.contains("dark"));
    const next: ThemeMode = isDark ? "dark" : "light";
    document.documentElement.classList.toggle("dark", isDark);
    applyThemeColorsToDocument(config);
    const t = window.setTimeout(() => setTheme(next), 0);
    return () => window.clearTimeout(t);
  }, [config]);

  function handleToggle() {
    const next: ThemeMode = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
    applyThemeColorsToDocument(config);
  }

  const label = theme === "dark" ? "Modo Claro" : "Modo Oscuro";
  const ariaLabel = `Cambiar a ${theme === "dark" ? "Modo Claro" : "Modo Oscuro"}`;

  // En móvil (<640px) el botón es cuadrado y táctil (solo ícono, sin texto
  // cortado); desde sm: muestra la etiqueta completa. En el drawer móvil y
  // en el sidebar expandido siempre se muestra el texto completo.
  const sizeClass = compact
    ? "min-h-[44px] px-3 py-2"
    : alwaysShowLabel
      ? "min-h-[44px] w-full px-3 py-2"
      : "h-9 w-9 shrink-0 p-0 sm:min-h-[44px] sm:w-auto sm:px-3 sm:py-2";

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={ariaLabel}
      title={ariaLabel}
      className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 ${sizeClass} ${className}`}
    >
      {theme === "dark" ? (
        <Sun className="h-4 w-4 shrink-0 text-amber-400" />
      ) : (
        <Moon className="h-4 w-4 shrink-0 text-slate-700" />
      )}
      {!compact ? (
        <span className={alwaysShowLabel ? "" : "hidden sm:inline"}>
          {label}
        </span>
      ) : null}
    </button>
  );
}
