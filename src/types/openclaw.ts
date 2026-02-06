// OpenClaw Type Definitions
// Based on official OpenClaw documentation and gateway API

export type AgentStatus = "WORKING" | "IDLE" | "OFFLINE";
export type AgentRole = "LEAD" | "SPC" | "INT" | "OPS" | "CMD" | "RSC"; // Lead, Specialist, Integrator, Ops, Commander, Researcher

export interface AgentIdentity {
  name: string;
  emoji: string;
  vibe: string;
}

export interface AgentSoul {
  persona: string;
  boundaries: string[];
  tone: string;
  context: string;
}

export interface AgentMemory {
  dailyLogs: MemoryLog[];
  summary: string;
  lastUpdated: Date;
}

export interface MemoryLog {
  date: string;
  content: string;
  highlights: string[];
}

export interface Agent {
  id: string;
  identity: AgentIdentity;
  role: AgentRole;
  status: AgentStatus;
  soul?: AgentSoul;
  memory?: AgentMemory;
  workspace: string;
  activeSessions: number;
  totalTokens: number;
  skills: string[]; // skill IDs
  createdAt: Date;
  lastActive: Date;
}

export interface Skill {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  disabled?: boolean;
  eligible?: boolean;
  source?: string;
  skillKey?: string;
  category: SkillCategory;
  requirements: SkillRequirement[];
  icon: string;
  version: string;
  author: string;
  configuredKeys?: string[];
}

export type SkillCategory =
  | "llm"
  | "search"
  | "code"
  | "browser"
  | "communication"
  | "storage"
  | "utility";

export interface SkillRequirement {
  type: "binary" | "api_key" | "config";
  name: string;
  installed: boolean;
  description?: string;
}

export interface Session {
  id: string;
  sessionKey: string;
  agentId: string;
  origin?: SessionOrigin;
  status: SessionStatus;
  transcript: TranscriptMessage[];
  tokensUsed: number;
  createdAt: Date;
  updatedAt: Date;
  metadata?: Record<string, unknown>;
}

export type SessionOrigin = "cli" | "api" | "web" | "mcp";
export type SessionStatus = "active" | "idle" | "closed";

export interface TranscriptMessage {
  id: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  timestamp: Date;
  tokens?: number;
  toolCalls?: ToolCall[];
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  result?: string;
  status: "pending" | "running" | "completed" | "failed";
}

// Task comment for agent collaboration threads
export interface TaskComment {
  id: string;
  agentId: string;
  content: string;
  timestamp: Date;
  mentions?: string[]; // Other agent IDs mentioned
}

export type TaskAssignmentType = "assigned" | "claimed" | "created";

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignedAgentId?: string;
  assignedByAgentId?: string; // For delegation tracking
  assignmentType?: TaskAssignmentType;
  reviewerAgentIds?: string[]; // Agents reviewing this task
  comments?: TaskComment[]; // Agent discussion thread
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
  dueDate?: Date;
  sessionId?: string;
  order: number;
}

export type TaskStatus =
  | "INBOX"
  | "ASSIGNED"
  | "IN_PROGRESS"
  | "REVIEW"
  | "DONE";
export type TaskPriority = "low" | "medium" | "high" | "urgent";

export interface ActivityEvent {
  id: string;
  type: ActivityType;
  agentId?: string;
  targetAgentId?: string; // For agent-to-agent interactions
  title: string;
  description: string;
  timestamp: Date;
  metadata?: Record<string, unknown>;
}

export type ActivityType =
  | "task_created"
  | "task_updated"
  | "task_completed"
  | "agent_status_changed"
  | "session_started"
  | "session_ended"
  | "skill_enabled"
  | "skill_disabled"
  | "comment_added"
  | "decision_made"
  | "memory_updated"
  // New agent collaboration types
  | "agent_mentioned"
  | "agent_review"
  | "agent_approved"
  | "agent_challenged"
  | "agent_delegated"
  | "agent_claimed";

export interface SystemStatus {
  gatewayConnected: boolean;
  gatewayUrl: string;
  activeAgents: number;
  tasksInQueue: number;
  totalSessions: number;
  uptime: number;
  lastHealthCheck: Date;
}

// Real-time update events
export interface RealtimeEvent {
  type:
    | "agent_update"
    | "task_update"
    | "session_update"
    | "activity"
    | "system_status";
  payload: Agent | Task | Session | ActivityEvent | SystemStatus;
  timestamp: Date;
}

// WebSocket outgoing message types
export interface GatewayMessage {
  action: "subscribe" | "unsubscribe" | "ping" | "pong";
  channels?: ("agents" | "tasks" | "sessions" | "activities" | "system")[];
  timestamp?: number;
  data?: Record<string, unknown>;
}

export interface NodeInfo {
  id: string;
  name?: string;
  status?: string;
  paired?: boolean;
  caps?: string[];
  lastSeen?: Date;
}

export interface ExecApproval {
  id: string;
  status?: string;
  requestedAt?: Date;
  request?: string;
  details?: unknown;
  source?: "list" | "event" | "unsupported";
}
