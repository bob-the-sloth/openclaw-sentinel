import { z } from "zod";

export const PROTOCOL_VERSION = 3;

export type GatewayRequest = {
  type: "req";
  id: string;
  method: string;
  params?: Record<string, unknown>;
  idempotencyKey?: string;
};

export type GatewayResponse = {
  type: "res";
  id: string;
  ok: boolean;
  payload?: unknown;
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
};

export type GatewayEvent = {
  type: "event";
  event: string;
  payload?: unknown;
  seq?: number;
  stateVersion?: Record<string, number>;
};

export type GatewayFrame = GatewayRequest | GatewayResponse | GatewayEvent;

export const gatewayFrameSchema = z.union([
  z.object({
    type: z.literal("req"),
    id: z.string(),
    method: z.string(),
    params: z.record(z.unknown()).optional(),
    idempotencyKey: z.string().optional(),
  }),
  z.object({
    type: z.literal("res"),
    id: z.string(),
    ok: z.boolean(),
    payload: z.unknown().optional(),
    error: z
      .object({
        code: z.string().optional(),
        message: z.string().optional(),
        details: z.unknown().optional(),
      })
      .optional(),
  }),
  z.object({
    type: z.literal("event"),
    event: z.string(),
    payload: z.unknown().optional(),
    seq: z.number().optional(),
    stateVersion: z.record(z.number()).optional(),
  }),
]);

export const connectChallengeSchema = z.object({
  nonce: z.string(),
  ts: z.number().optional(),
});

export type ConnectChallenge = z.infer<typeof connectChallengeSchema>;

export const helloOkSchema = z
  .object({
    type: z.literal("hello-ok").optional(),
    protocol: z.number().optional(),
    server: z
      .object({
        id: z.string().optional(),
        name: z.string().optional(),
        version: z.string().optional(),
        startedAt: z.number().optional(),
      })
      .optional(),
    auth: z
      .object({
        deviceToken: z.string().optional(),
        token: z.string().optional(),
        role: z.string().optional(),
        scopes: z.array(z.string()).optional(),
      })
      .optional(),
    snapshot: z
      .object({
        presence: z.array(z.unknown()).optional(),
        health: z.unknown().optional(),
        stateVersion: z.record(z.number()).optional(),
        uptimeMs: z.number().optional(),
      })
      .optional(),
    stateVersion: z.record(z.number()).optional(),
    policy: z
      .object({
        tickIntervalMs: z.number().optional(),
        maxPayloadBytes: z.number().optional(),
        maxBufferedBytes: z.number().optional(),
      })
      .optional(),
    uptimeMs: z.number().optional(),
  })
  .passthrough();

export type HelloOk = z.infer<typeof helloOkSchema>;

export type KnownGatewayMethod =
  | "connect"
  | "health"
  | "system-presence"
  | "status"
  | "models.list"
  | "agents.list"
  | "agents.invoke"
  | "sessions.list"
  | "sessions.patch"
  | "sessions.get"
  | "sessions.delete"
  | "channels.status"
  | "channels.open"
  | "channels.close"
  | "channels.send"
  | "channels.read"
  | "channels.history"
  | "channels.config.get"
  | "channels.config.patch"
  | "web.login.start"
  | "web.login.status"
  | "web.login.abort"
  | "skills.status"
  | "skills.list"
  | "skills.update"
  | "skills.install"
  | "skills.toggle"
  | "cron.list"
  | "cron.create"
  | "cron.update"
  | "cron.delete"
  | "cron.toggle"
  | "cron.run"
  | "config.get"
  | "config.set"
  | "config.patch"
  | "config.schema"
  | "config.apply"
  | "logs.tail"
  | "logs.stop"
  | "update.run"
  | "node.list"
  | "node.describe"
  | "node.invoke"
  | "node.pair"
  | "node.pair.abort"
  | "node.pair.wait"
  | "chat.history"
  | "chat.send"
  | "chat.abort"
  | "chat.inject"
  | "send"
  | "agent"
  | "exec.approvals.get"
  | "exec.approvals.list"
  | "exec.approval.resolve"
  | "exec.approvals.policy.get"
  | "exec.approvals.policy.set"
  | "exec.approvals.allowlist.get"
  | "exec.approvals.allowlist.set"
  | "rpc.call";

export type GatewayMethod = KnownGatewayMethod | (string & {});

export type GatewayEventName =
  | "connect.challenge"
  | "hello-ok"
  | "tick"
  | "health"
  | "presence"
  | "chat"
  | "agent"
  | "channels"
  | "cron"
  | "logs.line"
  | "logs.end"
  | "update.progress"
  | "update.done"
  | "session.patch"
  | "node.status"
  | "config.applied"
  | "session.start"
  | "session.end"
  | "skill.updated"
  | "exec.approval.requested"
  | "exec.approval.resolved"
  | "shutdown"
  | "error"
  | "warn";

export interface ConnectParams {
  role: "operator" | "agent" | "node";
  scopes?: string[];
  auth?: {
    token?: string;
    password?: string;
  };
  caps?: string[];
  commands?: string[]; // optional client-advertised command aliases
  permissions?: Record<string, unknown>;
  device?: {
    id: string;
    name?: string;
    publicKey?: string;
    signature?: string;
    signedAt?: number;
    nonce?: string;
  };
  client?: {
    id: string;
    instanceId: string;
    version: string;
    platform: string;
    mode: string;
    displayName?: string;
  };
  minProtocol?: number;
  maxProtocol?: number;
  locale?: string;
  userAgent?: string;
  [key: string]: unknown; // Allow additional properties for type compatibility
}
