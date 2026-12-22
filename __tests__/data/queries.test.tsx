import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useIsFocused } from 'expo-router';
import type { ReactNode } from 'react';
import { AppState } from 'react-native';

import { ApiError } from '@/data/errors';
import { createFakeApi, fixtures, type FakeApi } from '@/data/fake-api';
import { createQueryClient } from '@/data/query-client';
import {
  REFRESH_INTERVAL_MS,
  useDeviceQuery,
  useDevicesQuery,
  useInsightQuery,
  useReadingsQuery,
} from '@/data/queries';
import { ApiProvider } from '@/providers/api-provider';

// Only the focus hook is replaced. Everything else under test is the production code.
jest.mock('expo-router', () => ({ useIsFocused: jest.fn() }));
const mockIsFocused = useIsFocused as jest.Mock;

function makeWrapper(api: FakeApi) {
  const client = createQueryClient({ retry: false });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <ApiProvider api={api} scope="test">
        {children}
      </ApiProvider>
    </QueryClientProvider>
  );
  return { Wrapper, client };
}

/**
 * TanStack Query only re-renders a component for the result fields it read during render. A bare
 * `renderHook(() => useQuery(...))` reads none, so its `result.current` can stay stale after the
 * query settles. Spreading the result inside the hook reads every field, as a real screen does.
 */
const tracked = <T extends object>(query: T): T => ({ ...query });

const advance = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

beforeEach(() => {
  jest.useFakeTimers();
  mockIsFocused.mockReturnValue(true);
  (AppState as { currentState: string }).currentState = 'active';
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('data fetching through the fake client', () => {
  it('loads the device list', async () => {
    const api = createFakeApi();
    const { result } = await renderHook(() => tracked(useDevicesQuery()), {
      wrapper: makeWrapper(api).Wrapper,
    });
    expect(result.current.isPending).toBe(true);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.items).toHaveLength(4);
  });

  it('exposes an ApiError when the list fails, and recovers on refetch', async () => {
    const api = createFakeApi({ devices: new ApiError('network', 'down') });
    const { result } = await renderHook(() => tracked(useDevicesQuery()), {
      wrapper: makeWrapper(api).Wrapper,
    });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect((result.current.error as ApiError).kind).toBe('network');

    api.state.devices = fixtures.devices;
    await act(async () => void (await result.current.refetch()));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.items).toHaveLength(4);
  });

  it('shows the list row as placeholder while the device record loads', async () => {
    const api = createFakeApi();
    api.state.delayMs.device = 1000;
    const { Wrapper, client } = makeWrapper(api);
    client.setQueryData(['fleet', 'test', 'devices'], fixtures.devices);
    const { result } = await renderHook(() => tracked(useDeviceQuery('dev-002')), {
      wrapper: Wrapper,
    });
    expect(result.current.data?.name).toBe('Vaccine Fridge');
    expect(result.current.isPlaceholderData).toBe(true);
    await advance(1000);
    await waitFor(() => expect(result.current.isPlaceholderData).toBe(false));
  });

  it('loads the insight independently of the readings: a slow insight does not hold up the chart', async () => {
    const api = createFakeApi();
    api.state.delayMs.insight = 5000;
    const { result } = await renderHook(
      () => ({
        readings: tracked(useReadingsQuery('dev-002')),
        insight: tracked(useInsightQuery('dev-002')),
      }),
      { wrapper: makeWrapper(api).Wrapper },
    );
    await waitFor(() => expect(result.current.readings.isSuccess).toBe(true));
    expect(result.current.insight.isPending).toBe(true);
    await advance(5000);
    await waitFor(() => expect(result.current.insight.isSuccess).toBe(true));
    expect(result.current.insight.data?.source).toBe('rules');
  });

  it('asks for the last 60 minutes of readings', async () => {
    const api = createFakeApi();
    await renderHook(() => tracked(useReadingsQuery('dev-002')), {
      wrapper: makeWrapper(api).Wrapper,
    });
    await waitFor(() => expect(api.callCount('listReadings')).toBe(1));
    expect(api.calls.find((c) => c.method === 'listReadings')?.args).toEqual([
      'dev-002',
      { minutes: 60, limit: 60 },
    ]);
  });
});

describe('30 second refresh only while the screen is visible', () => {
  it('refetches every 30 seconds while focused and in the foreground', async () => {
    const api = createFakeApi();
    const { result } = await renderHook(() => tracked(useDevicesQuery()), {
      wrapper: makeWrapper(api).Wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.callCount('listDevices')).toBe(1);

    await advance(REFRESH_INTERVAL_MS);
    expect(api.callCount('listDevices')).toBe(2);
    await advance(REFRESH_INTERVAL_MS);
    expect(api.callCount('listDevices')).toBe(3);
  });

  it('does not refetch while the screen is not focused', async () => {
    const api = createFakeApi();
    const { result, rerender } = await renderHook(() => tracked(useDevicesQuery()), {
      wrapper: makeWrapper(api).Wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    mockIsFocused.mockReturnValue(false);
    await rerender({});
    await advance(5 * REFRESH_INTERVAL_MS);
    expect(api.callCount('listDevices')).toBe(1);
  });

  it('does not refetch while the app is in the background', async () => {
    const api = createFakeApi();
    const handlers: ((state: string) => void)[] = [];
    (AppState.addEventListener as jest.Mock).mockImplementation((_type, handler) => {
      handlers.push(handler);
      return { remove: jest.fn() };
    });
    const { result } = await renderHook(() => tracked(useDevicesQuery()), {
      wrapper: makeWrapper(api).Wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    (AppState as { currentState: string }).currentState = 'background';
    await act(async () => handlers.forEach((h) => h('background')));
    await advance(5 * REFRESH_INTERVAL_MS);
    expect(api.callCount('listDevices')).toBe(1);
  });

  it('refetches at once on return if the data went stale while hidden, not if it is fresh', async () => {
    const api = createFakeApi();
    const { result, rerender } = await renderHook(() => tracked(useDevicesQuery()), {
      wrapper: makeWrapper(api).Wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    // Hidden for 10 s: still fresh, so coming back does not hit the server.
    mockIsFocused.mockReturnValue(false);
    await rerender({});
    await advance(10_000);
    mockIsFocused.mockReturnValue(true);
    await rerender({});
    expect(api.callCount('listDevices')).toBe(1);

    // Hidden for 60 s: stale, so it refetches immediately on return.
    mockIsFocused.mockReturnValue(false);
    await rerender({});
    await advance(60_000);
    mockIsFocused.mockReturnValue(true);
    await rerender({});
    await waitFor(() => expect(api.callCount('listDevices')).toBe(2));
  });
});
