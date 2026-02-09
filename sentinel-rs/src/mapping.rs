//! Transforms raw gateway JSON payloads into typed domain objects.

use crate::state::*;
use chrono::{DateTime, Utc};
use serde_json::Value;

// ── Helpers ──────────────────────────────────────────────────────────

fn str_field(v: &Value, key: &str) -> String {
    v.get(key).and_then(|x| x.as_str()).unwrap_or("").to_string()
}

fn u64_field(v: &Value, key: &str) -> u64 {
    v.get(key).and_then(|x| x.as_u64()).unwrap_or(0)
}

fn bool_field(v: &Value, key: &str) -> bool {
    v.get(key).and_then(|x| x.as_bool()).unwrap_or(false)
}

fn parse_ts(v: &Value, key: &str) -> DateTime<Utc> {
    if let Some(s) = v.get(key).and_then(|x| x.as_str()) {
        if let Ok(dt) = s.parse::<DateTime<Utc>>() {
            return dt;
        }
    }
    if let Some(ms) = v.get(key).and_then(|x| x.as_u64()) {
        return DateTime::from_timestamp_millis(ms as i64).unwrap_or_default();
    }
    if let Some(ms) = v.get(key).and_then(|x| x.as_f64()) {
        return DateTime::from_timestamp_millis(ms as i64).unwrap_or_default();
    }
    Utc::now()
}

fn string_array(v: &Value, key: &str) -> Vec<String> {
    v.get(key)
        .and_then(|x| x.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|x| x.as_str().map(String::from))
                .collect()
        })
        .unwrap_or_default()
}

// ── Agent ────────────────────────────────────────────────────────────

pub fn map_agent(v: &Value) -> Agent {
    let identity = v.get("identity").cloned().unwrap_or(Value::Null);
    let name = str_field(&identity, "name");
    let name = if name.is_empty() {
        v.get("displayName")
            .or(v.get("name"))
            .and_then(|x| x.as_str())
            .unwrap_or("Unknown")
            .to_string()
    } else {
        name
    };
    let emoji = str_field(&identity, "emoji");
    let emoji = if emoji.is_empty() {
        "🤖".to_string()
    } else {
        emoji
    };
    let vibe = str_field(&identity, "vibe");

    let role = map_role(v);
    let status = map_agent_status(v);

    Agent {
        id: str_field(v, "id"),
        name,
        emoji,
        vibe,
        role,
        status,
        workspace: str_field(v, "workspace"),
        active_sessions: u64_field(v, "activeSessions") as u32,
        total_tokens: u64_field(v, "totalTokens"),
        skills: string_array(v, "skills"),
        created_at: parse_ts(v, "createdAt"),
        last_active: parse_ts(v, "lastActive"),
    }
}

fn map_role(v: &Value) -> AgentRole {
    let r = v
        .get("role")
        .and_then(|x| x.as_str())
        .unwrap_or("specialist");
    match r.to_lowercase().as_str() {
        "lead" | "leader" | "coordinator" => AgentRole::Lead,
        "integrator" | "int" => AgentRole::Integrator,
        "ops" | "operations" | "operator" => AgentRole::Ops,
        "cmd" | "commander" => AgentRole::Commander,
        "researcher" | "research" | "rsc" => AgentRole::Researcher,
        _ => AgentRole::Specialist,
    }
}

fn map_agent_status(v: &Value) -> AgentStatus {
    // Check explicit status field first
    if let Some(s) = v.get("status").and_then(|x| x.as_str()) {
        match s.to_lowercase().as_str() {
            "working" | "active" | "busy" => return AgentStatus::Working,
            "idle" | "available" => return AgentStatus::Idle,
            "offline" | "disconnected" => return AgentStatus::Offline,
            _ => {}
        }
    }
    // Fall back to presence/lastInputSeconds
    if let Some(secs) = v.get("lastInputSeconds").and_then(|x| x.as_u64()) {
        if secs < 30 {
            return AgentStatus::Working;
        } else if secs < 300 {
            return AgentStatus::Idle;
        }
    }
    AgentStatus::Idle
}

// ── Session ──────────────────────────────────────────────────────────

pub fn map_session(v: &Value) -> Session {
    let session_key = v
        .get("sessionKey")
        .or(v.get("key"))
        .and_then(|x| x.as_str())
        .unwrap_or("")
        .to_string();

    let agent_id = v
        .get("agentId")
        .and_then(|x| x.as_str())
        .map(String::from)
        .unwrap_or_else(|| extract_agent_from_key(&session_key));

    let origin = v.get("origin").and_then(|x| x.as_str()).and_then(|s| {
        match s {
            "cli" => Some(SessionOrigin::Cli),
            "api" => Some(SessionOrigin::Api),
            "web" => Some(SessionOrigin::Web),
            "mcp" => Some(SessionOrigin::Mcp),
            _ => None,
        }
    });

    let status = match v.get("status").and_then(|x| x.as_str()).unwrap_or("active") {
        "idle" => SessionStatus::Idle,
        "closed" => SessionStatus::Closed,
        _ => SessionStatus::Active,
    };

    Session {
        id: str_field(v, "id"),
        session_key,
        agent_id,
        origin,
        status,
        tokens_used: u64_field(v, "tokensUsed"),
        created_at: parse_ts(v, "createdAt"),
        updated_at: parse_ts(v, "updatedAt"),
    }
}

