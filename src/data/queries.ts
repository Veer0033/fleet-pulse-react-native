import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useRefetchWhenVisibleAgain, useVisibleInterval } from '@/hooks/use-visibility';
import { useApi } from '@/providers/api-provider';
import { CHART_WINDOW_MINUTES, type Device, type DeviceList } from '@/domain/types';

/** Devices, device and readings refresh this often while their screen is visible. */
export const REFRESH_INTERVAL_MS = 30_000;
/** The insight may cost a model call on the server, so it refreshes less often. */
export const INSIGHT_REFRESH_INTERVAL_MS = 120_000;

export const queryKeys = {
  devices: (scope: string) => ['fleet', scope, 'devices'] as const,
  device: (scope: string, id: string) => ['fleet', scope, 'device', id] as const,
  readings: (scope: string, id: string, minutes: number) =>
    ['fleet', scope, 'readings', id, minutes] as const,
  insight: (scope: string, id: string) => ['fleet', scope, 'insight', id] as const,
};

export function useDevicesQuery() {
  const { api, scope } = useApi();
  const query = useQuery({
    queryKey: queryKeys.devices(scope),
    queryFn: ({ signal }) => api.listDevices(signal),
    refetchInterval: useVisibleInterval(REFRESH_INTERVAL_MS),
  });
  useRefetchWhenVisibleAgain(query.refetch, query.dataUpdatedAt, REFRESH_INTERVAL_MS);
  return query;
}

export function useDeviceQuery(id: string) {
  const { api, scope } = useApi();
  const client = useQueryClient();
  // Show the row the user tapped while the full record loads.
  const fromList: Device | undefined = client
    .getQueryData<DeviceList>(queryKeys.devices(scope))
    ?.items.find((d) => d.id === id);
  const query = useQuery({
    queryKey: queryKeys.device(scope, id),
    queryFn: ({ signal }) => api.getDevice(id, signal),
    placeholderData: fromList,
    refetchInterval: useVisibleInterval(REFRESH_INTERVAL_MS),
  });
  useRefetchWhenVisibleAgain(query.refetch, query.dataUpdatedAt, REFRESH_INTERVAL_MS);
  return query;
}

export function useReadingsQuery(id: string, minutes: number = CHART_WINDOW_MINUTES) {
  const { api, scope } = useApi();
  const query = useQuery({
    queryKey: queryKeys.readings(scope, id, minutes),
    queryFn: ({ signal }) => api.listReadings(id, { minutes, limit: minutes }, signal),
    refetchInterval: useVisibleInterval(REFRESH_INTERVAL_MS),
  });
  useRefetchWhenVisibleAgain(query.refetch, query.dataUpdatedAt, REFRESH_INTERVAL_MS);
  return query;
}

/** Independent of the chart: a slow or failing insight never blocks the readings. */
export function useInsightQuery(id: string) {
  const { api, scope } = useApi();
  const query = useQuery({
    queryKey: queryKeys.insight(scope, id),
    queryFn: ({ signal }) => api.getInsight(id, signal),
    refetchInterval: useVisibleInterval(INSIGHT_REFRESH_INTERVAL_MS),
  });
  useRefetchWhenVisibleAgain(query.refetch, query.dataUpdatedAt, INSIGHT_REFRESH_INTERVAL_MS);
  return query;
}

/** Reachability of the saved server address, shown in Settings. Not polled, never retried. */
export function useHealthQuery() {
  const { api, scope } = useApi();
  return useQuery({
    queryKey: ['fleet', scope, 'health'] as const,
    queryFn: ({ signal }) => api.health(signal),
    retry: false,
  });
}
