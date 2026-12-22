import AsyncStorage from '@react-native-async-storage/async-storage';
import { focusManager, QueryClientProvider } from '@tanstack/react-query';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { createHttpApi } from '@/data/http-api';
import { createQueryClient } from '@/data/query-client';
import { createSettingsStore, resolveDefaultBaseUrl } from '@/data/settings-store';

import { ApiProvider } from './api-provider';
import { SettingsProvider, useSettings } from './settings-provider';

// Build-time override for development, for example EXPO_PUBLIC_API_BASE_URL=http://localhost:8099.
// An invalid value is ignored. Users change the address in Settings, which is saved on the device.
const DEFAULT_BASE_URL = resolveDefaultBaseUrl(process.env.EXPO_PUBLIC_API_BASE_URL);

/** The production composition root: real storage, real HTTP client, real query client. */
export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => createQueryClient());
  const store = useMemo(() => createSettingsStore(AsyncStorage, DEFAULT_BASE_URL), []);

  // React Native has no window focus. Tell TanStack Query that the app is "focused" when it is in
  // the foreground, so stale data refetches when the user comes back to the app.
  useEffect(() => {
    focusManager.setEventListener((handleFocus) => {
      const subscription = AppState.addEventListener('change', (state) =>
        handleFocus(state === 'active'),
      );
      return () => subscription.remove();
    });
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <SettingsProvider store={store} defaultBaseUrl={DEFAULT_BASE_URL}>
        <HttpApiFromSettings>{children}</HttpApiFromSettings>
      </SettingsProvider>
    </QueryClientProvider>
  );
}

/** Builds the HTTP client from the saved address. Renders nothing until that address is read. */
function HttpApiFromSettings({ children }: { children: ReactNode }) {
  const { baseUrl } = useSettings();
  const api = useMemo(() => (baseUrl ? createHttpApi({ baseUrl }) : null), [baseUrl]);

  const ready = api !== null;
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!api || !baseUrl) return null;
  return (
    <ApiProvider api={api} scope={baseUrl}>
      {children}
    </ApiProvider>
  );
}
