import { useCallback, useState } from 'react';

/**
 * State for a RefreshControl. It tracks only user-initiated refreshes, so the 30 second
 * background refetch does not make the spinner flicker.
 */
export function usePullToRefresh(refetchAll: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetchAll();
    } finally {
      setRefreshing(false);
    }
  }, [refetchAll]);
  return { refreshing, onRefresh };
}
