import { describe, it, expect } from "vitest";
import {
  mapAgent,
  mapAgentFromConfig,
  mapChatMessage,
  mapSession,
  mapSkill,
  mapSystemStatus,
  mapActivityFromEvent,
  mapRoleString,
  extractAgentIdFromKey,
} from "./mapping";
import type { GatewayEvent } from "./protocol";

describe("mapping", () => {
  it("maps presence payloads to agents with derived status", () => {
    const agent = mapAgent({
      id: "client-1",
      displayName: "Control UI",
      mode: "operator",
      lastInputSeconds: 5,
    });

    expect(agent.id).toBe("client-1");
    expect(agent.identity.name).toBe("Control UI");
    expect(agent.status).toBe("WORKING");
  });

  it("marks agents offline when last input is stale", () => {
    const agent = mapAgent({
      id: "client-2",
      displayName: "Remote Node",
      lastInputSeconds: 600,
    });

    expect(agent.status).toBe("OFFLINE");
  });

  it("normalizes health uptime seconds to milliseconds", () => {
    const status = mapSystemStatus({ uptimeSeconds: 42 });
    expect(status.uptime).toBe(42000);
  });

  it("maps skills.status payloads to UI skill shape", () => {
    const skill = mapSkill({
      skillKey: "apple-notes",
      name: "apple-notes",
      description: "Notes integration",
      disabled: true,
      eligible: false,
      emoji: "📝",
      source: "openclaw-bundled",
      requirements: {
        bins: ["memo"],
        anyBins: [],
        env: ["OPENAI_API_KEY"],
        config: [],
        os: [],
      },
      missing: {
        bins: ["memo"],
        anyBins: [],
        env: [],
        config: [],
        os: [],
      },
    });

    expect(skill.id).toBe("apple-notes");
    expect(skill.skillKey).toBe("apple-notes");
    expect(skill.enabled).toBe(false);
    expect(skill.disabled).toBe(true);
    expect(skill.icon).toBe("📝");
    expect(skill.eligible).toBe(false);
    expect(skill.requirements).toEqual([
      { type: "binary", name: "memo", installed: false },
      { type: "api_key", name: "OPENAI_API_KEY", installed: true },
    ]);
  });

  it("keeps legacy skill requirements array as-is", () => {
    const skill = mapSkill({
      id: "legacy-skill",
      name: "Legacy Skill",
      enabled: true,
      requirements: [{ type: "binary", name: "python3", installed: true }],
    });

    expect(skill.requirements).toEqual([
      { type: "binary", name: "python3", installed: true },
    ]);
  });
});

describe("extractAgentIdFromKey", () => {
  it("extracts agentId from agent:id:type pattern", () => {
    expect(extractAgentIdFromKey("agent:clawdbot:chat")).toBe("clawdbot");
    expect(extractAgentIdFromKey("agent:moltbot:task")).toBe("moltbot");
  });

  it("returns null for non-matching keys", () => {
    expect(extractAgentIdFromKey("random-session-key")).toBeNull();
    expect(extractAgentIdFromKey("")).toBeNull();
  });
});

describe("mapSession", () => {
  it("extracts agentId from key when agentId is missing", () => {
    const session = mapSession({
      id: "sess-1",
      key: "agent:clawdbot:chat",
      status: "active",
    });
    expect(session.agentId).toBe("clawdbot");
    expect(session.sessionKey).toBe("agent:clawdbot:chat");
  });

  it("prefers explicit agentId over key extraction", () => {
    const session = mapSession({
      id: "sess-2",
      agentId: "explicit-agent",
      key: "agent:clawdbot:chat",
    });
    expect(session.agentId).toBe("explicit-agent");
  });

  it("maps totalTokens to tokensUsed", () => {
    const session = mapSession({
      id: "sess-3",
      totalTokens: 42000,
    });
    expect(session.tokensUsed).toBe(42000);
  });

  it("prefers tokensUsed over totalTokens", () => {
    const session = mapSession({
      id: "sess-4",
      tokensUsed: 100,
      totalTokens: 200,
    });
    expect(session.tokensUsed).toBe(100);
  });

  it("falls back to agent-unknown when no agentId or key", () => {
    const session = mapSession({ id: "sess-5" });
    expect(session.agentId).toBe("agent-unknown");
  });
});

