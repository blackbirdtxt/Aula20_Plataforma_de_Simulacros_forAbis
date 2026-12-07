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
  refreshConfig: () => Promise<void>;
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
      if (persistCache) {
        writeCachedPlatformConfig(normalized);
      }
    },
    []
  );

  const refreshConfig = useCallback(async () => {
    const result = await fetchPlatformConfig();
    setConfig(result.config);
    setIsTableAvailable(result.tableAvailable);
    applyThemeColorsToDocument(result.config);
    setIsLoaded(true);
  }, []);

  useEffect(() => {
    const initTimer = window.setTimeout(() => {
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
