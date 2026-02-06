import type {
  Agent,
  AgentRole,
  ActivityEvent,
  ToolCall,
  Session,
  SessionOrigin,
  Skill,
  SkillCategory,
  SkillRequirement,
  Task,
  TaskStatus,
  SystemStatus,
  TranscriptMessage,
  NodeInfo,
  ExecApproval,
} from "@/types/openclaw";
import type { GatewayEvent } from "./protocol";

type JsonRecord = Record<string, unknown>;

export function mapRoleString(role: unknown): AgentRole {
  if (typeof role !== "string") return "SPC";
  switch (role.toLowerCase()) {
    case "lead":
    case "leader":
    case "coordinator":
      return "LEAD";
    case "specialist":
    case "spc":
      return "SPC";
    case "integrator":
    case "int":
      return "INT";
    case "ops":
    case "operations":
    case "operator":
      return "OPS";
    case "cmd":
    case "commander":
      return "CMD";
    case "rsc":
    case "researcher":
    case "research":
      return "RSC";
    default:
      return "SPC";
  }
}

export function extractAgentIdFromKey(key: string): string | null {
  const match = key.match(/^agent:([^:]+):/);
  return match?.[1] ?? null;
}

function ensureDate(value: unknown): Date {
  if (value instanceof Date) return value;
  if (typeof value === "string" || typeof value === "number") {
    const date = new Date(value);
    if (!Number.isNaN(date.valueOf())) return date;
  }
  return new Date();
}

const KNOWN_ORIGINS: ReadonlySet<string> = new Set<SessionOrigin>([
  "cli",
  "api",
  "web",
  "mcp",
]);

function validateOrigin(value: unknown): SessionOrigin | undefined {
  if (typeof value === "string" && KNOWN_ORIGINS.has(value)) {
    return value as SessionOrigin;
  }
  return undefined;
}

function deriveAgentStatus(payload: JsonRecord, existing?: Agent): Agent["status"] {
  const candidate = payload?.status ?? existing?.status;
  if (
    candidate === "WORKING" ||
    candidate === "IDLE" ||
    candidate === "OFFLINE"
  ) {
    return candidate;
  }

  const reason =
    typeof payload?.reason === "string" ? payload.reason.toLowerCase() : "";
  if (reason.includes("shutdown") || reason.includes("timeout")) {
    return "OFFLINE";
  }

  const lastInputSeconds =
    typeof payload?.lastInputSeconds === "number"
      ? payload.lastInputSeconds
      : typeof payload?.lastInputSec === "number"
        ? payload.lastInputSec
        : typeof payload?.lastInput === "number"
          ? payload.lastInput
          : null;

  if (typeof lastInputSeconds === "number") {
    if (lastInputSeconds <= 30) return "WORKING";
    if (lastInputSeconds <= 300) return "IDLE";
    return "OFFLINE";
  }

  return existing?.status ?? "IDLE";
}

export function mapAgent(payload: JsonRecord, existing?: Agent): Agent {
  const identity = payload?.identity as JsonRecord | undefined;
  const id =
    payload?.id ??
    payload?.agentId ??
    payload?.instanceId ??
    existing?.id ??
    `agent-${Math.random()}`;
  const displayName =
    payload?.displayName ??
    payload?.name ??
    payload?.host ??
    identity?.name;
  const nextIdentity = existing?.identity ?? {
    name: displayName ?? id,
    emoji: payload?.emoji ?? identity?.emoji ?? "🤖",
    vibe: payload?.vibe ?? identity?.vibe ?? "OpenClaw agent",
  };

  return {
    id,
    identity: nextIdentity,
    role: payload?.role
      ? mapRoleString(payload.role)
      : payload?.mode === "operator"
        ? "LEAD"
        : (existing?.role ?? "SPC"),
    status: deriveAgentStatus(payload, existing),
    soul: payload?.soul ?? existing?.soul,
    memory: payload?.memory ?? existing?.memory,
    workspace: payload?.workspace ?? existing?.workspace ?? `/agents/${id}`,
    activeSessions: payload?.activeSessions ?? existing?.activeSessions ?? 0,
    totalTokens: payload?.totalTokens ?? existing?.totalTokens ?? 0,
    skills: payload?.skills ?? existing?.skills ?? [],
    createdAt: ensureDate(payload?.createdAt ?? existing?.createdAt),
    lastActive: ensureDate(
      payload?.lastActive ?? payload?.updatedAt ?? existing?.lastActive,
    ),
  };
}

