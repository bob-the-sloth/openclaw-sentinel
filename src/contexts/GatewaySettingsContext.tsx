/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  type ReactNode,
} from "react";
import {
  GATEWAY_DEFAULTS,
  SETTINGS_STORAGE_KEY,
  LEGACY_SETTINGS_STORAGE_KEY,
  type GatewaySettings,
} from "@/config/gateway";
import {
  requiresConnectionConfirmation,
  isValidGatewayUrl,
} from "@/lib/urlValidation";
import {
  ExternalGatewayConfirmDialog,
  type PendingGatewayConnection,
} from "@/components/settings/ExternalGatewayConfirmDialog";

interface GatewaySettingsContextValue {
  settings: GatewaySettings;
  updateSettings: (partial: Partial<GatewaySettings>) => void;
  resetToDefaults: () => void;
  isModified: boolean;
}

const GatewaySettingsContext =
  createContext<GatewaySettingsContextValue | null>(null);

function parseStoredSettings(raw: string): GatewaySettings | null {
  try {
    const parsed = JSON.parse(raw);
    const result = {
      url: parsed.url ?? GATEWAY_DEFAULTS.url,
      token: parsed.token ?? GATEWAY_DEFAULTS.token,
      password: "",
      deviceToken: parsed.deviceToken ?? GATEWAY_DEFAULTS.deviceToken,
      scopes: parsed.scopes ?? GATEWAY_DEFAULTS.scopes,
      client: {
        // Always use current defaults for system constants (id, mode, version, platform)
        // These should not be overridden by localStorage
        ...GATEWAY_DEFAULTS.client,
        // Only preserve user-customizable fields
        displayName:
          parsed.client?.displayName ?? GATEWAY_DEFAULTS.client.displayName,
      },
      reconnect: {
        ...GATEWAY_DEFAULTS.reconnect,
        ...parsed.reconnect,
      },
      heartbeat: {
        ...GATEWAY_DEFAULTS.heartbeat,
        ...parsed.heartbeat,
      },
    };
    return result;
  } catch (error) {
    console.warn("[GatewaySettings] Failed to parse settings:", error);
    return null;
  }
}

function loadSettingsFromStorage(): GatewaySettings {
  try {
    const stored = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (stored) {
      const parsed = parseStoredSettings(stored);
      if (parsed) return parsed;
    }

    const legacyStored = localStorage.getItem(LEGACY_SETTINGS_STORAGE_KEY);
    if (legacyStored) {
      const parsed = parseStoredSettings(legacyStored);
      if (parsed) {
        saveSettingsToStorage(parsed);
        return parsed;
      }
    }
  } catch (error) {
    console.warn("[GatewaySettings] Failed to load from localStorage:", error);
  }
  return GATEWAY_DEFAULTS;
}

function saveSettingsToStorage(settings: GatewaySettings): void {
  try {
    const persisted: GatewaySettings = {
      ...settings,
      password: "",
    };
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(persisted));
  } catch (error) {
    console.warn("[GatewaySettings] Failed to save to localStorage:", error);
  }
}

