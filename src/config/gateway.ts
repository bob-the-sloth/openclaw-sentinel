// OpenClaw Gateway Configuration
// WebSocket connection settings for real-time updates

export const GATEWAY_CONFIG = {
  url: 'ws://127.0.0.1:18789',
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
} as const;

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'reconnecting';

export interface ConnectionInfo {
  status: ConnectionStatus;
  reconnectAttempts: number;
  lastConnected: Date | null;
  messagesReceived: number;
  lastError: string | null;
  isDemoMode: boolean;
}
