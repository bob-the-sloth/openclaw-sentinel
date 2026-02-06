import { Page } from "@playwright/test";

/**
 * Mock OpenClaw Gateway WebSocket server for E2E testing.
 * Implements the protocol defined in src/openclaw/protocol.ts
 */

export interface MockGatewayState {
  agents?: Record<string, unknown>[];
  skills?: Record<string, unknown>[];
  sessions?: Record<string, unknown>[];
  missions?: Record<string, unknown>[];
  nodes?: Record<string, unknown>[];
  approvals?: Record<string, unknown>[];
  health?: Record<string, unknown>;
}

export interface MockGatewayOptions {
  initialState?: Partial<MockGatewayState>;
  supportedMethods?: string[];
}

const DEFAULT_STATE: MockGatewayState = {
  agents: [
    {
      id: "agent-001",
      name: "Claude Prime",
      emoji: "🧠",
      identity: {
        name: "Claude Prime",
        emoji: "🧠",
        vibe: "Test agent vibe",
      },
      role: "LEAD",
      status: "WORKING",
      activeSessions: 2,
      totalTokens: 150000,
      skills: ["nano-banana-pro"],
      createdAt: new Date().toISOString(),
      lastActive: new Date().toISOString(),
    },
    {
      id: "agent-002",
      name: "CodeForge",
      emoji: "⚡",
      identity: {
        name: "CodeForge",
        emoji: "⚡",
        vibe: "Code specialist",
      },
      role: "SPC",
      status: "IDLE",
      activeSessions: 0,
      totalTokens: 50000,
      skills: ["code-interpreter"],
      createdAt: new Date().toISOString(),
      lastActive: new Date().toISOString(),
    },
  ],
  skills: [
    {
      id: "nano-banana-pro",
      name: "Nano Banana Pro",
      description: "High-performance LLM skill",
      enabled: true,
      category: "llm",
      requirements: [
        { type: "api_key", name: "ANTHROPIC_API_KEY", installed: true },
      ],
      icon: "🍌",
      version: "2.1.0",
      author: "OpenClaw",
    },
    {
      id: "code-interpreter",
      name: "Code Interpreter",
      description: "Execute Python code in sandbox",
      enabled: true,
      category: "code",
      requirements: [{ type: "binary", name: "python3", installed: true }],
      icon: "🐍",
      version: "1.3.0",
      author: "OpenClaw",
    },
  ],
  sessions: [
    {
      id: "session-001",
      sessionKey: "sk-test123",
      agentId: "agent-001",
      origin: "cli",
      status: "active",
      tokensUsed: 1247,
      transcript: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ],
  missions: [],
  nodes: [],
  approvals: [
    {
      id: "approval-001",
      status: "pending",
      request: "Execute shell command: rm -rf /tmp/test",
      requestedAt: new Date().toISOString(),
    },
  ],
  health: {
    gatewayConnected: true,
    gatewayUrl: "ws://127.0.0.1:18789",
    activeAgents: 1,
    tasksInQueue: 0,
    totalSessions: 1,
    uptime: 1000 * 60 * 60,
    lastHealthCheck: new Date().toISOString(),
  },
};

const DEFAULT_SUPPORTED_METHODS = [
  "connect",
  "health",
  "system-presence",
  "agents.list",
  "sessions.list",
  "skills.status",
  "skills.list",
  "skills.update",
  "skills.toggle",
  "node.list",
  "exec.approvals.get",
  "exec.approvals.list",
  "exec.approval.resolve",
  "chat.history",
  "chat.send",
  "agent",
];

export async function installMockGateway(
  page: Page,
  options: MockGatewayOptions = {},
) {
  const state = { ...DEFAULT_STATE, ...options.initialState };
  const supportedMethods = new Set(
    options.supportedMethods ?? DEFAULT_SUPPORTED_METHODS,
  );

  await page.routeWebSocket("ws://127.0.0.1:18789", (ws) => {
    ws.onMessage((message) => {
      try {
        const frame = JSON.parse(message) as Partial<{
          type: string;
          id: string | number;
          method: string;
          params: Record<string, unknown>;
        }>;

        if (
          frame.type === "req" &&
          (typeof frame.id === "string" || typeof frame.id === "number") &&
          typeof frame.method === "string"
        ) {
          handleRequest(
            ws,
            {
              id: frame.id,
              method: frame.method,
              params: frame.params ?? {},
            },
            state,
            supportedMethods,
          );
        }
      } catch (error) {
        console.error("[MockGateway] Failed to parse message:", error);
      }
    });
  });
}

function handleRequest(
  ws: { send: (message: string) => void },
  frame: {
    id: string | number;
    method: string;
    params: Record<string, unknown>;
  },
  state: MockGatewayState,
  supportedMethods: Set<string>,
) {
  const { id, method, params } = frame;

  if (!supportedMethods.has(method)) {
    ws.send(
      JSON.stringify({
        type: "res",
        id,
        ok: false,
        error: {
          code: "METHOD_NOT_FOUND",
          message: `Method ${method} not implemented in mock`,
        },
      }),
    );
    return;
  }

  switch (method) {
    case "connect":
      // Respond with hello-ok
      ws.send(
        JSON.stringify({
          type: "res",
          id,
          ok: true,
          payload: {
            type: "hello-ok",
            auth: {
              deviceToken: "mock-device-token-123",
            },
            policy: {
              tickIntervalMs: 5000,
            },
            uptimeMs: 1000 * 60 * 60,
          },
        }),
      );

      // Emit hello-ok event
      setTimeout(() => {
        ws.send(
          JSON.stringify({
            type: "event",
            event: "hello-ok",
            payload: {
              auth: { deviceToken: "mock-device-token-123" },
              policy: { tickIntervalMs: 5000 },
            },
            seq: 1,
          }),
        );
      }, 10);
      break;

    case "health":
      ws.send(
        JSON.stringify({
          type: "res",
          id,
          ok: true,
          payload: state.health,
        }),
      );
      break;

    case "system-presence":
      ws.send(
        JSON.stringify({
          type: "res",
          id,
          ok: true,
          payload: {
            agents: state.agents,
            presence: state.agents,
          },
        }),
      );
      break;

    case "agents.list":
      ws.send(
        JSON.stringify({
          type: "res",
          id,
          ok: true,
          payload: {
            defaultId: state.agents?.[0]?.id ?? "agent-001",
            mainKey: "main",
            scope: "test",
            agents: (state.agents ?? []).map((a) => ({
              id: a.id,
              name: a.name,
              identity: a.identity
                ? {
                    name: a.identity.name,
                    emoji: a.identity.emoji,
                    theme: a.identity.vibe,
                  }
                : undefined,
            })),
          },
        }),
      );
      break;

    case "sessions.list":
      ws.send(
        JSON.stringify({
          type: "res",
          id,
          ok: true,
          payload: {
            sessions: state.sessions ?? [],
          },
        }),
      );
      break;

    case "skills.status":
      ws.send(
        JSON.stringify({
          type: "res",
          id,
          ok: true,
          payload: {
            skills: (state.skills ?? []).map((skill) => {
              const requirements = Array.isArray(skill.requirements)
                ? (skill.requirements as Array<{
                    type?: string;
                    name?: string;
                    installed?: boolean;
                  }>)
                : [];
              const bins: string[] = [];
              const env: string[] = [];
              const config: string[] = [];
              const missingBins: string[] = [];
              const missingEnv: string[] = [];
              const missingConfig: string[] = [];

              requirements.forEach((req) => {
                if (req.type === "binary") {
                  if (req.name) bins.push(req.name);
                  if (req.name && !req.installed) missingBins.push(req.name);
                } else if (req.type === "api_key") {
                  if (req.name) env.push(req.name);
                  if (req.name && !req.installed) missingEnv.push(req.name);
                } else {
                  if (req.name) config.push(req.name);
                  if (req.name && !req.installed) missingConfig.push(req.name);
                }
              });

              return {
                skillKey: skill.id,
                name: skill.name,
                description: skill.description,
                category: skill.category,
                disabled: !skill.enabled,
                eligible: requirements.every((req) => req.installed),
                emoji: skill.icon,
                source: "mock",
                requirements: {
                  bins,
                  anyBins: [],
                  env,
                  config,
                  os: [],
                },
                missing: {
                  bins: missingBins,
                  anyBins: [],
                  env: missingEnv,
                  config: missingConfig,
                  os: [],
                },
                configChecks: [],
              };
            }),
          },
        }),
      );
      break;

    case "skills.list":
      ws.send(
        JSON.stringify({
          type: "res",
          id,
          ok: true,
          payload: {
            skills: state.skills,
          },
        }),
      );
      break;

    case "skills.update": {
      const skillKey = params?.skillKey;
      if (skillKey && state.skills) {
        const skill = state.skills.find(
          (s) => (s.id as string | undefined) === skillKey,
        );
        if (skill) {
          const patch = Array.isArray(params?.patch)
            ? (params.patch as Array<{ path?: string; value?: unknown }>)
            : [];
          const patchDisabled = patch.find(
            (entry) => entry?.path === "/disabled",
          )?.value;
          const configDisabled =
            typeof params?.config?.disabled === "boolean"
              ? params.config.disabled
              : undefined;
          const directDisabled =
            typeof params?.disabled === "boolean" ? params.disabled : undefined;
          const nextDisabled =
            typeof patchDisabled === "boolean"
              ? patchDisabled
              : typeof configDisabled === "boolean"
                ? configDisabled
                : directDisabled;
          if (typeof nextDisabled === "boolean") {
            skill.enabled = !nextDisabled;
          }
        }
      }
      ws.send(
        JSON.stringify({
          type: "res",
          id,
          ok: true,
          payload: { ok: true, skillKey, config: params?.config ?? {} },
        }),
      );
      break;
    }

    case "skills.toggle": {
      const skillId = params?.id;
      if (skillId && state.skills) {
        const skill = state.skills.find(
          (s) => (s.id as string | undefined) === skillId,
        );
        if (skill) {
          skill.enabled = !skill.enabled;
        }
      }
      ws.send(
        JSON.stringify({
          type: "res",
          id,
          ok: true,
          payload: { success: true },
        }),
      );
      break;
    }

    case "node.list":
      ws.send(
        JSON.stringify({
          type: "res",
          id,
          ok: true,
          payload: {
            nodes: state.nodes,
          },
        }),
      );
      break;

    case "exec.approvals.list":
      ws.send(
        JSON.stringify({
          type: "res",
          id,
          ok: true,
          payload: {
            approvals: state.approvals,
          },
        }),
      );
      break;

    case "exec.approvals.get":
      ws.send(
        JSON.stringify({
          type: "res",
          id,
          ok: true,
          payload: {
            approvals: state.approvals,
            policy: { mode: "mock" },
          },
        }),
      );
      break;

    case "exec.approval.resolve": {
      const approvalId = params?.id;
      if (approvalId && state.approvals) {
        state.approvals = state.approvals.filter(
          (a) => (a.id as string | undefined) !== approvalId,
        );
      }
      ws.send(
        JSON.stringify({
          type: "res",
          id,
          ok: true,
          payload: { success: true },
        }),
      );
      break;
    }

    case "chat.history":
      ws.send(
        JSON.stringify({
          type: "res",
          id,
          ok: true,
          payload: {
            messages: [],
          },
        }),
      );
      break;

    case "chat.send":
      ws.send(
        JSON.stringify({
          type: "res",
          id,
          ok: true,
          payload: { success: true },
        }),
      );

      // Emit chat event
      setTimeout(() => {
        ws.send(
          JSON.stringify({
            type: "event",
            event: "chat",
            payload: {
              sessionKey: params?.sessionKey,
              message: {
                id: `msg-${Date.now()}`,
                role: "assistant",
                content: "Mock response",
                timestamp: new Date().toISOString(),
              },
            },
          }),
        );
      }, 100);
      break;

    case "agent": {
      const newMission = {
        id: `mission-${Date.now()}`,
        runId: `run-${Date.now()}`,
        title: params?.input || "New mission",
        status: "queued",
        agentId: "agent-001",
        createdAt: new Date().toISOString(),
      };
      if (state.missions) {
        state.missions.push(newMission);
      }

      ws.send(
        JSON.stringify({
          type: "res",
          id,
          ok: true,
          payload: { runId: newMission.runId },
        }),
      );

      // Emit agent event
      setTimeout(() => {
        ws.send(
          JSON.stringify({
            type: "event",
            event: "agent",
            payload: newMission,
          }),
        );
      }, 100);
      break;
    }

    default:
      // Unknown method - return error
      ws.send(
        JSON.stringify({
          type: "res",
          id,
          ok: false,
          error: {
            code: "METHOD_NOT_FOUND",
            message: `Method ${method} not implemented in mock`,
          },
        }),
      );
  }
}
