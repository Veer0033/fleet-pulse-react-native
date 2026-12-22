import { DEFAULT_BASE_URL, parseBaseUrl } from './base-url';

/** The slice of AsyncStorage this app uses, so tests can pass an in-memory stand-in. */
export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export const BASE_URL_KEY = 'fleetpulse.baseUrl';

export interface SettingsStore {
  /** What `resetBaseUrl` returns and what is used when nothing valid is saved. */
  readonly defaultBaseUrl: string;
  /** The saved address if it is still valid, otherwise the default. Never throws. */
  loadBaseUrl(): Promise<string>;
  /** Saves a validated address. Returns the failure reason instead of storing a bad value. */
  saveBaseUrl(input: string): Promise<{ ok: true; url: string } | { ok: false; reason: string }>;
  resetBaseUrl(): Promise<string>;
}

export function createSettingsStore(
  storage: KeyValueStorage,
  defaultUrl: string = DEFAULT_BASE_URL,
): SettingsStore {
  return {
    defaultBaseUrl: defaultUrl,
    async loadBaseUrl() {
      try {
        const saved = await storage.getItem(BASE_URL_KEY);
        if (saved !== null) {
          const parsed = parseBaseUrl(saved);
          if (parsed.ok) return parsed.url;
        }
      } catch {
        // Unreadable storage falls back to the default; the app must still start.
      }
      return defaultUrl;
    },
    async saveBaseUrl(input) {
      const parsed = parseBaseUrl(input);
      if (!parsed.ok) return parsed;
      await storage.setItem(BASE_URL_KEY, parsed.url);
      return parsed;
    },
    async resetBaseUrl() {
      await storage.removeItem(BASE_URL_KEY);
      return defaultUrl;
    },
  };
}

/** The default address: a build-time override for development, else the contract default. */
export function resolveDefaultBaseUrl(override: string | undefined): string {
  if (override) {
    const parsed = parseBaseUrl(override);
    if (parsed.ok) return parsed.url;
  }
  return DEFAULT_BASE_URL;
}