describe("mapActivityFromEvent", () => {
  it("maps presence events", () => {
    const event: GatewayEvent = {
      type: "event",
      event: "presence",
      payload: {},
      seq: 1,
    };
    const activity = mapActivityFromEvent(event);
    expect(activity).not.toBeNull();
    expect(activity!.type).toBe("agent_status_changed");
    expect(activity!.title).toBe("Presence update");
  });

  it("maps health events", () => {
    const event: GatewayEvent = {
      type: "event",
      event: "health",
      payload: {},
      seq: 2,
    };
    const activity = mapActivityFromEvent(event);
    expect(activity).not.toBeNull();
    expect(activity!.type).toBe("task_updated");
    expect(activity!.title).toBe("Health check");
  });

  it("maps session.start events with key", () => {
    const event: GatewayEvent = {
      type: "event",
      event: "session.start",
      payload: { key: "agent:clawdbot:chat" },
      seq: 3,
    };
    const activity = mapActivityFromEvent(event);
    expect(activity).not.toBeNull();
    expect(activity!.type).toBe("session_started");
    expect(activity!.description).toBe("agent:clawdbot:chat");
  });

  it("maps session.end events", () => {
    const event: GatewayEvent = {
      type: "event",
      event: "session.end",
      payload: { key: "agent:moltbot:task" },
      seq: 4,
    };
    const activity = mapActivityFromEvent(event);
    expect(activity).not.toBeNull();
    expect(activity!.type).toBe("session_ended");
  });

  it("maps skill.updated events", () => {
    const event: GatewayEvent = {
      type: "event",
      event: "skill.updated",
      payload: { name: "web-search" },
      seq: 5,
    };
    const activity = mapActivityFromEvent(event);
    expect(activity).not.toBeNull();
    expect(activity!.type).toBe("skill_enabled");
    expect(activity!.description).toBe("Skill web-search enabled");
  });

  it("extracts richer descriptions from chat events", () => {
    const event: GatewayEvent = {
      type: "event",
      event: "chat",
      payload: { sessionKey: "agent:clawdbot:chat" },
      seq: 6,
    };
    const activity = mapActivityFromEvent(event);
    expect(activity).not.toBeNull();
    expect(activity!.description).toBe(
      "Message from unknown in agent:clawdbot:chat",
    );
  });

  it("enriches agent events with name and status", () => {
    const event: GatewayEvent = {
      type: "event",
      event: "agent",
      payload: { name: "clawdbot", status: "WORKING" },
      seq: 8,
    };
    const activity = mapActivityFromEvent(event);
    expect(activity).not.toBeNull();
    expect(activity!.description).toBe("Agent clawdbot is now WORKING");
  });

  it("enriches exec.approval.requested with tool and agent", () => {
    const event: GatewayEvent = {
      type: "event",
      event: "exec.approval.requested",
      payload: { tool: "bash", agentId: "cpo" },
      seq: 9,
    };
    const activity = mapActivityFromEvent(event);
    expect(activity).not.toBeNull();
    expect(activity!.description).toBe("Approval needed: bash by cpo");
  });

  it("enriches presence with agent names", () => {
    const event: GatewayEvent = {
      type: "event",
      event: "presence",
      payload: {
        agents: [
          { name: "clawdbot" },
          { displayName: "CPO" },
          { id: "researcher" },
        ],
      },
      seq: 10,
    };
    const activity = mapActivityFromEvent(event);
    expect(activity).not.toBeNull();
    expect(activity!.description).toBe(
      "Presence updated for clawdbot, CPO, researcher",
    );
  });

  it("enriches session.start with agent name when provided", () => {
    const event: GatewayEvent = {
      type: "event",
      event: "session.start",
      payload: { name: "clawdbot", key: "agent:clawdbot:chat" },
      seq: 11,
    };
    const activity = mapActivityFromEvent(event);
    expect(activity).not.toBeNull();
    expect(activity!.description).toBe("Session started for clawdbot");
  });

  it("still returns null for tick events", () => {
    const event: GatewayEvent = {
      type: "event",
      event: "tick",
      payload: {},
      seq: 7,
    };
    const activity = mapActivityFromEvent(event);
    expect(activity).toBeNull();
  });
});

describe("mapRoleString", () => {
  it("maps common role strings to AgentRole", () => {
    expect(mapRoleString("lead")).toBe("LEAD");
    expect(mapRoleString("leader")).toBe("LEAD");
    expect(mapRoleString("coordinator")).toBe("LEAD");
    expect(mapRoleString("specialist")).toBe("SPC");
    expect(mapRoleString("spc")).toBe("SPC");
    expect(mapRoleString("integrator")).toBe("INT");
    expect(mapRoleString("int")).toBe("INT");
    expect(mapRoleString("ops")).toBe("OPS");
    expect(mapRoleString("operations")).toBe("OPS");
    expect(mapRoleString("operator")).toBe("OPS");
    expect(mapRoleString("cmd")).toBe("CMD");
    expect(mapRoleString("commander")).toBe("CMD");
    expect(mapRoleString("rsc")).toBe("RSC");
    expect(mapRoleString("researcher")).toBe("RSC");
    expect(mapRoleString("research")).toBe("RSC");
  });

  it("is case insensitive", () => {
    expect(mapRoleString("LEAD")).toBe("LEAD");
    expect(mapRoleString("Researcher")).toBe("RSC");
    expect(mapRoleString("OPS")).toBe("OPS");
  });

  it("defaults to SPC for unknown strings", () => {
    expect(mapRoleString("unknown")).toBe("SPC");
    expect(mapRoleString("")).toBe("SPC");
    expect(mapRoleString("foobar")).toBe("SPC");
  });

  it("defaults to SPC for non-string values", () => {
    expect(mapRoleString(undefined)).toBe("SPC");
    expect(mapRoleString(null)).toBe("SPC");
    expect(mapRoleString(42)).toBe("SPC");
  });
});

