/**
 * SSE connection context.
 * Provides a single boolean — `connected` — that all polling hooks read to
 * decide whether to slow down (SSE is delivering updates) or run at their
 * original interval (SSE is unavailable, fall back to polling).
 */
import { createContext, useContext, useState, type ReactNode } from 'react';

interface SSEContextValue {
  connected: boolean;
  setConnected: (v: boolean) => void;
}

const SSEContext = createContext<SSEContextValue>({
  connected: false,
  setConnected: () => undefined,
});

export function useSSEContext(): SSEContextValue {
  return useContext(SSEContext);
}

export function SSEProvider({ children }: { children: ReactNode }) {
  const [connected, setConnected] = useState(false);
  return (
    <SSEContext.Provider value={{ connected, setConnected }}>
      {children}
    </SSEContext.Provider>
  );
}
