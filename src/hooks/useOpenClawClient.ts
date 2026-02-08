import { useCallback, useEffect, useMemo, useRef } from "react";
import { useToast } from "@/hooks/use-toast";
import { OpenClawClient } from "@/openclaw/client";
import type { GatewayEvent, GatewayMethod, HelloOk } from "@/openclaw/protocol";
import { helloOkSchema } from "@/openclaw/protocol";
import {
  createUnknownCapabilities,
  deriveCapabilitiesFromHello,
  hasRequiredScopes,
  isMethodSupported,
} from "@/openclaw/capabilities";
import {
  callWithFallback as callWithFallbackRpc,
  classifyRpcError,
} from "@/openclaw/rpcAdapter";
import {
  mapAgent,
  mapAgentFromConfig,
  mapApproval,
  mapChatMessage,
  mapMission,
  mapNode,
  mapSession,
  mapSkill,
  mapSystemStatus,
  mapActivityFromEvent,
} from "@/openclaw/mapping";
import {
  OpenClawStore,
  resetToDemoState,
  setChatForSession,
  clearDemoDataForRealConnection,
} from "@/openclaw/store";
import type { TaskStatus, Task } from "@/types/openclaw";
import { useGatewaySettings } from "@/contexts/GatewaySettingsContext";
import type { LogEntry, LogLevel } from "@/types/logs";
import type { ChannelInfo, CronJob, CronRun, UpdateReport } from "@/types/control-ui";

export interface OpenClawActions {
  refreshAll: () => Promise<void>;
  sendMission: (input: string, sessionKey?: string) => Promise<void>;
  abortChat: (sessionKey: string) => Promise<void>;
  injectChat: (
    sessionKey: string,
    role: "system" | "tool",
    content: string,
  ) => Promise<void>;
  toggleSkill: (skillId: string) => Promise<void>;
  installSkill: (skillKey: string) => Promise<void>;
  updateSkillConfig: (
    skillKey: string,
    config: Record<string, unknown>,
  ) => Promise<void>;
  setSelectedSession: (sessionKey: string) => void;
  patchSession: (
    sessionKey: string,
    patch: Record<string, unknown>,
  ) => Promise<void>;
  deleteSession: (sessionKey: string, confirmToken: string) => Promise<void>;
  refreshPresence: () => Promise<void>;
  listCron: () => Promise<void>;
  createCronJob: (job: Record<string, unknown>) => Promise<void>;
  runCronJob: (jobId: string) => Promise<void>;
  toggleCronJob: (jobId: string, enabled: boolean) => Promise<void>;
  runWebLoginAction: (
    action: "start" | "status" | "abort",
    channelId: string,
  ) => Promise<void>;
  fetchConfig: () => Promise<void>;
  setConfig: (nextConfig: Record<string, unknown>) => Promise<void>;
  applyConfig: (confirmText: string) => Promise<void>;
  tailLogs: (enabled: boolean) => Promise<void>;
  runUpdate: (mode: "package" | "git", confirmText: string) => Promise<void>;
  callDebugRpc: (
    method: string,
    params?: Record<string, unknown>,
  ) => Promise<unknown>;
  setApprovalPolicy: (mode: "ask" | "allowlist" | "auto") => Promise<void>;
  setApprovalAllowlist: (patterns: string[]) => Promise<void>;
  updateMissionStatus: (missionId: string, status: TaskStatus) => void;
  reorderMissions: (
    activeId: string,
    overId: string,
    status: TaskStatus,
  ) => void;
  deleteMission: (missionId: string) => void;
  restoreMission: (mission: Task) => void;
  resolveApproval: (
    approvalId: string,
    decision: "approve" | "deny",
  ) => Promise<void>;
}

function mergeById<T extends { id: string }>(
  current: T[],
  incoming: T[],
  mergeFn: (next: T, existing?: T) => T,
): T[] {
  const map = new Map(current.map((item) => [item.id, item]));
  incoming.forEach((item) => {
    const existing = map.get(item.id);
    map.set(item.id, mergeFn(item, existing));
  });
  return Array.from(map.values());
}

type ErrorKind =
  | "method_not_found"
  | "missing_scope"
  | "auth"
  | "timeout"
  | "origin_not_allowed"
  | "not_connected"
  | "other";

interface GatewayCallAttempt {
  method: GatewayMethod;
  params?: Record<string, unknown>;
}

interface GatewayCallResult {
  payload: unknown;
  method: GatewayMethod;
  usedFallback: boolean;
}

interface GatewayErrorDetails {
  kind: ErrorKind;
  message: string;
  title: string;
  hint: string;
}

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord {
  if (value && typeof value === "object") {
    return value as JsonRecord;
  }
  return {};
}

function asRecordArray(value: unknown): JsonRecord[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is JsonRecord => Boolean(item) && typeof item === "object",
  );
}

function isLogLevel(value: unknown): value is LogLevel {
  return value === 'trace' || value === 'debug' || value === 'info' || value === 'warn' || value === 'error';
}

function isMethodMissingError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("method_not_found") ||
    lower.includes("method not found") ||
    lower.includes("unknown method") ||
    lower.includes("not implemented") ||
    lower.includes("unsupported method")
  );
}

function extractErrorKind(error: unknown): ErrorKind {
  const message =
    error instanceof Error
      ? error.message.toLowerCase()
      : String(error).toLowerCase();

  if (isMethodMissingError(message)) return "method_not_found";
  if (message.includes("missing scope")) return "missing_scope";
  if (message.includes("unauthorized") || message.includes("token"))
    return "auth";
  if (message.includes("timeout") || message.includes("timed out"))
    return "timeout";
  if (message.includes("origin not allowed")) return "origin_not_allowed";
  if (message.includes("not connected")) return "not_connected";
  return "other";
}

function describeGatewayError(error: unknown): GatewayErrorDetails {
  const message = error instanceof Error ? error.message : String(error);
  const kind = extractErrorKind(error);

  switch (kind) {
    case "auth":
      return {
        kind,
        message,
        title: "Authentication failed",
        hint: "Check your gateway token in Settings",
      };
    case "missing_scope":
      return {
        kind,
        message,
        title: "Insufficient permissions",
        hint: "Device needs scope approval. Run: openclaw devices approve <deviceId> --scopes operator.read,operator.write,operator.approvals",
      };
    case "timeout":
      return {
        kind,
        message,
        title: "Gateway connection timeout",
        hint: "Check if gateway is running and reachable",
      };
    case "not_connected":
      return {
        kind,
        message,
        title: "Gateway not connected",
        hint: "Verify gateway URL and network connectivity",
      };
    case "origin_not_allowed":
      return {
        kind,
        message,
        title: "Origin not allowed",
        hint: "Allow both http://localhost:8080 and http://127.0.0.1:8080 in gateway.controlUi.allowedOrigins",
      };
    case "method_not_found":
      return {
        kind,
        message,
        title: "Gateway method unavailable",
        hint: "Gateway and UI are using different protocol versions",
      };
    default:
      return {
        kind,
        message,
        title: "Unable to fetch data from gateway",
        hint: "Check gateway logs and connectivity",
      };
  }
}

async function callWithFallback(
  client: OpenClawClient,
  attempts: GatewayCallAttempt[],
): Promise<GatewayCallResult> {
  let lastError: unknown = new Error("No gateway call attempts provided");

  for (let i = 0; i < attempts.length; i += 1) {
    const attempt = attempts[i];
    try {
      const payload = await client.call(attempt.method, attempt.params);
      return {
        payload,
        method: attempt.method,
        usedFallback: i > 0,
      };
    } catch (error) {
      lastError = error;
      const kind = extractErrorKind(error);
      if (kind !== "method_not_found" || i === attempts.length - 1) {
        throw error;
      }
    }
  }

  throw lastError;
}

