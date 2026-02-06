import type { OpenClawClient } from "./client";
import type { GatewayMethod } from "./protocol";

export type RpcErrorKind =
  | "method_not_found"
  | "missing_scope"
  | "auth"
  | "timeout"
  | "origin_not_allowed"
  | "not_connected"
  | "other";

export interface RpcErrorDetails {
  kind: RpcErrorKind;
  message: string;
  hint: string;
}

export interface RpcCallAttempt {
  method: GatewayMethod;
  params?: Record<string, unknown>;
}

export function classifyRpcError(error: unknown): RpcErrorDetails {
  const message = error instanceof Error ? error.message : String(error);
  const lower = message.toLowerCase();

  if (
    lower.includes("method_not_found") ||
    lower.includes("method not found") ||
    lower.includes("unknown method") ||
    lower.includes("unsupported method")
  ) {
    return {
      kind: "method_not_found",
      message,
      hint: "Gateway and UI may be on different versions",
    };
  }
  if (lower.includes("missing scope")) {
    return {
      kind: "missing_scope",
      message,
      hint: "Approve required operator scopes for this device",
    };
  }
  if (lower.includes("unauthorized") || lower.includes("token")) {
    return {
      kind: "auth",
      message,
      hint: "Verify gateway auth token/password",
    };
  }
  if (lower.includes("timeout") || lower.includes("timed out")) {
    return {
      kind: "timeout",
      message,
      hint: "Gateway is slow or unreachable",
    };
  }
  if (lower.includes("origin not allowed")) {
    return {
      kind: "origin_not_allowed",
      message,
      hint: "Allow this Control UI origin in gateway settings",
    };
  }
  if (lower.includes("not connected")) {
    return {
      kind: "not_connected",
      message,
      hint: "Connect to gateway before calling this action",
    };
  }
  return {
    kind: "other",
    message,
    hint: "Check gateway logs and retry",
  };
}

export async function callWithFallback(
  client: OpenClawClient,
  attempts: RpcCallAttempt[],
  options?: { idempotencyKey?: string },
) {
  let lastError: unknown = new Error("No attempts supplied");
  for (let i = 0; i < attempts.length; i += 1) {
    const attempt = attempts[i];
    try {
      const payload = await client.call(attempt.method, attempt.params, {
        idempotencyKey: options?.idempotencyKey,
      });
      return {
        payload,
        method: attempt.method,
        usedFallback: i > 0,
      };
    } catch (error) {
      lastError = error;
      const details = classifyRpcError(error);
      if (details.kind !== "method_not_found" || i === attempts.length - 1) {
        throw error;
      }
    }
  }
  throw lastError;
}

export async function safeCall<T = unknown>(
  client: OpenClawClient,
  method: GatewayMethod,
  params?: Record<string, unknown>,
): Promise<{ ok: true; payload: T } | { ok: false; error: RpcErrorDetails }> {
  try {
    const payload = (await client.call(method, params)) as T;
    return { ok: true, payload };
  } catch (error) {
    return { ok: false, error: classifyRpcError(error) };
  }
}
