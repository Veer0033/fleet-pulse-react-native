import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

function subscribe(onChange: () => void): () => void {
  const subscription = AppState.addEventListener('change', onChange);
  return () => subscription.remove();
}

// RN types `currentState` as a loose string that can be null before the first event.
function currentStatus(): AppStateStatus {
  const state = AppState.currentState;
  return state === 'background' || state === 'inactive' || state === 'extension' ? state : 'active';
}

export function useAppState(): AppStateStatus {
  return useSyncExternalStore(subscribe, currentStatus, () => 'active' as const);
}

/** True while this screen is the focused one and the app is in the foreground. */
export function useIsVisible(): boolean {
  const focused = useIsFocused();
  const appState = useAppState();
  return focused && appState === 'active';
}

/** `intervalMs` while visible, `false` otherwise: the value TanStack Query's `refetchInterval` takes. */
export function useVisibleInterval(intervalMs: number): number | false {
  return useIsVisible() ? intervalMs : false;
}

/**
 * When the screen becomes visible again, refetch if the data is older than `maxAgeMs`.
 * The interval alone would leave stale data on screen for up to a full period after returning.
 */
export function useRefetchWhenVisibleAgain(
  refetch: () => unknown,
  dataUpdatedAt: number,
  maxAgeMs: number,
  now: () => number = Date.now,
): void {
  const visible = useIsVisible();
  const wasVisible = useRef(visible);
  useEffect(() => {
    if (visible && !wasVisible.current && now() - dataUpdatedAt > maxAgeMs) {
      void refetch();
    }
    wasVisible.current = visible;
  }, [visible, refetch, dataUpdatedAt, maxAgeMs, now]);
}
