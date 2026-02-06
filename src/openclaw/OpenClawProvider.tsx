/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext } from 'react';
import { useOpenClawClient, type OpenClawActions } from '@/hooks/useOpenClawClient';

const OpenClawClientContext = createContext<OpenClawActions | null>(null);

export function OpenClawProvider({ children }: { children: React.ReactNode }) {
  const actions = useOpenClawClient();
  return <OpenClawClientContext.Provider value={actions}>{children}</OpenClawClientContext.Provider>;
}

export function useOpenClawActions(): OpenClawActions {
  const context = useContext(OpenClawClientContext);
  if (!context) {
    throw new Error('useOpenClawActions must be used within OpenClawProvider');
  }
  return context;
}