export function mapAgentFromConfig(
  row: {
    id: string;
    name?: string;
    role?: string;
    identity?: {
      name?: string;
      emoji?: string;
      theme?: string;
      avatarUrl?: string;
    };
  },
  existing?: Agent,
): Agent {
  const identity: Agent["identity"] = {
    name: row.identity?.name ?? row.name ?? existing?.identity?.name ?? row.id,
    emoji: row.identity?.emoji ?? existing?.identity?.emoji ?? "🤖",
    vibe: row.identity?.theme ?? existing?.identity?.vibe ?? "OpenClaw agent",
  };

  return {
    id: row.id,
    identity,
    role: row.role ? mapRoleString(row.role) : (existing?.role ?? "SPC"),
    status: existing?.status ?? "IDLE",
    soul: existing?.soul,
    memory: existing?.memory,
    workspace: existing?.workspace ?? `/agents/${row.id}`,
    activeSessions: existing?.activeSessions ?? 0,
    totalTokens: existing?.totalTokens ?? 0,
    skills: existing?.skills ?? [],
    createdAt: existing?.createdAt ?? new Date(),
    lastActive: existing?.lastActive ?? new Date(),
  };
}

export function mapSession(payload: JsonRecord, existing?: Session): Session {
  const id =
    payload?.id ??
    payload?.sessionId ??
    existing?.id ??
    `session-${Math.random()}`;
  return {
    id,
    sessionKey:
      payload?.sessionKey ?? payload?.key ?? existing?.sessionKey ?? id,
    agentId:
      payload?.agentId ??
      payload?.agent ??
      extractAgentIdFromKey(payload?.key ?? "") ??
      existing?.agentId ??
      "agent-unknown",
    origin: validateOrigin(payload?.origin) ?? existing?.origin,
    status: payload?.status ?? existing?.status ?? "idle",
    transcript: payload?.transcript ?? existing?.transcript ?? [],
    tokensUsed:
      payload?.tokensUsed ?? payload?.totalTokens ?? existing?.tokensUsed ?? 0,
    createdAt: ensureDate(payload?.createdAt ?? existing?.createdAt),
    updatedAt: ensureDate(
      payload?.updatedAt ?? payload?.lastActive ?? existing?.updatedAt,
    ),
    metadata: payload?.metadata ?? existing?.metadata,
  };
}

export function mapSkill(payload: JsonRecord, existing?: Skill): Skill {
  const disabled =
    payload?.disabled ??
    (typeof payload?.enabled === "boolean"
      ? !payload.enabled
      : existing?.disabled);
  const enabled =
    payload?.enabled ??
    (typeof disabled === "boolean" ? !disabled : (existing?.enabled ?? false));

  const requirements = mapSkillRequirements(
    payload?.requirements,
    payload?.missing,
    existing?.requirements ?? [],
  );

  return {
    id:
      payload?.skillKey ??
      payload?.id ??
      existing?.id ??
      payload?.name ??
      `skill-${Math.random()}`,
    skillKey: payload?.skillKey ?? existing?.skillKey,
    name:
      payload?.name ?? payload?.skillKey ?? existing?.name ?? "Unknown Skill",
    description: payload?.description ?? existing?.description ?? "",
    enabled,
    disabled,
    eligible: payload?.eligible ?? existing?.eligible,
    source: payload?.source ?? existing?.source,
    category: mapSkillCategory(payload?.category, existing?.category),
    requirements,
    icon: payload?.icon ?? payload?.emoji ?? existing?.icon ?? "✨",
    version: payload?.version ?? existing?.version ?? "0.0.0",
    author: payload?.author ?? existing?.author ?? "OpenClaw",
    configuredKeys: payload?.configuredKeys ?? existing?.configuredKeys,
  };
}

