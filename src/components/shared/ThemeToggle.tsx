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
}: {
  className?: string;
  compact?: boolean;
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

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={
        theme === "dark" ? "Cambiar a Modo Claro" : "Cambiar a Modo Oscuro"
      }
      title={
        theme === "dark" ? "Cambiar a Modo Claro" : "Cambiar a Modo Oscuro"
      }
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 ${className}`}
    >
      {theme === "dark" ? (
        <>
          <Sun className="h-4 w-4 text-amber-400" />
          {!compact ? <span className="hidden sm:inline">Modo Claro</span> : null}
        </>
      ) : (
        <>
          <Moon className="h-4 w-4 text-slate-700" />
          {!compact ? <span className="hidden sm:inline">Modo Oscuro</span> : null}
        </>
      )}
    </button>
  );
}
