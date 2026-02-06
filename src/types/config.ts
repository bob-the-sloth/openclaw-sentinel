export interface GatewayConfigState {
  value: Record<string, unknown>;
  schema?: Record<string, unknown>;
  baseHash?: string;
  pendingPatch?: Record<string, unknown>;
  lastAppliedAt?: string;
}

export interface ConfigApplyResult {
  ok: boolean;
  restartRequired?: boolean;
  message?: string;
}
