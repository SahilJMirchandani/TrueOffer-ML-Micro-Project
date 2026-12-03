import React, { createContext, useContext } from 'react';
import { getHealth } from './api';
import { usePolling } from './usePolling';

const HealthContext = createContext(null);

/** Polls /api/health every 8 seconds so every page shows the live status of the system. */
export function HealthProvider({ children }) {
  const poll = usePolling(getHealth, 8000);
  return <HealthContext.Provider value={poll}>{children}</HealthContext.Provider>;
}

export const useHealth = () => useContext(HealthContext);
