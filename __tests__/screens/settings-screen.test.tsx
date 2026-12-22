import { fireEvent, screen, waitFor } from 'expo-router/testing-library';

import { ApiError } from '@/data/errors';
import { createFakeApi } from '@/data/fake-api';
import { BASE_URL_KEY, createSettingsStore } from '@/data/settings-store';

import { renderApp } from '../support/harness';
import { memoryStorage } from '../support/memory-storage';

const DEFAULT = 'http://localhost:8080';

async function openSettings(saved?: string) {
  const storage = memoryStorage(saved ? { [BASE_URL_KEY]: saved } : {});
  const store = createSettingsStore(storage, DEFAULT);
  const api = createFakeApi();
  await renderApp({ api, store, initialUrl: '/settings' });
  await waitFor(() => expect(screen.getByLabelText('Server address')).toBeTruthy());
  return { storage, api };
}

const field = () => screen.getByLabelText('Server address');
const type = (text: string) => fireEvent.changeText(field(), text);

describe('Settings screen', () => {
  it('shows the saved address, or the default when none is saved', async () => {
    await openSettings('http://localhost:8099');
    expect(field().props.value).toBe('http://localhost:8099');
  });

  it('starts on the default address and has nothing to reset', async () => {
    await openSettings();
    expect(field().props.value).toBe(DEFAULT);
    expect(
      screen.getByRole('button', { name: 'Reset to default' }).props.accessibilityState.disabled,
    ).toBe(true);
    expect(screen.getByRole('button', { name: 'Save' }).props.accessibilityState.disabled).toBe(
      true,
    );
  });

  it('rejects an invalid address with the reason, and does not enable Save', async () => {
    const { storage } = await openSettings();
    await type('http://example.com');
    expect(
      screen.getByText(/Plain http is only allowed for localhost and private networks/),
    ).toBeTruthy();
    const save = screen.getByRole('button', { name: 'Save' });
    expect(save.props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(save);
    expect(storage.data.has(BASE_URL_KEY)).toBe(false);

    await type('');
    expect(screen.getByText('Enter a server address.')).toBeTruthy();
  });

  it('saves a valid address, normalized, and persists it', async () => {
    const { storage } = await openSettings();
    await type('  http://localhost:8099/  ');
    const save = screen.getByRole('button', { name: 'Save' });
    expect(save.props.accessibilityState.disabled).toBe(false);
    await fireEvent.press(save);

    await waitFor(() => expect(screen.getByText('Saved.')).toBeTruthy());
    expect(storage.data.get(BASE_URL_KEY)).toBe('http://localhost:8099');
    expect(field().props.value).toBe('http://localhost:8099');
    expect(screen.getByRole('button', { name: 'Save' }).props.accessibilityState.disabled).toBe(
      true,
    );
  });

  it('resets to the default address and forgets the saved one', async () => {
    const { storage } = await openSettings('http://localhost:8099');
    await fireEvent.press(screen.getByRole('button', { name: 'Reset to default' }));
    await waitFor(() => expect(field().props.value).toBe(DEFAULT));
    expect(storage.data.has(BASE_URL_KEY)).toBe(false);
  });

  it('reports the connection to the current server', async () => {
    await openSettings();
    await waitFor(() => expect(screen.getByText('Connected, server version fake')).toBeTruthy());
  });

  it('says when the server is not reachable and offers to check again', async () => {
    const api = createFakeApi({ health: new ApiError('network', 'down') });
    await renderApp({ api, initialUrl: '/settings' });
    await waitFor(() =>
      expect(screen.getByText('Not reachable: Cannot reach the server')).toBeTruthy(),
    );

    api.state.health = { status: 'UP', version: 'fake' };
    await fireEvent.press(screen.getByRole('button', { name: 'Check again' }));
    await waitFor(() => expect(screen.getByText('Connected, server version fake')).toBeTruthy());
    expect(api.callCount('health')).toBe(2);
  });
});