type RefreshDomainResult<T> =
  | {
      ok: true;
      payload: T;
      warning?: undefined;
      error?: undefined;
    }
  | {
      ok: false;
      payload?: undefined;
      warning: string;
      error: GatewayErrorDetails;
    };

async function refreshDomain<T>(
  domain: string,
  fn: () => Promise<T>,
): Promise<RefreshDomainResult<T>> {
  try {
    const payload = await fn();
    return { ok: true, payload };
  } catch (error) {
    const details = describeGatewayError(error);
    return {
      ok: false,
      warning: `${domain}: ${details.title}. ${details.hint}`,
      error: details,
    };
  }
}

export function useOpenClawClient(): OpenClawActions {
  const { settings, updateSettings } = useGatewaySettings();
  const { toast } = useToast();
  const clientRef = useRef<OpenClawClient | null>(null);
  const eventQueueRef = useRef<GatewayEvent[]>([]);
  const rafRef = useRef<number | null>(null);
  const messagesReceivedRef = useRef(0);
  const reconnectAttemptsRef = useRef(0);
  const reconnectTimeoutRef = useRef<number | null>(null);
  const hasHydratedFromGatewayRef = useRef(false);
  const capabilitiesRef = useRef(createUnknownCapabilities());
  const logsStreamingRef = useRef(false);

  const appendAudit = useCallback(
    (
      action: string,
      status: "started" | "success" | "failure",
      details?: string,
    ) => {
      OpenClawStore.setState((prev) => ({
        auditTrail: [
          {
            id: crypto.randomUUID(),
            action,
            status,
            details,
            timestamp: new Date().toISOString(),
          },
          ...prev.auditTrail,
        ].slice(0, 200),
      }));
    },
    [],
  );

  const guardAction = useCallback(
    (
      actionName: string,
      method: GatewayMethod,
      options?: {
        requiredConfirmText?: string;
        providedConfirmText?: string;
      },
    ) => {
      const state = OpenClawStore.getState();
      if (state.connectionInfo.status !== "connected") {
        toast({
          title: "Gateway not connected",
          description: `Connect before running ${actionName}.`,
          variant: "destructive",
        });
        return false;
      }

      const support = isMethodSupported(capabilitiesRef.current, method);
      if (support.status === "unsupported") {
        toast({
          title: "Method unsupported",
          description: support.reason ?? `${method} is not available`,
          variant: "destructive",
        });
        return false;
      }

      if (!hasRequiredScopes(capabilitiesRef.current, method)) {
        toast({
          title: "Missing scope",
          description: `Current device lacks scope required for ${method}.`,
          variant: "destructive",
        });
        return false;
      }

      if (
        options?.requiredConfirmText &&
        options.providedConfirmText !== options.requiredConfirmText
      ) {
        toast({
          title: "Confirmation required",
          description: `Type "${options.requiredConfirmText}" to confirm this action.`,
          variant: "destructive",
        });
        return false;
      }

      return true;
    },
    [toast],
  );

  const flushEvents = useCallback(() => {
    const queue = [...eventQueueRef.current];
    eventQueueRef.current = [];
    if (queue.length === 0) return;

    messagesReceivedRef.current += queue.length;
    OpenClawStore.setState((prev) => ({
      connectionInfo: {
        ...prev.connectionInfo,
        messagesReceived: messagesReceivedRef.current,
      },
    }));

    OpenClawStore.setState((prev) => {
      let nextState = { ...prev };

      queue.forEach((event) => {
        nextState = {
          ...nextState,
          debug: {
            ...nextState.debug,
            eventBuffer: [
              {
                id: crypto.randomUUID(),
                event: event.event,
                payload: event.payload,
                ts: new Date().toISOString(),
              },
              ...nextState.debug.eventBuffer,
            ].slice(0, 500),
          },
        };

        const activity = mapActivityFromEvent(event);
        if (activity) {
          nextState = {
            ...nextState,
            activities: [activity, ...nextState.activities].slice(0, 200),
          };
        }

        if (event.event === "chat") {
          const payload = asRecord(event.payload);
          const session = asRecord(payload.session);
          const sessionKeyValue =
            payload.sessionKey ?? session.key ?? payload.sessionId;
          const sessionKey = typeof sessionKeyValue === 'string' ? sessionKeyValue : null;
          if (sessionKey) {
            const message = mapChatMessage(asRecord(payload.message ?? payload));
            const existing = nextState.chatBySession[sessionKey] ?? [];
            nextState = {
              ...nextState,
              chatBySession: {
                ...nextState.chatBySession,
                [sessionKey]: [...existing, message].slice(-500),
              },
              sessions: nextState.sessions.map((s) =>
                s.sessionKey === sessionKey
                  ? {
                      ...s,
                      transcript: [
                        ...(s.transcript ?? []),
                        message,
                      ].slice(-500),
                    }
                  : s,
              ),
            };
          }
        }

        if (event.event === "agent") {
          const payload = asRecord(event.payload);
          const mission = mapMission(payload);
          nextState = {
            ...nextState,
            missions: mergeById(
              nextState.missions,
              [mission],
              (next, existing) => mapMission(next as unknown as JsonRecord, existing),
            ),
          };
        }

        if (event.event === "presence") {
          const payload = asRecord(event.payload);
          const agentsPayload = payload.agents ?? payload.presence ?? [];
          if (Array.isArray(agentsPayload)) {
            // Only update agents already known from agents.list — don't add
            // connected WebSocket clients (operators/nodes) as new agents.
            const knownIds = new Set(nextState.agents.map((a) => a.id));
            const updates = agentsPayload
              .map((item) => asRecord(item))
              .filter((item) =>
                knownIds.has(String(item.id ?? item.agentId ?? "")),
              )
              .map((item) => mapAgent(item));
            if (updates.length > 0) {
              nextState = {
                ...nextState,
                agents: mergeById(nextState.agents, updates, (next, existing) =>
                  mapAgent(next as unknown as JsonRecord, existing),
                ),
              };
            }
          }
        }

        if (event.event === "health") {
          const payload = asRecord(event.payload);
          nextState = {
            ...nextState,
            systemStatus: mapSystemStatus(payload, nextState.systemStatus),
          };
        }

        if (event.event === "exec.approval.requested") {
          const payload = asRecord(event.payload);
          const approval = mapApproval({ ...payload, source: "event" });
          nextState = {
            ...nextState,
            approvals: mergeById(
              nextState.approvals,
              [approval],
              (next) => next,
            ),
          };
        }

        if (event.event === "session.start") {
          const payload = asRecord(event.payload);
          const session = mapSession(payload);
          nextState = {
            ...nextState,
            sessions: mergeById(
              nextState.sessions,
              [session],
              (next, existing) => mapSession(next as unknown as JsonRecord, existing),
            ),
          };
        }

        if (event.event === "session.end") {
          const payload = asRecord(event.payload);
          const sessionKey = payload?.sessionKey ?? payload?.key ?? payload?.id;
          if (sessionKey) {
            nextState = {
              ...nextState,
              sessions: nextState.sessions.map((session) =>
                session.sessionKey === sessionKey || session.id === sessionKey
                  ? { ...session, status: "closed" as const }
                  : session,
              ),
            };
          }
        }

        if (event.event === "skill.updated") {
          const payload = asRecord(event.payload);
          const updatedSkill = mapSkill(payload);
          nextState = {
            ...nextState,
            skills: mergeById(
              nextState.skills,
              [updatedSkill],
              (next, existing) => mapSkill(next as unknown as JsonRecord, existing),
            ),
          };
        }

        if (event.event === "node.status") {
          const payload = asRecord(event.payload);
          const updatedNode = mapNode(payload);
          nextState = {
            ...nextState,
            nodes: nextState.nodes.some((n) => n.id === updatedNode.id)
              ? nextState.nodes.map((n) =>
                  n.id === updatedNode.id ? updatedNode : n,
                )
              : [...nextState.nodes, updatedNode],
          };
        }

        if (event.event === "logs.line") {
          const payload = asRecord(event.payload);
          const entry: LogEntry = {
            id: String(
              payload?.id ?? `log-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
            ),
            ts: String(payload?.ts ?? new Date().toISOString()),
            level: isLogLevel(payload?.level) ? payload.level : "info",
            source: String(payload?.source ?? "gateway"),
            message: String(
              payload?.message ??
              (typeof payload === "string"
                ? payload
                : JSON.stringify(payload ?? {}))
            ),
            metadata: payload,
          };
          nextState = {
            ...nextState,
            logs: {
              ...nextState.logs,
              entries: [entry, ...nextState.logs.entries].slice(0, 5000),
            },
          };
        }

        if (event.event === "update.done") {
          const payload = asRecord(event.payload);
          const modeValue = payload?.mode;
          const report: UpdateReport = {
            id: String(payload?.id ?? `update-${Date.now()}`),
            mode: modeValue === 'package' || modeValue === 'git' ? modeValue : 'package',
            status: payload?.ok ? "ok" : "error",
            startedAt: String(payload?.startedAt ?? new Date().toISOString()),
            completedAt: String(payload?.completedAt ?? new Date().toISOString()),
            output: String(payload?.output ?? ""),
            restartRequired: Boolean(payload?.restartRequired),
          };

          nextState = {
            ...nextState,
            update: {
              latest: report,
              history: [report, ...nextState.update.history].slice(0, 50),
            },
          };
        }
      });

      nextState = {
        ...nextState,
        lastSyncAt: new Date().toISOString(),
        systemStatus: {
          ...nextState.systemStatus,
          tasksInQueue: nextState.missions.filter(
            (mission) => mission.status !== "DONE",
          ).length,
          activeAgents: nextState.agents.filter(
            (agent) => agent.status !== "OFFLINE",
          ).length,
        },
      };

      return nextState;
    });
  }, []);

  const enqueueEvent = useCallback(
    (event: GatewayEvent) => {
      eventQueueRef.current.push(event);
      if (rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(() => {
          rafRef.current = null;
          flushEvents();
        });
      }
    },
    [flushEvents],
  );

  const updateConnectionInfo = useCallback(
    (updates: Partial<import("@/config/gateway").ConnectionInfo>) => {
      OpenClawStore.setState((prev) => ({
        connectionInfo: {
          ...prev.connectionInfo,
          ...updates,
          isDemoMode:
            updates.status === "connected"
              ? false
              : prev.connectionInfo.isDemoMode,
        },
        systemStatus: {
          ...prev.systemStatus,
          gatewayConnected: updates.status
            ? updates.status === "connected"
            : prev.systemStatus.gatewayConnected,
          gatewayUrl: settings.url ?? prev.systemStatus.gatewayUrl,
        },
      }));
    },
    [settings.url],
  );

  const scheduleReconnect = useCallback(() => {
    const client = clientRef.current;
    if (!client) return;
    if (reconnectAttemptsRef.current >= settings.reconnect.maxAttempts) {
      updateConnectionInfo({
        status: "disconnected",
        lastError: "Max reconnect attempts reached",
      });
      return;
    }

    const delay = Math.min(
      settings.reconnect.baseDelay *
        Math.pow(
          settings.reconnect.backoffMultiplier,
          reconnectAttemptsRef.current,
        ),
      settings.reconnect.maxDelay,
    );
    reconnectAttemptsRef.current += 1;
    updateConnectionInfo({
      status: "reconnecting",
      reconnectAttempts: reconnectAttemptsRef.current,
    });

    if (reconnectTimeoutRef.current) {
      window.clearTimeout(reconnectTimeoutRef.current);
    }

    reconnectTimeoutRef.current = window.setTimeout(() => {
      client.connect();
    }, delay);
  }, [settings.reconnect, updateConnectionInfo]);

  const handleHello = useCallback(
    (payload: unknown) => {
      const parsed = helloOkSchema.safeParse(payload);
      if (!parsed.success) return;

      const hello = parsed.data as HelloOk;
      const derived = deriveCapabilitiesFromHello(payload);
      capabilitiesRef.current = derived;

      OpenClawStore.setState((prev) => ({
        activeScopes: derived.scopes,
        methodSupport: derived.methods,
        lastSyncAt: new Date().toISOString(),
        overview: {
          ...prev.overview,
          presence: Array.isArray(hello.snapshot?.presence)
            ? asRecordArray(hello.snapshot?.presence)
            : prev.overview.presence,
        },
      }));

      if (
        hello.auth?.deviceToken &&
        hello.auth.deviceToken !== settings.deviceToken
      ) {
        updateSettings({ deviceToken: hello.auth.deviceToken });
      }

      updateConnectionInfo({
        devicePaired: Boolean(hello.auth?.deviceToken),
        policyTickIntervalMs: hello.policy?.tickIntervalMs ?? null,
      });

      if (hello.snapshot?.health) {
        OpenClawStore.setState((prev) => ({
          systemStatus: mapSystemStatus(
            asRecord(hello.snapshot?.health),
            prev.systemStatus,
          ),
        }));
      }

      if (hello.snapshot?.presence) {
        const presenceEntries = Array.isArray(hello.snapshot.presence)
          ? hello.snapshot.presence
          : [];
        if (presenceEntries.length > 0) {
          OpenClawStore.setState((prev) => ({
            agents: mergeById(
              prev.agents,
              presenceEntries
                .map((item) => asRecord(item))
                .filter((item) =>
                  prev.agents.some(
                    (agent) => agent.id === String(item.id ?? item.agentId ?? ""),
                  ),
                )
                .map((item) => mapAgent(item)),
              (next, existing) => mapAgent(next as unknown as JsonRecord, existing),
            ),
          }));
        }
      }
    },
    [settings.deviceToken, updateSettings, updateConnectionInfo],
  );

  const refreshAll = useCallback(async () => {
    const client = clientRef.current;
    if (!client) return;
    const status = OpenClawStore.getState().connectionInfo.status;
    if (status !== "connected") {
      client.connect();
      return;
    }

    const warnings: string[] = [];
    const refreshErrors: GatewayErrorDetails[] = [];
    let successCount = 0;
    let approvalsListSupported: boolean | null =
      OpenClawStore.getState().connectionInfo.approvalsListSupported;

    const healthResult = await refreshDomain("health", () =>
      client.call("health"),
    );
    if (healthResult.ok) {
      successCount += 1;
      OpenClawStore.setState((prev) => ({
        systemStatus: mapSystemStatus(
          asRecord(healthResult.payload),
          prev.systemStatus,
        ),
      }));
    } else {
      warnings.push(healthResult.warning);
      refreshErrors.push(healthResult.error);
    }

    const agentsResult = await refreshDomain("agents", () =>
      client.call("agents.list"),
    );
    if (agentsResult.ok) {
      successCount += 1;
      const agentRows = asRecord(agentsResult.payload).agents ?? [];
      if (Array.isArray(agentRows) && agentRows.length > 0) {
        const agents = asRecordArray(agentRows).map((row) =>
          mapAgentFromConfig(row as { id: string; name?: string; role?: string }),
        );
        OpenClawStore.setState((prev) => ({
          agents: mergeById(prev.agents, agents, (next, existing) =>
            mapAgentFromConfig(next, existing),
          ),
        }));
      } else {
        warnings.push(
          "agents: gateway returned no configured agents; ignoring presence-only clients",
        );
      }
    } else {
      warnings.push(agentsResult.warning);
      refreshErrors.push(agentsResult.error);
    }

    const sessionsResult = await refreshDomain("sessions", () =>
      client.call("sessions.list"),
    );
    if (sessionsResult.ok) {
      successCount += 1;
      const sessions = sessionsResult.payload;
      const sessionList = Array.isArray(sessions)
        ? sessions
        : (asRecord(sessions).sessions ?? []);
      if (Array.isArray(sessionList)) {
        const mappedSessions = asRecordArray(sessionList).map((session) =>
          mapSession(session),
        );
        OpenClawStore.setState((prev) => ({
          sessions: mergeById(prev.sessions, mappedSessions, (next, existing) =>
            mapSession(next as unknown as JsonRecord, existing),
          ),
          selectedSessionKey:
            prev.selectedSessionKey ?? mappedSessions[0]?.sessionKey,
          chatBySession: mappedSessions.reduce(
            (acc, session) => {
              acc[session.sessionKey] = session.transcript ?? [];
              return acc;
            },
            { ...prev.chatBySession },
          ),
        }));
      }
    } else {
      warnings.push(sessionsResult.warning);
      refreshErrors.push(sessionsResult.error);
    }

    const skillsResult = await refreshDomain("skills", () =>
      callWithFallback(client, [
        { method: "skills.status" },
        { method: "skills.list" },
      ]),
    );
    if (skillsResult.ok) {
      successCount += 1;
      const skillsPayload = skillsResult.payload.payload;
      const skillsList = Array.isArray(skillsPayload)
        ? skillsPayload
        : (asRecord(skillsPayload).skills ?? []);
      if (Array.isArray(skillsList)) {
        const mappedSkills = asRecordArray(skillsList).map((skill) =>
          mapSkill(skill),
        );
        OpenClawStore.setState((prev) => ({
          skills: mergeById(prev.skills, mappedSkills, (next, existing) =>
            mapSkill(next as unknown as JsonRecord, existing),
          ),
        }));
      }
    } else {
      warnings.push(skillsResult.warning);
      refreshErrors.push(skillsResult.error);
    }

    const nodesResult = await refreshDomain("nodes", () =>
      client.call("node.list"),
    );
    if (nodesResult.ok) {
      successCount += 1;
      const nodesPayload = nodesResult.payload;
      const nodeList = Array.isArray(nodesPayload)
        ? nodesPayload
        : (asRecord(nodesPayload).nodes ?? []);
      if (Array.isArray(nodeList)) {
        const mappedNodes = asRecordArray(nodeList).map((node) => mapNode(node));
        OpenClawStore.setState({ nodes: mappedNodes });
      }
    } else {
      warnings.push(nodesResult.warning);
      refreshErrors.push(nodesResult.error);
    }

    const approvalsResult = await refreshDomain("approvals", () =>
      callWithFallback(client, [
        { method: "exec.approvals.list" },
        { method: "exec.approvals.get" },
      ]),
    );
    if (approvalsResult.ok) {
      successCount += 1;
      const approvalsPayload = approvalsResult.payload.payload;
      const approvalList = Array.isArray(approvalsPayload)
        ? approvalsPayload
        : Array.isArray(asRecord(approvalsPayload).approvals)
          ? asRecord(approvalsPayload).approvals
          : Array.isArray(asRecord(approvalsPayload).pending)
            ? asRecord(approvalsPayload).pending
            : null;

      if (approvalList) {
        approvalsListSupported = true;
        const mappedApprovals = asRecordArray(approvalList).map((approval) =>
          mapApproval({ ...approval, source: "list" }),
        );
        OpenClawStore.setState({ approvals: mappedApprovals });
      } else {
        approvalsListSupported = false;
        warnings.push(
          "approvals: pending approvals list unsupported by this gateway; showing event-driven approvals only",
        );
      }
    } else {
      const kind = approvalsResult.error.kind;
      if (kind === "method_not_found") {
        approvalsListSupported = false;
        warnings.push(
          "approvals: pending approvals list unsupported by this gateway; showing event-driven approvals only",
        );
      } else {
        warnings.push(approvalsResult.warning);
        refreshErrors.push(approvalsResult.error);
      }
    }

    const statusResult = await refreshDomain("status", () =>
      callWithFallbackRpc(client, [{ method: "status" }, { method: "health" }]),
    );
    if (statusResult.ok) {
      successCount += 1;
      OpenClawStore.setState((prev) => ({
        overview: {
          ...prev.overview,
          statusPayload: asRecord(statusResult.payload).payload
            ? asRecord(asRecord(statusResult.payload).payload)
            : {},
        },
      }));
    }

    const modelsResult = await refreshDomain("models", () =>
      client.call("models.list"),
    );
    if (modelsResult.ok) {
      OpenClawStore.setState((prev) => ({
        overview: {
          ...prev.overview,
          models: Array.isArray(modelsResult.payload)
            ? asRecordArray(modelsResult.payload)
            : asRecordArray(asRecord(modelsResult.payload).models),
        },
      }));
    }

    const channelsResult = await refreshDomain("channels", () =>
      client.call("channels.status"),
    );
    if (channelsResult.ok) {
      OpenClawStore.setState((prev) => ({
        channels: {
          ...prev.channels,
          list: Array.isArray(channelsResult.payload)
            ? (channelsResult.payload as ChannelInfo[])
            : ((asRecord(channelsResult.payload).channels as ChannelInfo[]) ?? []),
        },
      }) as Partial<import("@/openclaw/store").OpenClawState>);
    }

    const cronResult = await refreshDomain("cron", () => client.call("cron.list"));
    if (cronResult.ok) {
      OpenClawStore.setState((prev) => ({
        cron: {
          ...prev.cron,
          jobs: Array.isArray(cronResult.payload)
            ? (cronResult.payload as CronJob[])
            : ((asRecord(cronResult.payload).jobs as CronJob[]) ?? []),
          runs: Array.isArray(asRecord(cronResult.payload).runs)
            ? ((asRecord(cronResult.payload).runs as CronRun[]) ?? [])
            : prev.cron.runs,
        },
      }) as Partial<import("@/openclaw/store").OpenClawState>);
    }

    const configResult = await refreshDomain("config", () =>
      callWithFallbackRpc(client, [
        { method: "config.get" },
        { method: "config.patch" },
      ]),
    );
    if (configResult.ok) {
      OpenClawStore.setState((prev) => ({
        config: {
          ...prev.config,
          value: asRecord(configResult.payload).payload
            ? asRecord(asRecord(configResult.payload).payload)
            : {},
          baseHash:
            (asRecord(asRecord(configResult.payload).payload).baseHash as string | undefined) ??
            (asRecord(asRecord(configResult.payload).payload).hash as string | undefined) ??
            prev.config.baseHash,
        },
      }));
    }

    const configSchemaResult = await refreshDomain("config.schema", () =>
      client.call("config.schema"),
    );
    if (configSchemaResult.ok) {
      OpenClawStore.setState((prev) => ({
        config: {
          ...prev.config,
          schema: asRecord(configSchemaResult.payload).schema
            ? (asRecord(configSchemaResult.payload).schema as Record<string, unknown>)
            : asRecord(configSchemaResult.payload),
        },
      }));
    }

    const approvalPolicyResult = await refreshDomain("approvals.policy", () =>
      client.call("exec.approvals.policy.get"),
    );
    if (approvalPolicyResult.ok) {
      const policyPayload = asRecord(approvalPolicyResult.payload);
      const policyData = asRecord(policyPayload.policy ?? approvalPolicyResult.payload);
      OpenClawStore.setState((prev) => ({
        approvalPolicy: {
          ...prev.approvalPolicy,
          ...policyData,
        },
      }) as Partial<import("@/openclaw/store").OpenClawState>);
    }

    const approvalAllowlistResult = await refreshDomain(
      "approvals.allowlist",
      () => client.call("exec.approvals.allowlist.get"),
    );
    if (approvalAllowlistResult.ok) {
      const patterns = Array.isArray(
        asRecord(approvalAllowlistResult.payload).patterns,
      )
        ? (asRecord(approvalAllowlistResult.payload).patterns as string[])
        : Array.isArray(approvalAllowlistResult.payload)
          ? (approvalAllowlistResult.payload as string[])
          : [];
      OpenClawStore.setState({
        approvalAllowlist: patterns.map((pattern) => ({
          id: crypto.randomUUID(),
          pattern,
        })),
      });
    }

    // Enrich agents with session activity counts and token rollup
    OpenClawStore.setState((prev) => {
      const sessionCountByAgent = new Map<string, number>();
      const tokensByAgent = new Map<string, number>();
      const recentActivityByAgent = new Map<string, Date>();
      for (const session of prev.sessions) {
        // Extract agent ID from session key (format: "agent:<agentId>:...")
        const match = session.sessionKey.match(/^agent:([^:]+):/);
        const agentId = match?.[1] ?? session.agentId;
        sessionCountByAgent.set(
          agentId,
          (sessionCountByAgent.get(agentId) ?? 0) + 1,
        );
        tokensByAgent.set(
          agentId,
          (tokensByAgent.get(agentId) ?? 0) + session.tokensUsed,
        );
        const existing = recentActivityByAgent.get(agentId);
        if (!existing || session.updatedAt > existing) {
          recentActivityByAgent.set(agentId, session.updatedAt);
        }
      }

      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
      const agents = prev.agents.map((agent) => {
        const count = sessionCountByAgent.get(agent.id) ?? 0;
        const tokens = tokensByAgent.get(agent.id) ?? 0;
        const lastActivity = recentActivityByAgent.get(agent.id);
        const nextStatus: typeof agent.status =
          lastActivity && lastActivity > fiveMinutesAgo
            ? "WORKING"
            : count > 0
              ? "IDLE"
              : agent.status;
        return {
          ...agent,
          activeSessions: count,
          totalTokens: tokens,
          status: nextStatus,
        };
      });

      return {
        agents,
        systemStatus: {
          ...prev.systemStatus,
          tasksInQueue: prev.missions.filter(
            (mission) => mission.status !== "DONE",
          ).length,
          activeAgents: agents.filter((agent) => agent.status !== "OFFLINE")
            .length,
          totalSessions: prev.sessions.length,
        },
      };
    });

    updateConnectionInfo({
      approvalsListSupported,
      lastRefreshWarnings: warnings,
      lastError: warnings.length > 0 ? warnings.join(" | ") : null,
    });

    if (successCount === 0 && refreshErrors.length > 0) {
      toast({
        title: refreshErrors[0].title,
        description: refreshErrors[0].hint,
        variant: "destructive",
      });
    }
  }, [updateConnectionInfo, toast]);

  useEffect(() => {
    const client = new OpenClawClient({
      settings,
      onConnectionInfo: updateConnectionInfo,
      onEvent: enqueueEvent,
      onSeqGap: () => {
        refreshAll();
      },
      onHello: handleHello,
      onError: (error) => {
        const details = describeGatewayError(error);
        updateConnectionInfo({
          lastError: `${details.title}: ${details.hint}`,
          status: "disconnected",
        });
      },
    });

    clientRef.current = client;
    client.connect();

    return () => {
      if (reconnectTimeoutRef.current) {
        window.clearTimeout(reconnectTimeoutRef.current);
      }
      client.disconnect();
    };
  }, [
    settings,
    updateConnectionInfo,
    enqueueEvent,
    refreshAll,
    handleHello,
  ]);

  useEffect(() => {
    let lastStatus = OpenClawStore.getState().connectionInfo.status;
    const unsubscribe = OpenClawStore.subscribe(() => {
      const status = OpenClawStore.getState().connectionInfo.status;
      if (status === "connected" && lastStatus !== "connected") {
        lastStatus = status;
        reconnectAttemptsRef.current = 0;
        if (reconnectTimeoutRef.current) {
          window.clearTimeout(reconnectTimeoutRef.current);
        }
        messagesReceivedRef.current = 0;
        OpenClawStore.setState((prev) => ({
          connectionInfo: {
            ...prev.connectionInfo,
            messagesReceived: 0,
          },
        }));

        // On first successful connect, clear demo data before hydrating from gateway
        if (!hasHydratedFromGatewayRef.current) {
          hasHydratedFromGatewayRef.current = true;
          clearDemoDataForRealConnection();
        }

        refreshAll();
        return;
      }
      if (status === "disconnected" && lastStatus !== "disconnected") {
        lastStatus = status;
        scheduleReconnect();
        return;
      }
      lastStatus = status;
    });
    return () => {
      unsubscribe();
    };
  }, [refreshAll, scheduleReconnect]);

  useEffect(() => {
    let lastStatus = OpenClawStore.getState().connectionInfo.status;
    const unsubscribe = OpenClawStore.subscribe(() => {
      const { status, isDemoMode } = OpenClawStore.getState().connectionInfo;
      if (
        status === "disconnected" &&
        lastStatus !== "disconnected" &&
        !settings.deviceToken &&
        !isDemoMode
      ) {
        lastStatus = status;
        resetToDemoState();
        return;
      }
      lastStatus = status;
    });
    return () => {
      unsubscribe();
    };
  }, [settings.deviceToken]);

  const sendMission = useCallback(
    async (input: string, sessionKey?: string) => {
      const client = clientRef.current;
      if (!client) return;

      const status = OpenClawStore.getState().connectionInfo.status;
      if (status !== "connected") {
        toast({
          title: "Gateway not connected",
          description: "Waiting for OpenClaw Gateway connection.",
          variant: "destructive",
        });
        client.connect();
        return;
      }

      const trimmed = input.trim();
      if (!trimmed) return;

      try {
        client.connect();
        if (sessionKey) {
          const response = await client.call(
            "chat.send",
            { sessionKey, text: trimmed },
            { idempotencyKey: crypto.randomUUID() },
          );
          const responsePayload =
            response && typeof response === "object"
              ? (response as Record<string, unknown>)
              : null;
          const responseId =
            responsePayload?.runId ??
            responsePayload?.id ??
            responsePayload?.sessionKey;
          if (responseId) {
            const mission = mapMission({
              ...responsePayload,
              input: trimmed,
            });
            OpenClawStore.setState((prev) => ({
              missions: mergeById(prev.missions, [mission], (next, existing) =>
                mapMission(next as unknown as JsonRecord, existing),
              ),
            }));
            return;
          }
        } else {
          const response = await client.call(
            "agent",
            { input: trimmed },
            { idempotencyKey: crypto.randomUUID() },
          );
          const responsePayload =
            response && typeof response === "object"
              ? (response as Record<string, unknown>)
              : null;
          const responseId =
            responsePayload?.runId ??
            responsePayload?.id ??
            responsePayload?.sessionKey;
          if (responseId) {
            const mission = mapMission({
              ...responsePayload,
              input: trimmed,
            });
            OpenClawStore.setState((prev) => ({
              missions: mergeById(prev.missions, [mission], (next, existing) =>
                mapMission(next as unknown as JsonRecord, existing),
              ),
            }));
            return;
          }
        }

        const optimisticMission = mapMission({
          id: `local-${Date.now()}`,
          title: trimmed,
          status: "queued",
          createdAt: new Date(),
        });

        OpenClawStore.setState((prev) => ({
          missions: [optimisticMission, ...prev.missions],
        }));
      } catch (error) {
        toast({
          title: "Mission failed",
          description:
            error instanceof Error ? error.message : "Unable to start mission",
          variant: "destructive",
        });
      }
    },
    [toast],
  );

  const abortChat = useCallback(
    async (sessionKey: string) => {
      const client = clientRef.current;
      if (!client) return;
      if (!guardAction("Abort chat", "chat.abort")) return;

      appendAudit("chat.abort", "started", `session=${sessionKey}`);
      try {
        await client.call("chat.abort", { sessionKey });
        appendAudit("chat.abort", "success", `session=${sessionKey}`);
        toast({
          title: "Chat aborted",
          description: `Stopped active run for ${sessionKey}.`,
        });
      } catch (error) {
        const details = classifyRpcError(error);
        appendAudit("chat.abort", "failure", details.message);
        toast({
          title: "Abort failed",
          description: `${details.message}. ${details.hint}`,
          variant: "destructive",
        });
      }
    },
    [appendAudit, guardAction, toast],
  );

  const injectChat = useCallback(
    async (sessionKey: string, role: "system" | "tool", content: string) => {
      const client = clientRef.current;
      if (!client) return;
      if (!guardAction("Inject chat message", "chat.inject")) return;

      const trimmed = content.trim();
      if (!trimmed) return;

      appendAudit("chat.inject", "started", `session=${sessionKey}`);
      try {
        await client.call("chat.inject", {
          sessionKey,
          message: { role, content: trimmed },
        }, { idempotencyKey: crypto.randomUUID() });
        appendAudit("chat.inject", "success", `session=${sessionKey}`);
        toast({
          title: "Message injected",
          description: `Injected ${role} message into ${sessionKey}.`,
        });
      } catch (error) {
        const details = classifyRpcError(error);
        appendAudit("chat.inject", "failure", details.message);
        toast({
          title: "Inject failed",
          description: `${details.message}. ${details.hint}`,
          variant: "destructive",
        });
      }
    },
    [appendAudit, guardAction, toast],
  );

  const toggleSkill = useCallback(
    async (skillId: string) => {
      const client = clientRef.current;
      if (!client) return;
      if (OpenClawStore.getState().connectionInfo.status !== "connected") {
        client.connect();
        return;
      }

      const previousSkills = OpenClawStore.getState().skills;
      const targetSkill = previousSkills.find((skill) => skill.id === skillId);
      if (!targetSkill) return;
      const nextEnabled = !targetSkill.enabled;
      const nextDisabled = !nextEnabled;

      OpenClawStore.setState({
        skills: previousSkills.map((skill) =>
          skill.id === skillId
            ? { ...skill, enabled: nextEnabled, disabled: nextDisabled }
            : skill,
        ),
      });

      try {
        const idempotencyKey = crypto.randomUUID();
        let usedLegacyToggle = false;
        const modernAttempts = [
          {
            skillKey: skillId,
            patch: [{ op: "replace", path: "/disabled", value: nextDisabled }],
          },
          {
            skillKey: skillId,
            config: { disabled: nextDisabled },
          },
          {
            skillKey: skillId,
            disabled: nextDisabled,
          },
        ];

        for (const params of modernAttempts) {
          try {
            await client.call("skills.update", params, { idempotencyKey });
            usedLegacyToggle = false;
            break;
          } catch (error) {
            const kind = extractErrorKind(error);
            const message =
              error instanceof Error
                ? error.message.toLowerCase()
                : String(error).toLowerCase();
            const isParamValidationError =
              message.includes("invalid skills.update params") ||
              message.includes("must have required property") ||
              message.includes("additional properties");

            if (kind === "method_not_found") {
              usedLegacyToggle = true;
              break;
            }
            if (isParamValidationError) {
              usedLegacyToggle = true;
              continue;
            }
            throw error;
          }
        }

        if (usedLegacyToggle) {
          await client.call(
            "skills.toggle",
            { id: skillId },
            { idempotencyKey },
          );
        }
      } catch (error) {
        OpenClawStore.setState({ skills: previousSkills });
        const details = describeGatewayError(error);
        toast({
          title: "Skill update failed",
          description: `${details.message}. ${details.hint}`,
          variant: "destructive",
        });
      }
    },
    [toast],
  );

  const installSkill = useCallback(
    async (skillKey: string) => {
      const client = clientRef.current;
      if (!client) return;
      if (!guardAction("Install skill", "skills.install")) return;
      appendAudit("skills.install", "started", skillKey);
      try {
        await client.call("skills.install", { skillKey }, {
          idempotencyKey: crypto.randomUUID(),
        });
        appendAudit("skills.install", "success", skillKey);
        toast({
          title: "Skill install requested",
          description: `Install started for ${skillKey}.`,
        });
        refreshAll();
      } catch (error) {
        const details = classifyRpcError(error);
        appendAudit("skills.install", "failure", details.message);
        toast({
          title: "Install failed",
          description: `${details.message}. ${details.hint}`,
          variant: "destructive",
        });
      }
    },
    [appendAudit, guardAction, refreshAll, toast],
  );

  const updateSkillConfig = useCallback(
    async (skillKey: string, config: Record<string, unknown>) => {
      const client = clientRef.current;
      if (!client) return;
      if (!guardAction("Update skill config", "skills.update")) return;
      appendAudit("skills.update", "started", skillKey);

      try {
        await callWithFallbackRpc(client, [
          {
            method: "skills.update",
            params: { skillKey, config },
          },
          {
            method: "skills.update",
            params: { skillKey, patch: config },
          },
        ]);
        appendAudit("skills.update", "success", skillKey);
        refreshAll();
      } catch (error) {
        const details = classifyRpcError(error);
        appendAudit("skills.update", "failure", details.message);
        toast({
          title: "Skill config update failed",
          description: `${details.message}. ${details.hint}`,
          variant: "destructive",
        });
      }
    },
    [appendAudit, guardAction, refreshAll, toast],
  );

  const setSelectedSession = useCallback((sessionKey: string) => {
    OpenClawStore.setState({ selectedSessionKey: sessionKey });
    const client = clientRef.current;
    if (!client) return;

    client
      .call("chat.history", { sessionKey })
      .then((history) => {
        const historyPayload = asRecord(history);
        const messages = Array.isArray(history)
          ? asRecordArray(history).map((item) => mapChatMessage(item))
          : asRecordArray(historyPayload.messages).map((item) =>
              mapChatMessage(item),
            );
        setChatForSession(sessionKey, messages);
      })
      .catch((err) => console.warn("chat.history failed:", err));
  }, []);

  const patchSession = useCallback(
    async (sessionKey: string, patch: Record<string, unknown>) => {
      const client = clientRef.current;
      if (!client) return;
      if (!guardAction("Patch session", "sessions.patch")) return;

      appendAudit("sessions.patch", "started", sessionKey);
      try {
        await client.call("sessions.patch", { sessionKey, patch }, { idempotencyKey: crypto.randomUUID() });
        appendAudit("sessions.patch", "success", sessionKey);
        OpenClawStore.setState((prev) => ({
          sessions: prev.sessions.map((session) =>
            session.sessionKey === sessionKey
              ? {
                  ...session,
                  metadata: {
                    ...(session.metadata ?? {}),
                    ...patch,
                  },
                }
              : session,
          ),
        }));
      } catch (error) {
        const details = classifyRpcError(error);
        appendAudit("sessions.patch", "failure", details.message);
        toast({
          title: "Session patch failed",
          description: `${details.message}. ${details.hint}`,
          variant: "destructive",
        });
      }
    },
    [appendAudit, guardAction, toast],
  );

  const deleteSession = useCallback(
    async (sessionKey: string, confirmToken: string) => {
      const client = clientRef.current;
      if (!client) return;
      if (
        !guardAction("Delete session", "sessions.delete", {
          requiredConfirmText: "DELETE SESSION",
          providedConfirmText: confirmToken,
        })
      ) {
        return;
      }

      appendAudit("sessions.delete", "started", sessionKey);
      try {
        await callWithFallbackRpc(client, [
          { method: "sessions.delete", params: { sessionKey } },
          { method: "sessions.patch", params: { sessionKey, patch: { closed: true } } },
        ]);
        appendAudit("sessions.delete", "success", sessionKey);
        OpenClawStore.setState((prev) => ({
          sessions: prev.sessions.filter((session) => session.sessionKey !== sessionKey),
          chatBySession: Object.fromEntries(
            Object.entries(prev.chatBySession).filter(([key]) => key !== sessionKey),
          ),
        }));
      } catch (error) {
        const details = classifyRpcError(error);
        appendAudit("sessions.delete", "failure", details.message);
        toast({
          title: "Delete session failed",
          description: `${details.message}. ${details.hint}`,
          variant: "destructive",
        });
      }
    },
    [appendAudit, guardAction, toast],
  );

  const refreshPresence = useCallback(async () => {
    const client = clientRef.current;
    if (!client) return;
    if (!guardAction("Refresh presence", "system-presence")) return;
    const result = await callWithFallbackRpc(client, [
      { method: "system-presence" },
      { method: "status" },
    ]).catch((error) => ({ error }));

    if ("error" in result) {
      const details = classifyRpcError(result.error);
      toast({
        title: "Presence refresh failed",
        description: `${details.message}. ${details.hint}`,
        variant: "destructive",
      });
      return;
    }

    const payload = asRecord(result.payload);
    const presence = Array.isArray(payload?.agents)
      ? payload.agents
      : Array.isArray(payload?.presence)
        ? payload.presence
        : [];
    OpenClawStore.setState((prev) => ({
      overview: {
        ...prev.overview,
        presence,
      },
    }));
  }, [guardAction, toast]);

  const listCron = useCallback(async () => {
    const client = clientRef.current;
    if (!client) return;
    if (!guardAction("List cron jobs", "cron.list")) return;
    const outcome = await callWithFallbackRpc(client, [{ method: "cron.list" }]).catch((error) => ({ error }));
    if ("error" in outcome) {
      const details = classifyRpcError(outcome.error);
      toast({
        title: "Cron refresh failed",
        description: `${details.message}. ${details.hint}`,
        variant: "destructive",
      });
      return;
    }
    const payload = asRecord(outcome.payload);
    const jobs = Array.isArray(payload) ? payload : payload?.jobs ?? [];
    const runs = Array.isArray(payload?.runs) ? payload.runs : [];
    OpenClawStore.setState((prev) => ({
      cron: {
        ...prev.cron,
        jobs: jobs as CronJob[],
        runs: runs as CronRun[],
      },
    }) as Partial<import("@/openclaw/store").OpenClawState>);
  }, [guardAction, toast]);

  const createCronJob = useCallback(
    async (job: Record<string, unknown>) => {
      const client = clientRef.current;
      if (!client) return;
      if (!guardAction("Create cron job", "cron.create")) return;
      appendAudit("cron.create", "started", JSON.stringify(job));
      try {
        await client.call("cron.create", job, {
          idempotencyKey: crypto.randomUUID(),
        });
        appendAudit("cron.create", "success");
        listCron();
      } catch (error) {
        const details = classifyRpcError(error);
        appendAudit("cron.create", "failure", details.message);
        toast({
          title: "Cron create failed",
          description: `${details.message}. ${details.hint}`,
          variant: "destructive",
        });
      }
    },
    [appendAudit, guardAction, listCron, toast],
  );

  const runCronJob = useCallback(
    async (jobId: string) => {
      const client = clientRef.current;
      if (!client) return;
      if (!guardAction("Run cron job", "cron.run")) return;
      appendAudit("cron.run", "started", jobId);
      try {
        await client.call("cron.run", { id: jobId });
        appendAudit("cron.run", "success", jobId);
        listCron();
      } catch (error) {
        const details = classifyRpcError(error);
        appendAudit("cron.run", "failure", details.message);
        toast({
          title: "Cron run failed",
          description: `${details.message}. ${details.hint}`,
          variant: "destructive",
        });
      }
    },
    [appendAudit, guardAction, listCron, toast],
  );

  const toggleCronJob = useCallback(
    async (jobId: string, enabled: boolean) => {
      const client = clientRef.current;
      if (!client) return;
      if (!guardAction("Toggle cron job", "cron.toggle")) return;
      try {
        await client.call("cron.toggle", { id: jobId, enabled }, { idempotencyKey: crypto.randomUUID() });
        listCron();
      } catch (error) {
        const details = classifyRpcError(error);
        toast({
          title: "Cron toggle failed",
          description: `${details.message}. ${details.hint}`,
          variant: "destructive",
        });
      }
    },
    [guardAction, listCron, toast],
  );

  const runWebLoginAction = useCallback(
    async (action: "start" | "status" | "abort", channelId: string) => {
      const client = clientRef.current;
      if (!client) return;
      const method =
        action === "start"
          ? "web.login.start"
          : action === "status"
            ? "web.login.status"
            : "web.login.abort";
      if (!guardAction(`Web login ${action}`, method)) return;

      const outcome = await client.call(method, { channelId }).catch((error) => ({ error }));
      const maybeFailure = outcome as { error?: unknown };
      if (maybeFailure.error) {
        const details = classifyRpcError(maybeFailure.error);
        toast({
          title: "Web login action failed",
          description: `${details.message}. ${details.hint}`,
          variant: "destructive",
        });
        return;
      }

      OpenClawStore.setState((prev) => ({
        channels: {
          ...prev.channels,
          loginState: outcome as Record<string, unknown>,
        },
      }));
    },
    [guardAction, toast],
  );

  const fetchConfig = useCallback(async () => {
    const client = clientRef.current;
    if (!client) return;
    if (!guardAction("Fetch config", "config.get")) return;
    try {
      const [config, schema] = await Promise.all([
        client.call("config.get"),
        client.call("config.schema").catch(() => null),
      ]);
      OpenClawStore.setState((prev) => ({
        config: {
          ...prev.config,
          value: (config as Record<string, unknown>) ?? {},
          schema: (schema as Record<string, unknown>) ?? prev.config.schema,
          baseHash:
            (asRecord(config).baseHash as string | undefined) ??
            (asRecord(config).hash as string | undefined) ??
            prev.config.baseHash,
        },
      }));
    } catch (error) {
      const details = classifyRpcError(error);
      toast({
        title: "Fetch config failed",
        description: `${details.message}. ${details.hint}`,
        variant: "destructive",
      });
    }
  }, [guardAction, toast]);

  const setConfig = useCallback(
    async (nextConfig: Record<string, unknown>) => {
      const client = clientRef.current;
      if (!client) return;
      if (!guardAction("Set config", "config.set")) return;
      try {
        await callWithFallbackRpc(client, [
          { method: "config.set", params: { value: nextConfig } },
          { method: "config.patch", params: nextConfig },
        ]);
        OpenClawStore.setState((prev) => ({
          config: {
            ...prev.config,
            value: nextConfig,
          },
        }));
      } catch (error) {
        const details = classifyRpcError(error);
        toast({
          title: "Set config failed",
          description: `${details.message}. ${details.hint}`,
          variant: "destructive",
        });
      }
    },
    [guardAction, toast],
  );

  const applyConfig = useCallback(
    async (confirmText: string) => {
      const client = clientRef.current;
      if (!client) return;
      if (
        !guardAction("Apply config", "config.apply", {
          requiredConfirmText: "APPLY CONFIG",
          providedConfirmText: confirmText,
        })
      ) {
        return;
      }
      appendAudit("config.apply", "started");
      try {
        const baseHash = OpenClawStore.getState().config.baseHash;
        await client.call("config.apply", {
          baseHash,
          requestedAt: new Date().toISOString(),
        });
        appendAudit("config.apply", "success");
        OpenClawStore.setState((prev) => ({
          config: {
            ...prev.config,
            lastAppliedAt: new Date().toISOString(),
          },
        }));
      } catch (error) {
        const details = classifyRpcError(error);
        appendAudit("config.apply", "failure", details.message);
        toast({
          title: "Apply config failed",
          description: `${details.message}. ${details.hint}`,
          variant: "destructive",
        });
      }
    },
    [appendAudit, guardAction, toast],
  );

  const tailLogs = useCallback(
    async (enabled: boolean) => {
      const client = clientRef.current;
      if (!client) return;
      if (enabled && !guardAction("Tail logs", "logs.tail")) return;

      try {
        if (enabled) {
          await client.call("logs.tail", {
            follow: true,
            levels: OpenClawStore.getState().logs.filter.levels,
          });
          logsStreamingRef.current = true;
          OpenClawStore.setState((prev) => ({
            logs: { ...prev.logs, streaming: true },
          }));
        } else {
          await client.call("logs.stop", {}).catch(() => undefined);
          logsStreamingRef.current = false;
          OpenClawStore.setState((prev) => ({
            logs: { ...prev.logs, streaming: false },
          }));
        }
      } catch (error) {
        const details = classifyRpcError(error);
        toast({
          title: "Logs tail action failed",
          description: `${details.message}. ${details.hint}`,
          variant: "destructive",
        });
      }
    },
    [guardAction, toast],
  );

  const runUpdate = useCallback(
    async (mode: "package" | "git", confirmText: string) => {
      const client = clientRef.current;
      if (!client) return;
      if (
        !guardAction("Run update", "update.run", {
          requiredConfirmText: "RUN UPDATE",
          providedConfirmText: confirmText,
        })
      ) {
        return;
      }
      appendAudit("update.run", "started", mode);
      try {
        const result = await client.call("update.run", { mode });
        const report = {
          id: crypto.randomUUID(),
          mode,
          status: "running" as const,
          startedAt: new Date().toISOString(),
          output: JSON.stringify(result),
        };
        OpenClawStore.setState((prev) => ({
          update: {
            latest: report,
            history: [report, ...prev.update.history].slice(0, 50),
          },
        }));
        appendAudit("update.run", "success", mode);
      } catch (error) {
        const details = classifyRpcError(error);
        appendAudit("update.run", "failure", details.message);
        toast({
          title: "Update failed",
          description: `${details.message}. ${details.hint}`,
          variant: "destructive",
        });
      }
    },
    [appendAudit, guardAction, toast],
  );

  const callDebugRpc = useCallback(
    async (method: string, params?: Record<string, unknown>) => {
      const client = clientRef.current;
      if (!client) return null;
      appendAudit("rpc.call", "started", method);
      try {
        const payload = await client.call(method, params);
        appendAudit("rpc.call", "success", method);
        OpenClawStore.setState((prev) => ({
          debug: {
            ...prev.debug,
            rpcHistory: [
              {
                id: crypto.randomUUID(),
                method,
                params,
                payload,
                ts: new Date().toISOString(),
              },
              ...prev.debug.rpcHistory,
            ].slice(0, 200),
          },
        }));
        return payload;
      } catch (error) {
        const details = classifyRpcError(error);
        appendAudit("rpc.call", "failure", details.message);
        throw error;
      }
    },
    [appendAudit],
  );

  const setApprovalPolicy = useCallback(
    async (mode: "ask" | "allowlist" | "auto") => {
      const client = clientRef.current;
      if (!client) return;
      if (!guardAction("Set approvals policy", "exec.approvals.policy.set"))
        return;
      try {
        await client.call("exec.approvals.policy.set", { mode }, { idempotencyKey: crypto.randomUUID() });
        OpenClawStore.setState({ approvalPolicy: { mode } });
      } catch (error) {
        const details = classifyRpcError(error);
        toast({
          title: "Policy update failed",
          description: `${details.message}. ${details.hint}`,
          variant: "destructive",
        });
      }
    },
    [guardAction, toast],
  );

  const setApprovalAllowlist = useCallback(
    async (patterns: string[]) => {
      const client = clientRef.current;
      if (!client) return;
      if (
        !guardAction("Set approval allowlist", "exec.approvals.allowlist.set")
      ) {
        return;
      }
      try {
        await client.call("exec.approvals.allowlist.set", { patterns }, { idempotencyKey: crypto.randomUUID() });
        OpenClawStore.setState({
          approvalAllowlist: patterns.map((pattern) => ({
            id: crypto.randomUUID(),
            pattern,
          })),
        });
      } catch (error) {
        const details = classifyRpcError(error);
        toast({
          title: "Allowlist update failed",
          description: `${details.message}. ${details.hint}`,
          variant: "destructive",
        });
      }
    },
    [guardAction, toast],
  );

  const updateMissionStatus = useCallback(
    (missionId: string, status: TaskStatus) => {
      OpenClawStore.setState((prev) => ({
        missions: prev.missions.map((mission) =>
          mission.id === missionId ? { ...mission, status } : mission,
        ),
      }));
    },
    [],
  );

  const reorderMissions = useCallback(
    (activeId: string, overId: string, status: TaskStatus) => {
      OpenClawStore.setState((prev) => {
        const columnMissions = prev.missions.filter(
          (mission) => mission.status === status,
        );
        const activeIndex = columnMissions.findIndex(
          (mission) => mission.id === activeId,
        );
        const overIndex = columnMissions.findIndex(
          (mission) => mission.id === overId,
        );
        if (activeIndex === -1 || overIndex === -1 || activeIndex === overIndex)
          return prev;

        const updated = [...columnMissions];
        const [moved] = updated.splice(activeIndex, 1);
        updated.splice(overIndex, 0, moved);

        const orderMap = new Map(
          updated.map((mission, index) => [mission.id, index]),
        );

        return {
          missions: prev.missions.map((mission) =>
            orderMap.has(mission.id)
              ? { ...mission, order: orderMap.get(mission.id)! }
              : mission,
          ),
        };
      });
    },
    [],
  );

  const deleteMission = useCallback((missionId: string) => {
    OpenClawStore.setState((prev) => ({
      missions: prev.missions.filter((mission) => mission.id !== missionId),
    }));
  }, []);

  const restoreMission = useCallback((mission: Task) => {
    OpenClawStore.setState((prev) => ({
      missions: prev.missions.some((item) => item.id === mission.id)
        ? prev.missions
        : [mission, ...prev.missions],
    }));
  }, []);

  const resolveApproval = useCallback(
    async (approvalId: string, decision: "approve" | "deny") => {
      const client = clientRef.current;
      if (!client) return;
      if (OpenClawStore.getState().connectionInfo.status !== "connected") {
        client.connect();
        return;
      }

      try {
        await client.call(
          "exec.approval.resolve",
          { id: approvalId, decision },
          { idempotencyKey: crypto.randomUUID() },
        );
        OpenClawStore.setState((prev) => ({
          approvals: prev.approvals.filter(
            (approval) => approval.id !== approvalId,
          ),
        }));
      } catch (error) {
        toast({
          title: "Approval failed",
          description:
            error instanceof Error
              ? error.message
              : "Unable to resolve approval",
          variant: "destructive",
        });
      }
    },
    [toast],
  );

  return useMemo(
    () => ({
      refreshAll,
      sendMission,
      abortChat,
      injectChat,
      toggleSkill,
      installSkill,
      updateSkillConfig,
      setSelectedSession,
      patchSession,
      deleteSession,
      refreshPresence,
      listCron,
      createCronJob,
      runCronJob,
      toggleCronJob,
      runWebLoginAction,
      fetchConfig,
      setConfig,
      applyConfig,
      tailLogs,
      runUpdate,
      callDebugRpc,
      setApprovalPolicy,
      setApprovalAllowlist,
      updateMissionStatus,
      reorderMissions,
      deleteMission,
      restoreMission,
      resolveApproval,
    }),
    [
      refreshAll,
      sendMission,
      abortChat,
      injectChat,
      toggleSkill,
      installSkill,
      updateSkillConfig,
      setSelectedSession,
      patchSession,
      deleteSession,
      refreshPresence,
      listCron,
      createCronJob,
      runCronJob,
      toggleCronJob,
      runWebLoginAction,
      fetchConfig,
      setConfig,
      applyConfig,
      tailLogs,
      runUpdate,
      callDebugRpc,
      setApprovalPolicy,
      setApprovalAllowlist,
      updateMissionStatus,
      reorderMissions,
      deleteMission,
      restoreMission,
      resolveApproval,
    ],
  );
}
