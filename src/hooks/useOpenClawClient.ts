import { useCallback, useEffect, useMemo, useRef } from "react";
import { useToast } from "@/hooks/use-toast";
import { OpenClawClient } from "@/openclaw/client";
import type { GatewayEvent, GatewayMethod, HelloOk } from "@/openclaw/protocol";
import { helloOkSchema } from "@/openclaw/protocol";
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

export interface OpenClawActions {
  refreshAll: () => Promise<void>;
  sendMission: (input: string, sessionKey?: string) => Promise<void>;
  toggleSkill: (skillId: string) => Promise<void>;
  setSelectedSession: (sessionKey: string) => void;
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
    error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();

  if (isMethodMissingError(message)) return "method_not_found";
  if (message.includes("missing scope")) return "missing_scope";
  if (message.includes("unauthorized") || message.includes("token")) return "auth";
  if (message.includes("timeout") || message.includes("timed out")) return "timeout";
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
        hint:
          "Device needs scope approval. Run: openclaw devices approve <deviceId> --scopes operator.read,operator.write,operator.approvals",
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
        hint:
          "Allow both http://localhost:8080 and http://127.0.0.1:8080 in gateway.controlUi.allowedOrigins",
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
    }
  | {
      ok: false;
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

  const enqueueEvent = useCallback((event: GatewayEvent) => {
    eventQueueRef.current.push(event);
    if (rafRef.current === null) {
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        flushEvents();
      });
    }
  }, []);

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
        const activity = mapActivityFromEvent(event);
        if (activity) {
          nextState = {
            ...nextState,
            activities: [activity, ...nextState.activities].slice(0, 200),
          };
        }

        if (event.event === "chat") {
          const payload = event.payload as any;
          const sessionKey =
            payload?.sessionKey ?? payload?.session?.key ?? payload?.sessionId;
          if (sessionKey) {
            const message = mapChatMessage(payload?.message ?? payload);
            const existing = nextState.chatBySession[sessionKey] ?? [];
            nextState = {
              ...nextState,
              chatBySession: {
                ...nextState.chatBySession,
                [sessionKey]: [...existing, message].slice(-500),
              },
              sessions: nextState.sessions.map((session) =>
                session.sessionKey === sessionKey
                  ? {
                      ...session,
                      transcript: [
                        ...(session.transcript ?? []),
                        message,
                      ].slice(-500),
                    }
                  : session,
              ),
            };
          }
        }

        if (event.event === "agent") {
          const payload = event.payload as any;
          const mission = mapMission(payload);
          nextState = {
            ...nextState,
            missions: mergeById(
              nextState.missions,
              [mission],
              (next, existing) => mapMission(next, existing),
            ),
          };
        }

        if (event.event === "presence") {
          const payload = event.payload as any;
          const agentsPayload = payload?.agents ?? payload?.presence ?? [];
          if (Array.isArray(agentsPayload)) {
            // Only update agents already known from agents.list — don't add
            // connected WebSocket clients (operators/nodes) as new agents.
            const knownIds = new Set(nextState.agents.map((a) => a.id));
            const updates = agentsPayload
              .filter((item: any) => knownIds.has(item?.id ?? item?.agentId))
              .map((item: any) => mapAgent(item));
            if (updates.length > 0) {
              nextState = {
                ...nextState,
                agents: mergeById(nextState.agents, updates, (next, existing) =>
                  mapAgent(next, existing),
                ),
              };
            }
          }
        }

        if (event.event === "health") {
          const payload = event.payload as any;
          nextState = {
            ...nextState,
            systemStatus: mapSystemStatus(payload, nextState.systemStatus),
          };
        }

        if (event.event === "exec.approval.requested") {
          const payload = event.payload as any;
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
      });

      nextState = {
        ...nextState,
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
            hello.snapshot?.health,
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
                .filter((item: any) =>
                  prev.agents.some((agent) => agent.id === (item?.id ?? item?.agentId)),
                )
                .map((item: any) => mapAgent(item)),
              (next, existing) => mapAgent(next, existing),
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

    const healthResult = await refreshDomain("health", () => client.call("health"));
    if (healthResult.ok) {
      successCount += 1;
      OpenClawStore.setState((prev) => ({
        systemStatus: mapSystemStatus(healthResult.payload as any, prev.systemStatus),
      }));
    } else {
      warnings.push(healthResult.warning);
      refreshErrors.push(healthResult.error);
    }

    const agentsResult = await refreshDomain("agents", () => client.call("agents.list"));
    if (agentsResult.ok) {
      successCount += 1;
      const agentRows = (agentsResult.payload as any)?.agents ?? [];
      if (Array.isArray(agentRows) && agentRows.length > 0) {
        const agents = agentRows.map((row: any) => mapAgentFromConfig(row));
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
        : ((sessions as any)?.sessions ?? []);
      if (Array.isArray(sessionList)) {
        const mappedSessions = (sessionList as any[]).map((session) =>
          mapSession(session),
        );
        OpenClawStore.setState((prev) => ({
          sessions: mergeById(prev.sessions, mappedSessions, (next, existing) =>
            mapSession(next, existing),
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

        const mappedMissions = mappedSessions.map((session) =>
          mapMission({
            id: session.id,
            sessionKey: session.sessionKey,
            status: session.status,
            title: session.metadata?.title ?? session.sessionKey,
            agentId: session.agentId,
            createdAt: session.createdAt,
            updatedAt: session.updatedAt,
          }),
        );

        OpenClawStore.setState((prev) => ({
          missions: mergeById(prev.missions, mappedMissions, (next, existing) =>
            mapMission(next, existing),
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
        : ((skillsPayload as any)?.skills ?? []);
      if (Array.isArray(skillsList)) {
        const mappedSkills = (skillsList as any[]).map((skill) => mapSkill(skill));
        OpenClawStore.setState((prev) => ({
          skills: mergeById(prev.skills, mappedSkills, (next, existing) =>
            mapSkill(next, existing),
          ),
        }));
      }
    } else {
      warnings.push(skillsResult.warning);
      refreshErrors.push(skillsResult.error);
    }

    const nodesResult = await refreshDomain("nodes", () => client.call("node.list"));
    if (nodesResult.ok) {
      successCount += 1;
      const nodesPayload = nodesResult.payload;
      const nodeList = Array.isArray(nodesPayload)
        ? nodesPayload
        : ((nodesPayload as any)?.nodes ?? []);
      if (Array.isArray(nodeList)) {
        const mappedNodes = (nodeList as any[]).map((node) => mapNode(node));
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
        : Array.isArray((approvalsPayload as any)?.approvals)
          ? (approvalsPayload as any).approvals
          : Array.isArray((approvalsPayload as any)?.pending)
            ? (approvalsPayload as any).pending
          : null;

      if (approvalList) {
        approvalsListSupported = true;
        const mappedApprovals = (approvalList as any[]).map((approval) =>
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

    // Enrich agents with session activity counts
    OpenClawStore.setState((prev) => {
      const sessionCountByAgent = new Map<string, number>();
      const recentActivityByAgent = new Map<string, Date>();
      for (const session of prev.sessions) {
        // Extract agent ID from session key (format: "agent:<agentId>:...")
        const match = session.sessionKey.match(/^agent:([^:]+):/);
        const agentId = match?.[1] ?? session.agentId;
        sessionCountByAgent.set(
          agentId,
          (sessionCountByAgent.get(agentId) ?? 0) + 1,
        );
        const existing = recentActivityByAgent.get(agentId);
        if (!existing || session.updatedAt > existing) {
          recentActivityByAgent.set(agentId, session.updatedAt);
        }
      }

      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
      const agents = prev.agents.map((agent) => {
        const count = sessionCountByAgent.get(agent.id) ?? 0;
        const lastActivity = recentActivityByAgent.get(agent.id);
        const nextStatus: typeof agent.status =
          lastActivity && lastActivity > fiveMinutesAgo
            ? "WORKING"
            : count > 0
              ? "IDLE"
              : agent.status;
        return { ...agent, activeSessions: count, status: nextStatus };
      });

      return {
        agents,
        systemStatus: {
          ...prev.systemStatus,
          tasksInQueue: prev.missions.filter((mission) => mission.status !== "DONE")
            .length,
          activeAgents: agents.filter((agent) => agent.status !== "OFFLINE").length,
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
    settings.url,
    settings.token,
    settings.deviceToken,
    settings.scopes,
    settings.client.instanceId,
    settings.client.version,
    settings.client.mode,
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
                mapMission(next, existing),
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
                mapMission(next, existing),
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
              error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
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
          await client.call("skills.toggle", { id: skillId }, { idempotencyKey });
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

  const setSelectedSession = useCallback((sessionKey: string) => {
    OpenClawStore.setState({ selectedSessionKey: sessionKey });
    const client = clientRef.current;
    if (!client) return;

    client
      .call("chat.history", { sessionKey })
      .then((history) => {
        const messages = Array.isArray(history)
          ? (history as any[]).map((item) => mapChatMessage(item))
          : ((history as any)?.messages ?? []).map((item: any) =>
              mapChatMessage(item),
            );
        setChatForSession(sessionKey, messages);
      })
      .catch(() => undefined);
  }, []);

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
      toggleSkill,
      setSelectedSession,
      updateMissionStatus,
      reorderMissions,
      deleteMission,
      restoreMission,
      resolveApproval,
    }),
    [
      refreshAll,
      sendMission,
      toggleSkill,
      setSelectedSession,
      updateMissionStatus,
      reorderMissions,
      deleteMission,
      restoreMission,
      resolveApproval,
    ],
  );
}
