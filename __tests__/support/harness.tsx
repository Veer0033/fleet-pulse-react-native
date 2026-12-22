import { QueryClientProvider } from '@tanstack/react-query';
import { Slot } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { useState, type ReactNode } from 'react';

import { createFakeApi, type FakeApi } from '@/data/fake-api';
import { createQueryClient } from '@/data/query-client';
import { createSettingsStore, type SettingsStore } from '@/data/settings-store';
import { ApiProvider } from '@/providers/api-provider';
import { ClockProvider } from '@/providers/clock';
import { SettingsProvider } from '@/providers/settings-provider';
import { ThemeProvider, type Scheme } from '@/ui/theme';

import { memoryStorage } from './memory-storage';

/** One minute after the fixtures' newest reading, so "Updated 1 min ago" is stable. */
export const FIXED_NOW = Date.parse('2026-12-22T10:01:00Z');
export const TEST_BASE_URL = 'http://localhost:8099';

export interface HarnessOptions {
  api?: FakeApi;
  store?: SettingsStore;
  scheme?: Scheme;
  /** Query retries are off by default so error states appear at once. */
  retry?: boolean;
}

export function TestProviders({
  api,
  store,
  scheme = 'light',
  retry = false,
  children,
}: HarnessOptions & { api: FakeApi; children: ReactNode }) {
  // One client per render tree, created lazily so every test starts with an empty cache.
  const client = useClient(retry);
  const settingsStore = store ?? createSettingsStore(memoryStorage(), TEST_BASE_URL);
  return (
    <QueryClientProvider client={client}>
      <ThemeProvider scheme={scheme}>
        <ClockProvider now={() => FIXED_NOW}>
          <SettingsProvider store={settingsStore}>
            <ApiProvider api={api} scope="test">
              {children}
            </ApiProvider>
          </SettingsProvider>
        </ClockProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

function useClient(retry: boolean) {
  const [client] = useState(() => createQueryClient({ retry: retry ? undefined : false }));
  return client;
}

/**
 * Renders the real route files in src/app under a test root layout (providers, no native tabs),
 * with the fake API. The nested Stack layouts and every screen are the production ones.
 */
export async function renderApp(options: HarnessOptions & { initialUrl?: string } = {}) {
  const api = options.api ?? createFakeApi();
  const rendered = await renderRouter(
    {
      appDir: './src/app',
      overrides: {
        _layout: function TestRoot() {
          return (
            <TestProviders {...options} api={api}>
              <Slot />
            </TestProviders>
          );
        },
      },
    },
    { initialUrl: options.initialUrl ?? '/' },
  );
  return { api, ...rendered };
}
