import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import type { SettingsStore } from '@/data/settings-store';

type SaveResult = { ok: true; url: string } | { ok: false; reason: string };

interface SettingsContextValue {
  /** Null until the saved value has been read from storage. */
  baseUrl: string | null;
  defaultBaseUrl: string;
  save(input: string): Promise<SaveResult>;
  reset(): Promise<void>;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({
  store,
  children,
}: {
  store: SettingsStore;
  children: ReactNode;
}) {
  const [baseUrl, setBaseUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void store.loadBaseUrl().then((url) => {
      if (active) setBaseUrl(url);
    });
    return () => {
      active = false;
    };
  }, [store]);

  const save = useCallback(
    async (input: string) => {
      const result = await store.saveBaseUrl(input);
      if (result.ok) setBaseUrl(result.url);
      return result;
    },
    [store],
  );

  const reset = useCallback(async () => {
    setBaseUrl(await store.resetBaseUrl());
  }, [store]);

  const defaultBaseUrl = store.defaultBaseUrl;
  const value = useMemo(
    () => ({ baseUrl, defaultBaseUrl, save, reset }),
    [baseUrl, defaultBaseUrl, save, reset],
  );
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const value = useContext(SettingsContext);
  if (!value) throw new Error('useSettings must be used inside a SettingsProvider');
  return value;
}
