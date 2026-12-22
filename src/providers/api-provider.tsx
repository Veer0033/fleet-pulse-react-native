import { createContext, useContext, type ReactNode } from 'react';

import type { FleetApi } from '@/data/api';

interface ApiContextValue {
  api: FleetApi;
  /**
   * Identifies the data source. It is part of every query key, so changing the server address
   * in Settings never shows one server's cached data under another.
   */
  scope: string;
}

const ApiContext = createContext<ApiContextValue | null>(null);

export function ApiProvider({ api, scope, children }: ApiContextValue & { children: ReactNode }) {
  return <ApiContext.Provider value={{ api, scope }}>{children}</ApiContext.Provider>;
}

export function useApi(): ApiContextValue {
  const value = useContext(ApiContext);
  if (!value) throw new Error('useApi must be used inside an ApiProvider');
  return value;
}
