import { createContext, useContext, type ReactNode } from 'react';

type Clock = () => number;

const ClockContext = createContext<Clock>(Date.now);

/** Lets tests pin "now" so relative times are deterministic. The app uses the system clock. */
export function ClockProvider({ now, children }: { now: Clock; children: ReactNode }) {
  return <ClockContext.Provider value={now}>{children}</ClockContext.Provider>;
}

export function useNow(): number {
  return useContext(ClockContext)();
}
