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
import {
  mockAgents,
  mockTasks,
  mockSkills,
  mockActivityEvents,
  mockSystemStatus,
  mockSessions,
} from "@/data/mockData";

export interface OpenClawState {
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

function shallowEqual<T>(a: T, b: T): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || !a || !b) return false;
  const aKeys = Object.keys(a as object);
  const bKeys = Object.keys(b as object);
  if (aKeys.length !== bKeys.length) return false;
  for (const key of aKeys) {
    if (!(key in (b as object))) return false;
    if (!Object.is((a as any)[key], (b as any)[key])) return false;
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
  }));
}