function mapSkillCategory(
  category: unknown,
  fallback?: SkillCategory,
): SkillCategory {
  if (
    category === "llm" ||
    category === "search" ||
    category === "code" ||
    category === "browser" ||
    category === "communication" ||
    category === "storage" ||
    category === "utility"
  ) {
    return category;
  }
  return fallback ?? "utility";
}

function mapSkillRequirements(
  requirements: unknown,
  missing: unknown,
  fallback: SkillRequirement[],
): SkillRequirement[] {
  if (Array.isArray(requirements)) {
    return requirements as SkillRequirement[];
  }

  if (requirements && typeof requirements === "object") {
    const reqObj = requirements as Record<string, unknown>;
    const missingObj =
      missing && typeof missing === "object"
        ? (missing as Record<string, unknown>)
        : {};
    const mapped: SkillRequirement[] = [];

    const pushEntries = (
      key: "bins" | "anyBins" | "env" | "config" | "os",
      type: SkillRequirement["type"],
    ) => {
      const values = Array.isArray(reqObj[key])
        ? (reqObj[key] as string[])
        : [];
      const missingValues = Array.isArray(missingObj[key])
        ? (missingObj[key] as string[])
        : [];
      const missingSet = new Set(missingValues);

      values.forEach((value) => {
        mapped.push({
          type,
          name: value,
          installed: !missingSet.has(value),
        });
      });
    };

    pushEntries("bins", "binary");
    pushEntries("anyBins", "binary");
    pushEntries("env", "api_key");
    pushEntries("config", "config");
    pushEntries("os", "config");

    if (mapped.length > 0) {
      return mapped;
    }
  }

  return fallback;
}

export function mapRunStatus(status?: string): TaskStatus {
  switch ((status ?? "").toLowerCase()) {
    case "queued":
    case "pending":
      return "INBOX";
    case "assigned":
      return "ASSIGNED";
    case "idle":
      return "ASSIGNED";
    case "running":
    case "working":
    case "active":
      return "IN_PROGRESS";
    case "closed":
      return "DONE";
    case "review":
      return "REVIEW";
    case "completed":
    case "done":
    case "success":
      return "DONE";
    default:
      return "INBOX";
  }
}

export function mapMission(payload: JsonRecord, existing?: Task): Task {
  const id =
    payload?.runId ??
    payload?.id ??
    payload?.sessionKey ??
    existing?.id ??
    `mission-${Math.random()}`;
  const status = mapRunStatus(payload?.status ?? existing?.status);
  const createdAt = ensureDate(
    payload?.createdAt ?? payload?.startedAt ?? existing?.createdAt,
  );
  const updatedAt = ensureDate(
    payload?.updatedAt ??
      payload?.finishedAt ??
      payload?.lastUpdate ??
      existing?.updatedAt,
  );

  return {
    id,
    title:
      payload?.title ??
      payload?.name ??
      payload?.input ??
      payload?.prompt ??
      existing?.title ??
      "New Mission",
    description:
      payload?.description ?? payload?.summary ?? existing?.description ?? "",
    status,
    priority: payload?.priority ?? existing?.priority ?? "medium",
    assignedAgentId:
      payload?.agentId ?? payload?.agent ?? existing?.assignedAgentId,
    assignedByAgentId: payload?.assignedBy ?? existing?.assignedByAgentId,
    assignmentType: payload?.assignmentType ?? existing?.assignmentType,
    reviewerAgentIds: payload?.reviewers ?? existing?.reviewerAgentIds,
    comments: payload?.comments ?? existing?.comments,
    tags: payload?.tags ?? existing?.tags ?? [],
    createdAt,
    updatedAt,
    dueDate: payload?.dueDate
      ? ensureDate(payload?.dueDate)
      : existing?.dueDate,
    sessionId: payload?.sessionId ?? existing?.sessionId,
    order: existing?.order ?? 0,
  };
}