describe("mapAgentFromConfig", () => {
  it("leaves soul and memory undefined when not provided", () => {
    const agent = mapAgentFromConfig({ id: "agent-1", name: "Test Agent" });
    expect(agent.soul).toBeUndefined();
    expect(agent.memory).toBeUndefined();
  });

  it("maps role string using mapRoleString", () => {
    const agent = mapAgentFromConfig({
      id: "agent-1",
      name: "Researcher",
      role: "researcher",
    });
    expect(agent.role).toBe("RSC");
  });

  it("defaults role to SPC when not provided", () => {
    const agent = mapAgentFromConfig({ id: "agent-1" });
    expect(agent.role).toBe("SPC");
  });

  it("preserves existing soul/memory from prior state", () => {
    const existing = mapAgentFromConfig({ id: "agent-1" });
    const soul = {
      persona: "test",
      boundaries: [],
      tone: "friendly",
      context: "test-context",
    };
    const withSoul = { ...existing, soul };
    const updated = mapAgentFromConfig({ id: "agent-1" }, withSoul);
    expect(updated.soul).toBe(soul);
  });
});

describe("mapSession optional origin", () => {
  it("leaves origin undefined when not provided", () => {
    const session = mapSession({ id: "sess-1" });
    expect(session.origin).toBeUndefined();
  });

  it("preserves origin from payload", () => {
    const session = mapSession({ id: "sess-1", origin: "api" });
    expect(session.origin).toBe("api");
  });

  it("preserves origin from existing session", () => {
    const existing = mapSession({ id: "sess-1", origin: "web" });
    const updated = mapSession({ id: "sess-1" }, existing);
    expect(updated.origin).toBe("web");
  });

  it("discards unknown origin values from payload", () => {
    const session = mapSession({ id: "sess-1", origin: "slack" });
    expect(session.origin).toBeUndefined();
  });

  it("falls back to existing origin when payload origin is unknown", () => {
    const existing = mapSession({ id: "sess-1", origin: "mcp" });
    const updated = mapSession({ id: "sess-1", origin: "telegram" }, existing);
    expect(updated.origin).toBe("mcp");
  });
});

describe("mapChatMessage", () => {
  it("handles plain string content", () => {
    const msg = mapChatMessage({ content: "Hello world" });
    expect(msg.content).toBe("Hello world");
  });

  it("normalizes Anthropic API text content blocks to string", () => {
    const msg = mapChatMessage({
      content: [
        { type: "text", text: "First paragraph" },
        { type: "text", text: "Second paragraph" },
      ],
    });
    expect(msg.content).toBe("First paragraph\nSecond paragraph");
  });

  it("filters out non-text blocks from content array", () => {
    const msg = mapChatMessage({
      content: [
        { type: "text", text: "Some text" },
        {
          type: "tool_use",
          id: "tool-1",
          name: "bash",
          arguments: { command: "ls" },
        },
        { type: "text", text: "More text" },
      ],
    });
    expect(msg.content).toBe("Some text\nMore text");
  });

  it("extracts tool_use blocks into toolCalls", () => {
    const msg = mapChatMessage({
      content: [
        { type: "text", text: "Running command" },
        {
          type: "tool_use",
          id: "tool-abc",
          name: "bash",
          arguments: { command: "ls -la" },
        },
      ],
    });
    expect(msg.toolCalls).toHaveLength(1);
    expect(msg.toolCalls![0].name).toBe("bash");
    expect(msg.toolCalls![0].id).toBe("tool-abc");
    expect(msg.toolCalls![0].arguments).toEqual({ command: "ls -la" });
  });

  it("prefers explicit toolCalls over content extraction", () => {
    const msg = mapChatMessage({
      content: "Plain text",
      toolCalls: [
        {
          id: "t1",
          name: "read",
          arguments: { path: "/foo" },
          status: "completed",
        },
      ],
    });
    expect(msg.toolCalls).toHaveLength(1);
    expect(msg.toolCalls![0].name).toBe("read");
  });

  it("returns empty string for null/undefined content", () => {
    expect(mapChatMessage({}).content).toBe("");
    expect(mapChatMessage({ content: null }).content).toBe("");
  });

  it("falls back to text field when content missing", () => {
    const msg = mapChatMessage({ text: "Fallback text" });
    expect(msg.content).toBe("Fallback text");
  });

  it("handles content blocks with thoughtSignature (thinking blocks)", () => {
    const msg = mapChatMessage({
      content: [
        {
          type: "thinking",
          thinking: "internal reasoning",
          thoughtSignature: "sig123",
        },
        { type: "text", text: "Visible response" },
      ],
    });
    expect(msg.content).toBe("Visible response");
    expect(msg.toolCalls).toBeUndefined();
  });
});
