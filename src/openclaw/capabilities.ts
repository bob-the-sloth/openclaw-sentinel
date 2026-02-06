import type { HelloOk, GatewayMethod } from "./protocol";

type SupportStatus = "supported" | "unsupported" | "unknown";

export interface MethodSupport {
  status: SupportStatus;
  reason?: string;
}

export interface GatewayCapabilities {
  protocol: number;
  methods: Record<string, MethodSupport>;
  events: Record<string, MethodSupport>;
  scopes: string[];
}

const FALLBACK_ALIASES: Record<string, string[]> = {
  "skills.status": ["skills.list"],
  "skills.update": ["skills.toggle"],
  "exec.approvals.list": ["exec.approvals.get"],
  "channels.config.patch": ["config.patch"],
};

export function createUnknownCapabilities(
  protocol = 3,
): GatewayCapabilities {
  return {
    protocol,
    methods: {},
    events: {},
    scopes: [],
  };
}

function readList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function markSupported(map: Record<string, MethodSupport>, name: string) {
  map[name] = { status: "supported" };
}

export function deriveCapabilitiesFromHello(
  payload: unknown,
): GatewayCapabilities {
  const hello = payload as HelloOk & {
    capabilities?: {
      methods?: string[];
      events?: string[];
    };
    methods?: string[];
    events?: string[];
  };

  const protocol = typeof hello?.protocol === "number" ? hello.protocol : 3;
  const caps = createUnknownCapabilities(protocol);
  caps.scopes = hello?.auth?.scopes ?? [];

  const methodNames = new Set<string>([
    ...readList(hello?.capabilities?.methods),
    ...readList(hello?.methods),
  ]);
  const eventNames = new Set<string>([
    ...readList(hello?.capabilities?.events),
    ...readList(hello?.events),
  ]);

  methodNames.forEach((name) => markSupported(caps.methods, name));
  eventNames.forEach((name) => markSupported(caps.events, name));

  return caps;
}

export function isMethodSupported(
  caps: GatewayCapabilities | null | undefined,
  method: GatewayMethod,
): MethodSupport {
  if (!caps) return { status: "unknown" };

  const direct = caps.methods[method];
  if (direct?.status === "supported") return direct;

  const aliases = FALLBACK_ALIASES[method] ?? [];
  for (const alias of aliases) {
    const aliasSupport = caps.methods[alias];
    if (aliasSupport?.status === "supported") {
      return {
        status: "supported",
        reason: `Using fallback method ${alias}`,
      };
    }
  }

  // When the gateway doesn't advertise methods, we treat as unknown and allow.
  if (Object.keys(caps.methods).length === 0) return { status: "unknown" };

  return {
    status: "unsupported",
    reason: `Gateway does not advertise method "${method}"`,
  };
}

export function requiredScopesForMethod(method: GatewayMethod): string[] {
  const scopeMap: Record<string, string[]> = {
    "exec.approval.resolve": ["operator.approvals"],
    "exec.approvals.policy.set": ["operator.approvals"],
    "exec.approvals.allowlist.set": ["operator.approvals"],
    "config.set": ["operator.write"],
    "config.patch": ["operator.write"],
    "config.apply": ["operator.write"],
    "update.run": ["operator.write"],
    "sessions.patch": ["operator.write"],
    "sessions.delete": ["operator.write"],
    "chat.inject": ["operator.write"],
    "chat.abort": ["operator.write"],
  };

  return scopeMap[method] ?? ["operator.read"];
}

export function hasRequiredScopes(
  caps: GatewayCapabilities | null | undefined,
  method: GatewayMethod,
): boolean {
  if (!caps) return false;
  const required = requiredScopesForMethod(method);
  return required.every((scope) => caps.scopes.includes(scope));
}
