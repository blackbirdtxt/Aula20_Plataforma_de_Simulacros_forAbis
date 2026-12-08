"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createClient } from "@/lib/supabase/client";
import {
  applyThemeColorsToDocument,
  DEFAULT_PLATFORM_CONFIG,
  fetchPlatformConfig,
  normalizePlatformConfig,
  readCachedPlatformConfig,
  writeCachedPlatformConfig,
  type PlatformConfig,
} from "@/lib/platformConfig";

type PlatformConfigContextValue = {
  config: PlatformConfig;
  isTableAvailable: boolean;
  isLoaded: boolean;
  applyConfigLocally: (nextConfig: PlatformConfig, persistCache?: boolean) => void;
  refreshConfig: (tutorId?: string | null) => Promise<void>;
};

const PlatformConfigContext = createContext<PlatformConfigContextValue>({
  config: DEFAULT_PLATFORM_CONFIG,
  isTableAvailable: true,
  isLoaded: false,
  applyConfigLocally: () => {},
  refreshConfig: async () => {},
});

export function PlatformConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<PlatformConfig>(DEFAULT_PLATFORM_CONFIG);
  const [isTableAvailable, setIsTableAvailable] = useState(true);
  const [isLoaded, setIsLoaded] = useState(false);

  const applyConfigLocally = useCallback(
    (nextConfig: PlatformConfig, persistCache = true) => {
      const normalized = normalizePlatformConfig(nextConfig);
      setConfig(normalized);
      applyThemeColorsToDocument(normalized);
      if (typeof document !== "undefined" && normalized.nombre_marca) {
        document.title = `${normalized.nombre_marca} — ${normalized.subtitulo_marca}`;
      }
      if (persistCache) {
        writeCachedPlatformConfig(normalized);
      }
    },
    []
  );

  const refreshConfig = useCallback(async (tutorId?: string | null) => {
    let targetTutorId = tutorId;
    if (targetTutorId === undefined) {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        targetTutorId = user?.id ?? null;
      } catch {
        targetTutorId = null;
      }
    }

    const result = await fetchPlatformConfig(targetTutorId);
    setConfig(result.config);
    setIsTableAvailable(result.tableAvailable);
    applyThemeColorsToDocument(result.config);
    if (typeof document !== "undefined" && result.config.nombre_marca) {
      document.title = `${result.config.nombre_marca} — ${result.config.subtitulo_marca}`;
    }
    setIsLoaded(true);
  }, []);

  useEffect(() => {
    const initTimer = window.setTimeout(() => {
      try {
        const savedTheme = window.localStorage.getItem("theme");
        if (savedTheme === "dark") {
          document.documentElement.classList.add("dark");
        } else if (savedTheme === "light") {
          document.documentElement.classList.remove("dark");
        }
      } catch {
        // Ignore storage errors
      }
      const cached = readCachedPlatformConfig();
      if (cached) {
        setConfig(cached);
        applyThemeColorsToDocument(cached);
      } else {
        applyThemeColorsToDocument(DEFAULT_PLATFORM_CONFIG);
      }
      void refreshConfig();
    }, 0);

    return () => window.clearTimeout(initTimer);
  }, [refreshConfig]);

  const contextValue = useMemo<PlatformConfigContextValue>(
    () => ({
      config,
      isTableAvailable,
      isLoaded,
      applyConfigLocally,
      refreshConfig,
    }),
    [config, isTableAvailable, isLoaded, applyConfigLocally, refreshConfig]
  );

  return (
    <PlatformConfigContext.Provider value={contextValue}>
      {children}
    </PlatformConfigContext.Provider>
  );
}

export function usePlatformConfig() {
  return useContext(PlatformConfigContext);
}
