import { useSyncExternalStore, useRef } from "react";
import type {
  Agent,
  ActivityEvent,
  Session,
  Skill,
  Task,
  SystemStatus,
  TranscriptMessage,
  NodeInfo,
  ExecApproval,
} from "@/types/openclaw";
import type { ConnectionInfo } from "@/config/gateway";
import type { MethodSupport } from "@/openclaw/capabilities";
import type {
  ApprovalAllowlistEntry,
  ApprovalPolicy,
  ChannelInfo,
  CronJob,
  CronRun,
  UpdateReport,
} from "@/types/control-ui";
import type { GatewayConfigState } from "@/types/config";
import type { LogEntry, LogFilter } from "@/types/logs";
import {
  mockAgents,
  mockTasks,
  mockSkills,
  mockActivityEvents,
  mockSystemStatus,
  mockSessions,
} from "@/data/mockData";

export interface OpenClawState {
  // Legacy/base slices used by existing UI
  agents: Agent[];
  missions: Task[];
  skills: Skill[];
  activities: ActivityEvent[];
  sessions: Session[];
  chatBySession: Record<string, TranscriptMessage[]>;
  systemStatus: SystemStatus;
  connectionInfo: ConnectionInfo;
  nodes: NodeInfo[];
  approvals: ExecApproval[];
  selectedSessionKey?: string;

  // Parity metadata
  lastSyncAt: string | null;
  activeScopes: string[];
  methodSupport: Record<string, MethodSupport>;
  domainStatus: Record<
    string,
    { loading: boolean; error: string | null; lastUpdatedAt: string | null }
  >;

  // Parity slices
  overview: {
    statusPayload?: Record<string, unknown>;
    healthPayload?: Record<string, unknown>;
    models: Array<Record<string, unknown>>;
    presence: Array<Record<string, unknown>>;
  };
  channels: {
    list: ChannelInfo[];
    selectedChannelId?: string;
    loginState?: Record<string, unknown>;
  };
  cron: {
    jobs: CronJob[];
    runs: CronRun[];
  };
  config: GatewayConfigState;
  logs: {
    entries: LogEntry[];
    streaming: boolean;
    filter: LogFilter;
  };
  debug: {
    eventBuffer: Array<Record<string, unknown>>;
    rpcHistory: Array<Record<string, unknown>>;
  };
  update: {
    latest?: UpdateReport;
    history: UpdateReport[];
  };
  approvalPolicy: ApprovalPolicy;
  approvalAllowlist: ApprovalAllowlistEntry[];
  auditTrail: Array<{
    id: string;
    action: string;
    timestamp: string;
    status: "started" | "success" | "failure";
    details?: string;
  }>;
}

type Listener = () => void;

type StateUpdater =
  | OpenClawState
  | ((prev: OpenClawState) => OpenClawState)
  | Partial<OpenClawState>
  | ((prev: OpenClawState) => Partial<OpenClawState>);

const defaultConnectionInfo: ConnectionInfo = {
  status: "disconnected",
  reconnectAttempts: 0,
  lastConnected: null,
  messagesReceived: 0,
  lastError: null,
  isDemoMode: true,
  devicePaired: false,
  policyTickIntervalMs: null,
  approvalsListSupported: null,
  lastRefreshWarnings: [],
};

const initialState: OpenClawState = {
  agents: mockAgents,
  missions: mockTasks,
  skills: mockSkills,
  activities: mockActivityEvents,
  sessions: mockSessions,
  chatBySession: Object.fromEntries(
    mockSessions.map((session) => [
      session.sessionKey,
      session.transcript ?? [],
    ]),
  ),
  systemStatus: mockSystemStatus,
  connectionInfo: defaultConnectionInfo,
  nodes: [],
  approvals: [],
  selectedSessionKey: mockSessions[0]?.sessionKey,
  lastSyncAt: null,
  activeScopes: [],
  methodSupport: {},
  domainStatus: {},
  overview: {
    models: [],
    presence: [],
  },
  channels: {
    list: [],
  },
  cron: {
    jobs: [],
    runs: [],
  },
  config: {
    value: {},
    schema: undefined,
    baseHash: undefined,
    pendingPatch: undefined,
    lastAppliedAt: undefined,
  },
  logs: {
    entries: [],
    streaming: false,
    filter: {
      levels: ["info", "warn", "error"],
      query: "",
    },
  },
  debug: {
    eventBuffer: [],
    rpcHistory: [],
  },
  update: {
    history: [],
  },
  approvalPolicy: {
    mode: "ask",
    denyByDefault: false,
  },
  approvalAllowlist: [],
  auditTrail: [],
};

class OpenClawStoreImpl {
  private state: OpenClawState = initialState;
  private listeners = new Set<Listener>();

  getState = () => this.state;

  setState = (updater: StateUpdater) => {
    const nextPartial =
      typeof updater === "function" ? updater(this.state) : updater;
    const nextState = {
      ...this.state,
      ...nextPartial,
    } as OpenClawState;
    this.state = nextState;
    this.listeners.forEach((listener) => listener());
  };

  subscribe = (listener: Listener) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
}

export const OpenClawStore = new OpenClawStoreImpl();

if (import.meta.env.DEV) {
  (
    window as Window & { __openclaw_store__?: typeof OpenClawStore }
  ).__openclaw_store__ = OpenClawStore;
}

function shallowEqual<T>(a: T, b: T): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || !a || !b) return false;
  const aRecord = a as Record<string, unknown>;
  const bRecord = b as Record<string, unknown>;
  const aKeys = Object.keys(aRecord);
  const bKeys = Object.keys(bRecord);
  if (aKeys.length !== bKeys.length) return false;
  for (const key of aKeys) {
    if (!(key in bRecord)) return false;
    if (!Object.is(aRecord[key], bRecord[key])) return false;
  }
  return true;
}

export function useOpenClawStore<T>(
  selector: (state: OpenClawState) => T,
  equalityFn: (a: T, b: T) => boolean = shallowEqual,
) {
  const selectedRef = useRef<T>(selector(OpenClawStore.getState()));

  const subscribe = (onStoreChange: () => void) =>
    OpenClawStore.subscribe(() => {
      const nextSelected = selector(OpenClawStore.getState());
      if (!equalityFn(selectedRef.current, nextSelected)) {
        selectedRef.current = nextSelected;
        onStoreChange();
      }
    });

  const getSnapshot = () => selectedRef.current;
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function resetToDemoState() {
  OpenClawStore.setState({
    ...initialState,
    systemStatus: {
      ...initialState.systemStatus,
      gatewayConnected: false,
    },
    connectionInfo: {
      ...defaultConnectionInfo,
      status: "disconnected",
      isDemoMode: true,
    },
  });
}

export function setChatForSession(
  sessionKey: string,
  messages: TranscriptMessage[],
) {
  OpenClawStore.setState((prev) => ({
    chatBySession: {
      ...prev.chatBySession,
      [sessionKey]: messages,
    },
    sessions: prev.sessions.map((session) =>
      session.sessionKey === sessionKey
        ? { ...session, transcript: messages }
        : session,
    ),
  }));
}

export function clearDemoDataForRealConnection() {
  OpenClawStore.setState((prev) => ({
    agents: [],
    missions: [],
    skills: [],
    activities: [],
    sessions: [],
    chatBySession: {},
    nodes: [],
    approvals: [],
    selectedSessionKey: undefined,
    systemStatus: {
      ...prev.systemStatus,
      activeAgents: 0,
      tasksInQueue: 0,
      totalSessions: 0,
    },
    lastSyncAt: new Date().toISOString(),
  }));
}