export function mapActivityFromEvent(
  event: GatewayEvent,
): ActivityEvent | null {
  const timestamp = new Date();
  const payload = (event.payload ?? {}) as JsonRecord;
  const session = payload?.session as JsonRecord | undefined;
  const id = `activity-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const agentName =
    payload?.name ?? payload?.displayName ?? payload?.agentId ?? null;

  switch (event.event) {
    case "chat": {
      const sender = payload?.role ?? payload?.author ?? "unknown";
      const sessionKey = payload?.sessionKey ?? session?.key;
      return {
        id,
        type: "comment_added",
        title: "Chat message",
        description: sessionKey
          ? `Message from ${sender} in ${sessionKey}`
          : `Message from ${sender}`,
        timestamp,
        agentId: payload?.agentId,
      };
    }
    case "agent": {
      const status = payload?.status ?? "updated";
      return {
        id,
        type: "task_updated",
        title: "Agent update",
        description: agentName
          ? `Agent ${agentName} is now ${status}`
          : `Agent run status: ${status}`,
        timestamp,
        agentId: payload?.agentId ?? payload?.id,
      };
    }
    case "exec.approval.requested": {
      const tool = payload?.tool ?? payload?.command;
      const agent = payload?.agentId ?? agentName;
      return {
        id,
        type: "decision_made",
        title: "Approval requested",
        description:
          tool && agent
            ? `Approval needed: ${tool} by ${agent}`
            : (payload?.request ?? "Execution approval requested"),
        timestamp,
        agentId: payload?.agentId,
      };
    }
    case "presence": {
      const agents = Array.isArray(payload?.agents) ? payload.agents : [];
      const names = agents
        .slice(0, 3)
        .map((a: JsonRecord) => a?.name ?? a?.displayName ?? a?.id)
        .filter(Boolean);
      return {
        id,
        type: "agent_status_changed",
        title: "Presence update",
        description:
          names.length > 0
            ? `Presence updated for ${names.join(", ")}`
            : "Agent presence changed",
        timestamp,
      };
    }
    case "health":
      return {
        id,
        type: "task_updated",
        title: "Health check",
        description: "Gateway health updated",
        timestamp,
      };
    case "session.start": {
      const key = payload?.key ?? payload?.sessionKey;
      return {
        id,
        type: "session_started",
        title: "Session started",
        description: agentName
          ? `Session started for ${agentName}`
          : (key ?? "New session"),
        timestamp,
        agentId: payload?.agentId,
      };
    }
    case "session.end": {
      const key = payload?.key ?? payload?.sessionKey;
      return {
        id,
        type: "session_ended",
        title: "Session ended",
        description: agentName
          ? `Session ended for ${agentName}`
          : (key ?? "Session closed"),
        timestamp,
        agentId: payload?.agentId,
      };
    }
    case "skill.updated": {
      const skillName = payload?.name ?? payload?.skillKey;
      const enabled = payload?.enabled ?? !payload?.disabled;
      return {
        id,
        type: "skill_enabled",
        title: "Skill updated",
        description: skillName
          ? `Skill ${skillName} ${enabled ? "enabled" : "disabled"}`
          : "Skill configuration changed",
        timestamp,
      };
    }
    default:
      return null;
  }
}

/**
 * Normalize Anthropic API content blocks to a plain string.
 * Handles: string, array of {type:"text", text:""} blocks, or fallback.
 */
function normalizeContent(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .filter(
        (block: JsonRecord) =>
          block?.type === "text" && typeof block?.text === "string",
      )
      .map((block: JsonRecord) => block.text)
      .join("\n");
  }
  return "";
}

/**
 * Extract tool_use blocks from Anthropic API content arrays into ToolCall[].
 * Falls back to explicit toolCalls if content isn't an array.
 */
function extractToolCallsFromContent(
  content: unknown,
  explicit?: JsonRecord[],
): ToolCall[] | undefined {
  if (explicit && Array.isArray(explicit)) {
    return explicit.map((tc: JsonRecord) => ({
      id: tc.id ?? `tool-${Date.now()}`,
      name: tc.name ?? "unknown",
      arguments:
        (tc.arguments as Record<string, unknown>) ??
        (tc.input as Record<string, unknown>) ??
        {},
      result: typeof tc.result === "string" ? tc.result : undefined,
      status:
        tc.status === "pending" ||
        tc.status === "running" ||
        tc.status === "completed" ||
        tc.status === "failed"
          ? tc.status
          : "completed",
    }));
  }
  if (!Array.isArray(content)) return undefined;
  const toolBlocks = content.filter(
    (block: JsonRecord) => block?.type === "tool_use",
  );
  if (toolBlocks.length === 0) return undefined;
  return toolBlocks.map((block: JsonRecord) => ({
    id: block.id ?? `tool-${Date.now()}`,
    name: block.name ?? "unknown",
    arguments:
      (block.arguments as Record<string, unknown>) ??
      (block.input as Record<string, unknown>) ??
      {},
    status: "completed" as const,
  }));
}

export function mapChatMessage(payload: JsonRecord): TranscriptMessage {
  const rawRole = payload?.role ?? payload?.author ?? "assistant";
  const role = ["user", "assistant", "system", "tool"].includes(rawRole)
    ? rawRole
    : "assistant";
  const rawContent = payload?.content ?? payload?.text ?? "";
  return {
    id: payload?.id ?? `msg-${Date.now()}`,
    role,
    content: normalizeContent(rawContent),
    timestamp: ensureDate(payload?.timestamp ?? payload?.createdAt),
    tokens: payload?.tokens,
    toolCalls: extractToolCallsFromContent(rawContent, payload?.toolCalls),
  };
}

export function mapSystemStatus(
  payload: JsonRecord,
  fallback?: SystemStatus,
): SystemStatus {
  const uptimeMs =
    typeof payload?.uptimeMs === "number"
      ? payload.uptimeMs
      : typeof payload?.uptimeSeconds === "number"
        ? payload.uptimeSeconds * 1000
        : (payload?.uptime ?? fallback?.uptime ?? 0);
  return {
    gatewayConnected:
      payload?.gatewayConnected ?? fallback?.gatewayConnected ?? true,
    gatewayUrl: payload?.gatewayUrl ?? fallback?.gatewayUrl ?? "",
    activeAgents: payload?.activeAgents ?? fallback?.activeAgents ?? 0,
    tasksInQueue: payload?.tasksInQueue ?? fallback?.tasksInQueue ?? 0,
    totalSessions: payload?.totalSessions ?? fallback?.totalSessions ?? 0,
    uptime: uptimeMs,
    lastHealthCheck: ensureDate(
      payload?.lastHealthCheck ??
        payload?.timestamp ??
        fallback?.lastHealthCheck,
    ),
  };
}

export function mapNode(payload: JsonRecord): NodeInfo {
  return {
    id: payload?.id ?? payload?.nodeId ?? `node-${Math.random()}`,
    name: payload?.name ?? payload?.displayName,
    status: payload?.status ?? payload?.state,
    paired: payload?.paired ?? payload?.isPaired,
    caps: payload?.caps ?? payload?.capabilities,
    lastSeen: payload?.lastSeen ? ensureDate(payload?.lastSeen) : undefined,
  };
}

export function mapApproval(payload: JsonRecord): ExecApproval {
  return {
    id: payload?.id ?? payload?.approvalId ?? `approval-${Math.random()}`,
    status: payload?.status ?? payload?.state,
    requestedAt: payload?.requestedAt
      ? ensureDate(payload?.requestedAt)
      : undefined,
    request: payload?.request ?? payload?.summary,
    details: payload,
    source: payload?.source,
  };
}
