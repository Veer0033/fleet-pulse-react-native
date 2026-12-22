import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  BASE_URL_KEY,
  createSettingsStore,
  resolveDefaultBaseUrl,
  type KeyValueStorage,
} from '@/data/settings-store';

import { memoryStorage } from '../support/memory-storage';

const DEFAULT = 'http://localhost:8080';

describe('settings store', () => {
  it('returns the default when nothing is saved', async () => {
    expect(await createSettingsStore(memoryStorage(), DEFAULT).loadBaseUrl()).toBe(DEFAULT);
  });

  it('returns a saved address', async () => {
    const storage = memoryStorage({ [BASE_URL_KEY]: 'http://localhost:8099' });
    expect(await createSettingsStore(storage, DEFAULT).loadBaseUrl()).toBe('http://localhost:8099');
  });

  it('ignores a saved value that is no longer valid and falls back to the default', async () => {
    const storage = memoryStorage({ [BASE_URL_KEY]: 'http://example.com' });
    expect(await createSettingsStore(storage, DEFAULT).loadBaseUrl()).toBe(DEFAULT);
  });

  it('still starts when storage throws', async () => {
    const broken: KeyValueStorage = {
      getItem: async () => {
        throw new Error('disk error');
      },
      setItem: async () => undefined,
      removeItem: async () => undefined,
    };
    expect(await createSettingsStore(broken, DEFAULT).loadBaseUrl()).toBe(DEFAULT);
  });

  it('saves a normalized address and refuses to store an invalid one', async () => {
    const storage = memoryStorage();
    const store = createSettingsStore(storage, DEFAULT);
    expect(await store.saveBaseUrl(' http://localhost:8099/ ')).toEqual({
      ok: true,
      url: 'http://localhost:8099',
    });
    expect(storage.data.get(BASE_URL_KEY)).toBe('http://localhost:8099');

    const rejected = await store.saveBaseUrl('http://example.com');
    expect(rejected.ok).toBe(false);
    expect(storage.data.get(BASE_URL_KEY)).toBe('http://localhost:8099');
  });

  it('resets to the default by removing the saved value', async () => {
    const storage = memoryStorage({ [BASE_URL_KEY]: 'http://localhost:8099' });
    const store = createSettingsStore(storage, DEFAULT);
    expect(await store.resetBaseUrl()).toBe(DEFAULT);
    expect(storage.data.has(BASE_URL_KEY)).toBe(false);
  });

  it('round-trips through AsyncStorage itself', async () => {
    await AsyncStorage.clear();
    const store = createSettingsStore(AsyncStorage, DEFAULT);
    await store.saveBaseUrl('http://10.0.2.2:8080');
    expect(await createSettingsStore(AsyncStorage, DEFAULT).loadBaseUrl()).toBe(
      'http://10.0.2.2:8080',
    );
    await store.resetBaseUrl();
    expect(await store.loadBaseUrl()).toBe(DEFAULT);
  });
});

describe('resolveDefaultBaseUrl', () => {
  it('uses a valid build-time override and ignores a missing or invalid one', () => {
    expect(resolveDefaultBaseUrl('http://localhost:8099/')).toBe('http://localhost:8099');
    expect(resolveDefaultBaseUrl(undefined)).toBe(DEFAULT);
    expect(resolveDefaultBaseUrl('')).toBe(DEFAULT);
    expect(resolveDefaultBaseUrl('http://evil.example.com')).toBe(DEFAULT);
  });
});