function areSettingsEqual(a: GatewaySettings, b: GatewaySettings): boolean {
  return (
    a.url === b.url &&
    a.token === b.token &&
    a.deviceToken === b.deviceToken &&
    JSON.stringify(a.scopes ?? []) === JSON.stringify(b.scopes ?? []) &&
    a.client.id === b.client.id &&
    a.client.instanceId === b.client.instanceId &&
    a.client.version === b.client.version &&
    a.client.platform === b.client.platform &&
    a.client.mode === b.client.mode &&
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

export function GatewaySettingsProvider({
  children,
}: GatewaySettingsProviderProps) {
  const [settings, setSettings] = useState<GatewaySettings>(() =>
    loadSettingsFromStorage(),
  );
  const [pendingConnection, setPendingConnection] =
    useState<PendingGatewayConnection | null>(null);

  // Handle URL query parameters for gateway connection
  // CVE-2026-25253 fix: Require user confirmation for external URLs
  useEffect(() => {
    if (window.top !== window.self) return;

    const params = new URLSearchParams(window.location.search);
    const gatewayUrl = params.get("gatewayUrl");
    const token = params.get("token");
    const deviceToken = params.get("deviceToken");
    const scopesParam = params.get("scopes");

    // Clean up URL parameters regardless of whether we apply them
    if (gatewayUrl || token || deviceToken || scopesParam) {
      const nextParams = new URLSearchParams(window.location.search);
      nextParams.delete("gatewayUrl");
      nextParams.delete("token");
      nextParams.delete("deviceToken");
      nextParams.delete("scopes");
      const nextSearch = nextParams.toString();
      const nextUrl = nextSearch
        ? `${window.location.pathname}?${nextSearch}`
        : window.location.pathname;
      window.history.replaceState({}, "", nextUrl);
    }

    // If no gatewayUrl in params, only apply token/deviceToken/scopes to current settings
    if (!gatewayUrl) {
      if (token || deviceToken || scopesParam) {
        setSettings((prev) => {
          const updated = {
            ...prev,
            token: token ?? prev.token,
            deviceToken: deviceToken ?? prev.deviceToken,
            scopes: scopesParam
              ? scopesParam.split(",").map((s) => s.trim())
              : prev.scopes,
          };
          saveSettingsToStorage(updated);
          return updated;
        });
      }
      return;
    }

    // Validate URL format
    if (!isValidGatewayUrl(gatewayUrl)) {
      console.warn(
        "[GatewaySettings] Invalid gateway URL format:",
        gatewayUrl
      );
      return;
    }

    // Check if this URL requires confirmation
    if (requiresConnectionConfirmation(gatewayUrl)) {
      // Show confirmation dialog for external URLs
      setPendingConnection({
        url: gatewayUrl,
        token: token ?? undefined,
        deviceToken: deviceToken ?? undefined,
        scopes: scopesParam
          ? scopesParam.split(",").map((s) => s.trim())
          : undefined,
        source: "query-param",
      });
      return;
    }

    // Local URL - safe to auto-connect
    setSettings((prev) => {
      const updated = {
        ...prev,
        url: gatewayUrl,
        token: token ?? prev.token,
        deviceToken: deviceToken ?? prev.deviceToken,
        scopes: scopesParam
          ? scopesParam.split(",").map((s) => s.trim())
          : prev.scopes,
      };
      saveSettingsToStorage(updated);
      return updated;
    });
  }, []);

  const handleConfirmExternalConnection = useCallback(
    (saveToStorage: boolean) => {
      if (!pendingConnection) return;

      setSettings((prev) => {
        const updated = {
          ...prev,
          url: pendingConnection.url,
          token: pendingConnection.token ?? prev.token,
          deviceToken: pendingConnection.deviceToken ?? prev.deviceToken,
          scopes: pendingConnection.scopes ?? prev.scopes,
        };
        if (saveToStorage) {
          saveSettingsToStorage(updated);
        }
        return updated;
      });
      setPendingConnection(null);
    },
    [pendingConnection]
  );

  const handleCancelExternalConnection = useCallback(() => {
    console.log(
      "[GatewaySettings] User rejected external gateway connection:",
      pendingConnection?.url
    );
    setPendingConnection(null);
  }, [pendingConnection?.url]);

  const updateSettings = useCallback((partial: Partial<GatewaySettings>) => {
    setSettings((prev) => {
      const updated = {
        ...prev,
        ...partial,
        token: partial.token ?? prev.token,
        password: partial.password ?? prev.password,
        deviceToken: partial.deviceToken ?? prev.deviceToken,
        scopes: partial.scopes ?? prev.scopes,
        client: {
          ...prev.client,
          ...(partial.client ?? {}),
        },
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

  const isModified = useMemo(
    () => !areSettingsEqual(settings, GATEWAY_DEFAULTS),
    [settings],
  );

  const value = useMemo(
    () => ({
      settings,
      updateSettings,
      resetToDefaults,
      isModified,
    }),
    [settings, updateSettings, resetToDefaults, isModified],
  );

  return (
    <GatewaySettingsContext.Provider value={value}>
      {children}
      <ExternalGatewayConfirmDialog
        pending={pendingConnection}
        onConfirm={handleConfirmExternalConnection}
        onCancel={handleCancelExternalConnection}
      />
    </GatewaySettingsContext.Provider>
  );
}

export function useGatewaySettings(): GatewaySettingsContextValue {
  const context = useContext(GatewaySettingsContext);
  if (!context) {
    throw new Error(
      "useGatewaySettings must be used within a GatewaySettingsProvider",
    );
  }
  return context;
}
