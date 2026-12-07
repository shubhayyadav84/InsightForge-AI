"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  BackendWakeState,
  ensureBackendReady,
  getBackendStatus,
  subscribeBackendStatus,
} from "@/lib/apiClient";

interface BackendStatusContextValue {
  status: BackendWakeState;
  retryWakeUp: () => Promise<boolean>;
}

const BackendStatusContext = createContext<BackendStatusContextValue>({
  status: "waking",
  retryWakeUp: () => ensureBackendReady(120_000, true),
});

/**
 * Triggers silent background Render backend wake-up on app mount
 * without blocking, hiding, or delaying any frontend UI.
 */
export function BackendStatusProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [status, setStatus] = useState<BackendWakeState>(() =>
    getBackendStatus()
  );

  useEffect(() => {
    const unsubscribe = subscribeBackendStatus(setStatus);
    void ensureBackendReady(120_000);
    return unsubscribe;
  }, []);

  const retryWakeUp = () => ensureBackendReady(120_000, true);

  return (
    <BackendStatusContext.Provider value={{ status, retryWakeUp }}>
      {children}
    </BackendStatusContext.Provider>
  );
}

export function useBackendStatus() {
  return useContext(BackendStatusContext);
}
