import { QueryClient } from '@tanstack/react-query';

import { shouldRetry } from './errors';

export function createQueryClient(overrides: { retry?: boolean } = {}): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: overrides.retry === false ? false : (count, error) => shouldRetry(count, error),
        retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 5000),
        // Data younger than this is not refetched on mount or on returning to the app.
        staleTime: 10_000,
        gcTime: 5 * 60_000,
      },
    },
  });
}
