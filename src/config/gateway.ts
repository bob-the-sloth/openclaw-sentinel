// OpenClaw Gateway Configuration
// WebSocket connection settings for real-time updates

export interface GatewayClientMetadata {
  id: string;
  instanceId: string;
  version: string;
  platform: string;
  mode: string;
  displayName?: string;
}

export interface GatewaySettings {
  url: string;
  token?: string;
  password?: string;
  deviceToken?: string;
  scopes?: string[];
  client: GatewayClientMetadata;
  reconnect: {
    maxAttempts: number;
    baseDelay: number;
    maxDelay: number;
    backoffMultiplier: number;
  };
  heartbeat: {
    interval: number;
    timeout: number;
  };
}

const defaultInstanceId =
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `instance-${Date.now()}`;

const defaultPlatform =
  typeof navigator !== "undefined" ? navigator.platform : "web";

export const GATEWAY_DEFAULTS: GatewaySettings = {
  url: import.meta.env.VITE_GATEWAY_URL || "ws://127.0.0.1:18789",
  token: import.meta.env.VITE_GATEWAY_TOKEN || "",
  password: "",
  deviceToken: "",
  scopes: ["operator.read", "operator.write", "operator.approvals"],
  client: {
    id: "openclaw-control-ui",
    instanceId: defaultInstanceId,
    version: "0.1.0",
    platform: defaultPlatform,
    mode: "ui",
    displayName: "OpenClaw Control",
  },
  reconnect: {
    maxAttempts: 5,
    baseDelay: 1000,
    maxDelay: 30000,
    backoffMultiplier: 2,
  },
  heartbeat: {
    interval: 30000,
    timeout: 5000,
  },
};

// Keep GATEWAY_CONFIG as alias for backwards compatibility
export const GATEWAY_CONFIG = GATEWAY_DEFAULTS;

export const SETTINGS_STORAGE_KEY = "openclaw.control.settings.v1";
export const LEGACY_SETTINGS_STORAGE_KEY = "openclaw-gateway-settings";

export type ConnectionStatus =
  | "connecting"
  | "connected"
  | "disconnected"
  | "reconnecting";

export interface ConnectionInfo {
  status: ConnectionStatus;
  reconnectAttempts: number;
  lastConnected: Date | null;
  messagesReceived: number;
  lastError: string | null;
  isDemoMode: boolean;
  devicePaired: boolean;
  policyTickIntervalMs: number | null;
  approvalsListSupported: boolean | null;
  lastRefreshWarnings: string[];
}

// Validation rules for settings
export const VALIDATION_RULES = {
  url: /^wss?:\/\/.+/,
  reconnect: {
    maxAttempts: { min: 1, max: 10 },
    baseDelay: { min: 500, max: 5000 },
    maxDelay: { min: 5000, max: 60000 },
    backoffMultiplier: { min: 1.5, max: 3 },
  },
  heartbeat: {
    interval: { min: 10000, max: 120000 },
    timeout: { min: 1000, max: 30000 },
  },
} as const;
