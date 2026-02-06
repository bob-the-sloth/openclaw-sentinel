import type {
  Agent,
  ActivityEvent,
  Session,
  Skill,
  Task,
  TaskStatus,
  SystemStatus,
  TranscriptMessage,
  NodeInfo,
  ExecApproval,
} from "@/types/openclaw";
import type { GatewayEvent } from "./protocol";

const defaultSoul = {
  persona: "OpenClaw agent",
  boundaries: [],
  tone: "Neutral",
  context: "",
};

const defaultMemory = {
  dailyLogs: [],
  summary: "",
  lastUpdated: new Date(),
};

function ensureDate(value: unknown): Date {
  if (value instanceof Date) return value;
  if (typeof value === "string" || typeof value === "number") {
    const date = new Date(value);
    if (!Number.isNaN(date.valueOf())) return date;
  }
  return new Date();
}

function deriveAgentStatus(payload: any, existing?: Agent): Agent["status"] {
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

export function mapAgent(payload: any, existing?: Agent): Agent {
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
    payload?.identity?.name;
  const identity = existing?.identity ?? {
    name: displayName ?? id,
    emoji: payload?.emoji ?? payload?.identity?.emoji ?? "🤖",
    vibe: payload?.vibe ?? payload?.identity?.vibe ?? "OpenClaw agent",
  };

  return {
    id,
    identity,
    role:
      (payload?.role === "LEAD" ||
      payload?.role === "SPC" ||
      payload?.role === "INT"
        ? payload.role
        : payload?.mode === "operator"
          ? "LEAD"
          : undefined) ??
      existing?.role ??
      "SPC",
    status: deriveAgentStatus(payload, existing),
    soul: payload?.soul ?? existing?.soul ?? defaultSoul,
    memory: payload?.memory ?? existing?.memory ?? defaultMemory,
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
    role: existing?.role ?? "SPC",
    status: existing?.status ?? "IDLE",
    soul: existing?.soul ?? defaultSoul,
    memory: existing?.memory ?? defaultMemory,
    workspace: existing?.workspace ?? `/agents/${row.id}`,
    activeSessions: existing?.activeSessions ?? 0,
    totalTokens: existing?.totalTokens ?? 0,
    skills: existing?.skills ?? [],
    createdAt: existing?.createdAt ?? new Date(),
    lastActive: existing?.lastActive ?? new Date(),
  };
}

export function mapSession(payload: any, existing?: Session): Session {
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
      existing?.agentId ??
      "agent-unknown",
    origin: payload?.origin ?? existing?.origin ?? "web",
    status: payload?.status ?? existing?.status ?? "idle",
    transcript: payload?.transcript ?? existing?.transcript ?? [],
    tokensUsed: payload?.tokensUsed ?? existing?.tokensUsed ?? 0,
    createdAt: ensureDate(payload?.createdAt ?? existing?.createdAt),
    updatedAt: ensureDate(
      payload?.updatedAt ?? payload?.lastActive ?? existing?.updatedAt,
    ),
    metadata: payload?.metadata ?? existing?.metadata,
  };
}

export function mapSkill(payload: any, existing?: Skill): Skill {
  return {
    id:
      payload?.id ?? existing?.id ?? payload?.name ?? `skill-${Math.random()}`,
    name: payload?.name ?? existing?.name ?? "Unknown Skill",
    description: payload?.description ?? existing?.description ?? "",
    enabled: payload?.enabled ?? existing?.enabled ?? false,
    category: payload?.category ?? existing?.category ?? "utility",
    requirements: payload?.requirements ?? existing?.requirements ?? [],
    icon: payload?.icon ?? existing?.icon ?? "✨",
    version: payload?.version ?? existing?.version ?? "0.0.0",
    author: payload?.author ?? existing?.author ?? "OpenClaw",
    configuredKeys: payload?.configuredKeys ?? existing?.configuredKeys,
  };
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

export function mapMission(payload: any, existing?: Task): Task {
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
  switch (event.event) {
    case "chat":
      return {
        id: `activity-${Date.now()}`,
        type: "comment_added",
        title: "Chat message",
        description: "New chat message received",
        timestamp,
      };
    case "agent":
      return {
        id: `activity-${Date.now()}`,
        type: "task_updated",
        title: "Agent update",
        description: "Agent run status updated",
        timestamp,
      };
    case "exec.approval.requested":
      return {
        id: `activity-${Date.now()}`,
        type: "decision_made",
        title: "Approval requested",
        description: "Execution approval requested",
        timestamp,
      };
    default:
      return null;
  }
}

export function mapChatMessage(payload: any): TranscriptMessage {
  const rawRole = payload?.role ?? payload?.author ?? "assistant";
  const role = ["user", "assistant", "system", "tool"].includes(rawRole)
    ? rawRole
    : "assistant";
  return {
    id: payload?.id ?? `msg-${Date.now()}`,
    role,
    content: payload?.content ?? payload?.text ?? "",
    timestamp: ensureDate(payload?.timestamp ?? payload?.createdAt),
    tokens: payload?.tokens,
    toolCalls: payload?.toolCalls,
  };
}

export function mapSystemStatus(
  payload: any,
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

export function mapNode(payload: any): NodeInfo {
  return {
    id: payload?.id ?? payload?.nodeId ?? `node-${Math.random()}`,
    name: payload?.name ?? payload?.displayName,
    status: payload?.status ?? payload?.state,
    paired: payload?.paired ?? payload?.isPaired,
    caps: payload?.caps ?? payload?.capabilities,
    lastSeen: payload?.lastSeen ? ensureDate(payload?.lastSeen) : undefined,
  };
}

export function mapApproval(payload: any): ExecApproval {
  return {
    id: payload?.id ?? payload?.approvalId ?? `approval-${Math.random()}`,
    status: payload?.status ?? payload?.state,
    requestedAt: payload?.requestedAt
      ? ensureDate(payload?.requestedAt)
      : undefined,
    request: payload?.request ?? payload?.summary,
    details: payload,
  };
}