fn extract_agent_from_key(key: &str) -> String {
    // Format: "agent:<agentId>:..."
    let parts: Vec<&str> = key.split(':').collect();
    if parts.len() >= 2 && parts[0] == "agent" {
        parts[1].to_string()
    } else {
        String::new()
    }
}

// ── Chat message ─────────────────────────────────────────────────────

pub fn map_chat_message(v: &Value) -> ChatMessage {
    let role = match v.get("role").and_then(|x| x.as_str()).unwrap_or("user") {
        "assistant" => MessageRole::Assistant,
        "system" => MessageRole::System,
        "tool" => MessageRole::Tool,
        _ => MessageRole::User,
    };

    // Content can be string, array of text blocks, or nested
    let content = extract_content(v);

    // Tool calls from content array or explicit field
    let tool_calls = extract_tool_calls(v);

    ChatMessage {
        id: str_field(v, "id"),
        role,
        content,
        timestamp: parse_ts(v, "timestamp"),
        tokens: v.get("tokens").and_then(|x| x.as_u64()),
        tool_calls,
    }
}

fn extract_content(v: &Value) -> String {
    let c = v.get("content").or(v.get("text"));
    match c {
        Some(Value::String(s)) => s.clone(),
        Some(Value::Array(arr)) => arr
            .iter()
            .filter_map(|block| {
                if block.get("type").and_then(|t| t.as_str()) == Some("text") {
                    block.get("text").and_then(|t| t.as_str()).map(String::from)
                } else {
                    None
                }
            })
            .collect::<Vec<_>>()
            .join("\n"),
        _ => String::new(),
    }
}

fn extract_tool_calls(v: &Value) -> Vec<ToolCall> {
    let mut calls = Vec::new();

    // From explicit toolCalls field
    if let Some(arr) = v.get("toolCalls").and_then(|x| x.as_array()) {
        for tc in arr {
            calls.push(ToolCall {
                id: str_field(tc, "id"),
                name: str_field(tc, "name"),
                arguments: tc
                    .get("arguments")
                    .map(|a| a.to_string())
                    .unwrap_or_default(),
                result: tc.get("result").and_then(|r| r.as_str()).map(String::from),
                status: str_field(tc, "status"),
            });
        }
    }

    // From content array (tool_use blocks)
    if let Some(arr) = v.get("content").and_then(|x| x.as_array()) {
        for block in arr {
            if block.get("type").and_then(|t| t.as_str()) == Some("tool_use") {
                calls.push(ToolCall {
                    id: str_field(block, "id"),
                    name: str_field(block, "name"),
                    arguments: block
                        .get("input")
                        .map(|a| a.to_string())
                        .unwrap_or_default(),
                    result: None,
                    status: "completed".to_string(),
                });
            }
        }
    }

    calls
}

// ── Skill ────────────────────────────────────────────────────────────

pub fn map_skill(v: &Value) -> Skill {
    let id = v
        .get("skillKey")
        .or(v.get("id"))
        .and_then(|x| x.as_str())
        .unwrap_or("")
        .to_string();

    let category = match v
        .get("category")
        .and_then(|x| x.as_str())
        .unwrap_or("utility")
    {
        "llm" => SkillCategory::Llm,
        "search" => SkillCategory::Search,
        "code" => SkillCategory::Code,
        "browser" => SkillCategory::Browser,
        "communication" => SkillCategory::Communication,
        "storage" => SkillCategory::Storage,
        _ => SkillCategory::Utility,
    };

    let enabled = if let Some(d) = v.get("disabled").and_then(|x| x.as_bool()) {
        !d
    } else {
        bool_field(v, "enabled")
    };

    Skill {
        id,
        name: str_field(v, "name"),
        description: str_field(v, "description"),
        enabled,
        category,
        version: str_field(v, "version"),
        author: str_field(v, "author"),
    }
}

// ── Mission / Task ───────────────────────────────────────────────────

