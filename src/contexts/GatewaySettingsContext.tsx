import { createContext, useContext, useState, useEffect, useCallback, useMemo, type ReactNode } from 'react';
import { GATEWAY_DEFAULTS, SETTINGS_STORAGE_KEY, type GatewaySettings } from '@/config/gateway';

interface GatewaySettingsContextValue {
  settings: GatewaySettings;
  updateSettings: (partial: Partial<GatewaySettings>) => void;
  resetToDefaults: () => void;
  isModified: boolean;
}

const GatewaySettingsContext = createContext<GatewaySettingsContextValue | null>(null);

function loadSettingsFromStorage(): GatewaySettings {
  try {
    const stored = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      // Merge with defaults to handle any missing fields
      return {
        url: parsed.url ?? GATEWAY_DEFAULTS.url,
        reconnect: {
          ...GATEWAY_DEFAULTS.reconnect,
          ...parsed.reconnect,
        },
        heartbeat: {
          ...GATEWAY_DEFAULTS.heartbeat,
          ...parsed.heartbeat,
        },
      };
    }
  } catch (error) {
    console.warn('[GatewaySettings] Failed to load from localStorage:', error);
  }
  return GATEWAY_DEFAULTS;
}

function saveSettingsToStorage(settings: GatewaySettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch (error) {
    console.warn('[GatewaySettings] Failed to save to localStorage:', error);
  }
}

function areSettingsEqual(a: GatewaySettings, b: GatewaySettings): boolean {
  return (
    a.url === b.url &&
    a.reconnect.maxAttempts === b.reconnect.maxAttempts &&
    a.reconnect.baseDelay === b.reconnect.baseDelay &&
    a.reconnect.maxDelay === b.reconnect.maxDelay &&
    a.reconnect.backoffMultiplier === b.reconnect.backoffMultiplier &&
    a.heartbeat.interval === b.heartbeat.interval &&
    a.heartbeat.timeout === b.heartbeat.timeout
  );
}

interface GatewaySettingsProviderProps {
  children: ReactNode;
}

export function GatewaySettingsProvider({ children }: GatewaySettingsProviderProps) {
  const [settings, setSettings] = useState<GatewaySettings>(() => loadSettingsFromStorage());

  const updateSettings = useCallback((partial: Partial<GatewaySettings>) => {
    setSettings(prev => {
      const updated = {
        ...prev,
        ...partial,
        reconnect: {
          ...prev.reconnect,
          ...(partial.reconnect ?? {}),
        },
        heartbeat: {
          ...prev.heartbeat,
          ...(partial.heartbeat ?? {}),
        },
      };
      saveSettingsToStorage(updated);
      return updated;
    });
  }, []);

  const resetToDefaults = useCallback(() => {
    setSettings(GATEWAY_DEFAULTS);
    saveSettingsToStorage(GATEWAY_DEFAULTS);
  }, []);

  const isModified = useMemo(() => !areSettingsEqual(settings, GATEWAY_DEFAULTS), [settings]);

  const value = useMemo(() => ({
    settings,
    updateSettings,
    resetToDefaults,
    isModified,
  }), [settings, updateSettings, resetToDefaults, isModified]);

  return (
    <GatewaySettingsContext.Provider value={value}>
      {children}
    </GatewaySettingsContext.Provider>
  );
}

export function useGatewaySettings(): GatewaySettingsContextValue {
  const context = useContext(GatewaySettingsContext);
  if (!context) {
    throw new Error('useGatewaySettings must be used within a GatewaySettingsProvider');
  }
  return context;
}