pub fn map_mission(v: &Value) -> Task {
    let id = v
        .get("runId")
        .or(v.get("id"))
        .and_then(|x| x.as_str())
        .unwrap_or("")
        .to_string();

    let status = match v
        .get("status")
        .and_then(|x| x.as_str())
        .unwrap_or("queued")
    {
        "assigned" => TaskStatus::Assigned,
        "running" | "in_progress" => TaskStatus::InProgress,
        "review" => TaskStatus::Review,
        "done" | "completed" => TaskStatus::Done,
        _ => TaskStatus::Inbox,
    };

    let priority = match v
        .get("priority")
        .and_then(|x| x.as_str())
        .unwrap_or("medium")
    {
        "low" => TaskPriority::Low,
        "high" => TaskPriority::High,
        "urgent" => TaskPriority::Urgent,
        _ => TaskPriority::Medium,
    };

    Task {
        id,
        title: str_field(v, "title"),
        description: str_field(v, "description"),
        status,
        priority,
        assigned_agent_id: v
            .get("assignedAgentId")
            .and_then(|x| x.as_str())
            .map(String::from),
        tags: string_array(v, "tags"),
        created_at: parse_ts(v, "createdAt"),
        updated_at: parse_ts(v, "updatedAt"),
    }
}

// ── Node ─────────────────────────────────────────────────────────────

pub fn map_node(v: &Value) -> NodeInfo {
    NodeInfo {
        id: str_field(v, "id"),
        name: str_field(v, "name"),
        status: str_field(v, "status"),
        paired: bool_field(v, "paired"),
        capabilities: v
            .get("caps")
            .or(v.get("capabilities"))
            .and_then(|x| x.as_array())
            .map(|arr| {
                arr.iter()
                    .filter_map(|x| x.as_str().map(String::from))
                    .collect()
            })
            .unwrap_or_default(),
        last_seen: v.get("lastSeen").and_then(|x| {
            x.as_str()
                .and_then(|s| s.parse().ok())
                .or_else(|| x.as_u64().and_then(|ms| DateTime::from_timestamp_millis(ms as i64)))
        }),
    }
}

// ── Approval ─────────────────────────────────────────────────────────

pub fn map_approval(v: &Value) -> ExecApproval {
    let status = match v
        .get("status")
        .and_then(|x| x.as_str())
        .unwrap_or("pending")
    {
        "approved" => ApprovalStatus::Approved,
        "denied" => ApprovalStatus::Denied,
        _ => ApprovalStatus::Pending,
    };

    let description = v
        .get("request")
        .and_then(|r| r.get("description").or(r.get("command")))
        .and_then(|x| x.as_str())
        .unwrap_or("")
        .to_string();

    let agent_name = v
        .get("request")
        .and_then(|r| r.get("agentName").or(r.get("agentId")))
        .and_then(|x| x.as_str())
        .map(String::from);

    ExecApproval {
        id: str_field(v, "id"),
        status,
        requested_at: parse_ts(v, "requestedAt"),
        description,
        agent_name,
    }
}

// ── Activity ─────────────────────────────────────────────────────────

pub fn map_activity_from_event(event_type: &str, payload: &Value) -> Option<ActivityEvent> {
    let description = match event_type {
        "chat" => {
            let role = payload
                .get("role")
                .and_then(|x| x.as_str())
                .unwrap_or("user");
            format!("Chat message from {}", role)
        }
        "agent" => {
            let name = payload
                .get("name")
                .or(payload.get("displayName"))
                .and_then(|x| x.as_str())
                .unwrap_or("agent");
            let status = payload.get("status").and_then(|x| x.as_str()).unwrap_or("updated");
            format!("{} → {}", name, status)
        }
        "presence" => "Presence update".to_string(),
        "health" => "Health check".to_string(),
        "session.start" => {
            let key = payload
                .get("sessionKey")
                .and_then(|x| x.as_str())
                .unwrap_or("session");
            format!("Session started: {}", key)
        }
        "session.end" => "Session ended".to_string(),
        "exec.approval.requested" => "Approval requested".to_string(),
        "exec.approval.resolved" => "Approval resolved".to_string(),
        "skill.updated" => {
            let name = payload.get("name").and_then(|x| x.as_str()).unwrap_or("skill");
            format!("Skill updated: {}", name)
        }
        "node.status" => "Node status changed".to_string(),
        _ => return None,
    };

    let agent_name = payload
        .get("agentName")
        .or(payload.get("name"))
        .and_then(|x| x.as_str())
        .map(String::from);

    Some(ActivityEvent {
        id: uuid::Uuid::new_v4().to_string(),
        event_type: event_type.to_string(),
        description,
        agent_name,
        timestamp: Utc::now(),
    })
}

// ── System status ────────────────────────────────────────────────────

pub fn map_system_status(v: &Value, gateway_url: &str) -> SystemStatus {
    SystemStatus {
        gateway_connected: true,
        gateway_url: gateway_url.to_string(),
        active_agents: u64_field(v, "activeAgents") as u32,
        tasks_in_queue: u64_field(v, "tasksInQueue") as u32,
        total_sessions: u64_field(v, "totalSessions") as u32,
        uptime_ms: u64_field(v, "uptimeMs"),
        last_health_check: Some(Utc::now()),
    }
}
