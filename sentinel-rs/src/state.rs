//! Domain types and global state store.
//!
//! The store uses `arc_swap::ArcSwap` for lock-free reads and a single-writer
//! update pattern via tokio channels. TUI reads are always non-blocking.

use arc_swap::ArcSwap;
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Arc;

// ── Domain enums ─────────────────────────────────────────────────────

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum AgentRole {
    Lead,
    Specialist,
    Integrator,
    Ops,
    Commander,
    Researcher,
}

impl AgentRole {
    pub fn short(&self) -> &'static str {
        match self {
            Self::Lead => "LEAD",
            Self::Specialist => "SPC",
            Self::Integrator => "INT",
            Self::Ops => "OPS",
            Self::Commander => "CMD",
            Self::Researcher => "RSC",
        }
    }
}

impl std::fmt::Display for AgentRole {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(self.short())
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum AgentStatus {
    Working,
    Idle,
    Offline,
}

impl AgentStatus {
    pub fn label(&self) -> &'static str {
        match self {
            Self::Working => "WORKING",
            Self::Idle => "IDLE",
            Self::Offline => "OFFLINE",
        }
    }
}

impl std::fmt::Display for AgentStatus {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(self.label())
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum TaskStatus {
    Inbox,
    Assigned,
    InProgress,
    Review,
    Done,
}

impl TaskStatus {
    pub fn label(&self) -> &'static str {
        match self {
            Self::Inbox => "INBOX",
            Self::Assigned => "ASSIGNED",
            Self::InProgress => "IN PROGRESS",
            Self::Review => "REVIEW",
            Self::Done => "DONE",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum TaskPriority {
    Low,
    Medium,
    High,
    Urgent,
}

impl TaskPriority {
    pub fn label(&self) -> &'static str {
        match self {
            Self::Low => "low",
            Self::Medium => "med",
            Self::High => "HIGH",
            Self::Urgent => "URGENT",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum SessionOrigin {
    Cli,
    Api,
    Web,
    Mcp,
}

impl SessionOrigin {
    pub fn label(&self) -> &'static str {
        match self {
            Self::Cli => "CLI",
            Self::Api => "API",
            Self::Web => "WEB",
            Self::Mcp => "MCP",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum SessionStatus {
    Active,
    Idle,
    Closed,
}

impl SessionStatus {
    pub fn label(&self) -> &'static str {
        match self {
            Self::Active => "active",
            Self::Idle => "idle",
            Self::Closed => "closed",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum ConnectionStatus {
    Connecting,
    Connected,
    Disconnected,
    Reconnecting,
}

impl ConnectionStatus {
    pub fn label(&self) -> &'static str {
        match self {
            Self::Connecting => "CONNECTING",
            Self::Connected => "CONNECTED",
            Self::Disconnected => "DISCONNECTED",
            Self::Reconnecting => "RECONNECTING",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MessageRole {
    User,
    Assistant,
    System,
    Tool,
}

impl MessageRole {
    pub fn label(&self) -> &'static str {
        match self {
            Self::User => "user",
            Self::Assistant => "assistant",
            Self::System => "system",
            Self::Tool => "tool",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum SkillCategory {
    Llm,
    Search,
    Code,
    Browser,
    Communication,
    Storage,
    Utility,
}

impl SkillCategory {
    pub fn label(&self) -> &'static str {
        match self {
            Self::Llm => "LLM",
            Self::Search => "Search",
            Self::Code => "Code",
            Self::Browser => "Browser",
            Self::Communication => "Comms",
            Self::Storage => "Storage",
            Self::Utility => "Utility",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ApprovalStatus {
    Pending,
    Approved,
    Denied,
}

impl ApprovalStatus {
    pub fn label(&self) -> &'static str {
        match self {
            Self::Pending => "pending",
            Self::Approved => "approved",
            Self::Denied => "denied",
        }
    }
}

// ── Domain types ─────────────────────────────────────────────────────

#[derive(Debug, Clone)]
pub struct Agent {
    pub id: String,
    pub name: String,
    pub emoji: String,
    pub vibe: String,
    pub role: AgentRole,
    pub status: AgentStatus,
    pub workspace: String,
    pub active_sessions: u32,
    pub total_tokens: u64,
    pub skills: Vec<String>,
    pub created_at: DateTime<Utc>,
    pub last_active: DateTime<Utc>,
}

#[derive(Debug, Clone)]
pub struct Task {
    pub id: String,
    pub title: String,
    pub description: String,
    pub status: TaskStatus,
    pub priority: TaskPriority,
    pub assigned_agent_id: Option<String>,
    pub tags: Vec<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone)]
pub struct Session {
    pub id: String,
    pub session_key: String,
    pub agent_id: String,
    pub origin: Option<SessionOrigin>,
    pub status: SessionStatus,
    pub tokens_used: u64,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone)]
pub struct ChatMessage {
    pub id: String,
    pub role: MessageRole,
    pub content: String,
    pub timestamp: DateTime<Utc>,
    pub tokens: Option<u64>,
    pub tool_calls: Vec<ToolCall>,
}

#[derive(Debug, Clone)]
pub struct ToolCall {
    pub id: String,
    pub name: String,
    pub arguments: String,
    pub result: Option<String>,
    pub status: String,
}

#[derive(Debug, Clone)]
pub struct Skill {
    pub id: String,
    pub name: String,
    pub description: String,
    pub enabled: bool,
    pub category: SkillCategory,
    pub version: String,
    pub author: String,
}

#[derive(Debug, Clone)]
pub struct NodeInfo {
    pub id: String,
    pub name: String,
    pub status: String,
    pub paired: bool,
    pub capabilities: Vec<String>,
    pub last_seen: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone)]
pub struct ExecApproval {
    pub id: String,
    pub status: ApprovalStatus,
    pub requested_at: DateTime<Utc>,
    pub description: String,
    pub agent_name: Option<String>,
}

#[derive(Debug, Clone)]
pub struct LogEntry {
    pub id: String,
    pub timestamp: DateTime<Utc>,
    pub level: String,
    pub source: String,
    pub message: String,
}

#[derive(Debug, Clone)]
pub struct ActivityEvent {
    pub id: String,
    pub event_type: String,
    pub description: String,
    pub agent_name: Option<String>,
    pub timestamp: DateTime<Utc>,
}

// ── System status ────────────────────────────────────────────────────

#[derive(Debug, Clone)]
pub struct SystemStatus {
    pub gateway_connected: bool,
    pub gateway_url: String,
    pub active_agents: u32,
    pub tasks_in_queue: u32,
    pub total_sessions: u32,
    pub uptime_ms: u64,
    pub last_health_check: Option<DateTime<Utc>>,
}

impl Default for SystemStatus {
    fn default() -> Self {
        Self {
            gateway_connected: false,
            gateway_url: String::new(),
            active_agents: 0,
            tasks_in_queue: 0,
            total_sessions: 0,
            uptime_ms: 0,
            last_health_check: None,
        }
    }
}

// ── Connection info ──────────────────────────────────────────────────

#[derive(Debug, Clone)]
pub struct ConnectionInfo {
    pub status: ConnectionStatus,
    pub reconnect_attempts: u32,
    pub last_connected: Option<DateTime<Utc>>,
    pub messages_received: u64,
    pub last_error: Option<String>,
    pub is_demo_mode: bool,
}

impl Default for ConnectionInfo {
    fn default() -> Self {
        Self {
            status: ConnectionStatus::Disconnected,
            reconnect_attempts: 0,
            last_connected: None,
            messages_received: 0,
            last_error: None,
            is_demo_mode: true,
        }
    }
}

// ── The Store ────────────────────────────────────────────────────────

/// Immutable snapshot of the full application state.
#[derive(Debug, Clone)]
pub struct AppState {
    pub agents: Vec<Agent>,
    pub missions: Vec<Task>,
    pub skills: Vec<Skill>,
    pub sessions: Vec<Session>,
    pub activities: Vec<ActivityEvent>,
    pub nodes: Vec<NodeInfo>,
    pub approvals: Vec<ExecApproval>,
    pub logs: Vec<LogEntry>,
    pub chat_by_session: HashMap<String, Vec<ChatMessage>>,
    pub system_status: SystemStatus,
    pub connection: ConnectionInfo,
    pub selected_session_key: Option<String>,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            agents: Vec::new(),
            missions: Vec::new(),
            skills: Vec::new(),
            sessions: Vec::new(),
            activities: Vec::new(),
            nodes: Vec::new(),
            approvals: Vec::new(),
            logs: Vec::new(),
            chat_by_session: HashMap::new(),
            system_status: SystemStatus::default(),
            connection: ConnectionInfo::default(),
            selected_session_key: None,
        }
    }
}

/// Thread-safe, lock-free store. Writers produce new `Arc<AppState>` snapshots;
/// readers load the current snapshot with zero contention.
pub struct Store {
    inner: ArcSwap<AppState>,
}

impl Store {
    pub fn new(initial: AppState) -> Self {
        Self {
            inner: ArcSwap::from_pointee(initial),
        }
    }

    /// Get a read snapshot (lock-free, wait-free).
    pub fn load(&self) -> Arc<AppState> {
        self.inner.load_full()
    }

    /// Atomically replace the state with a new snapshot.
    pub fn store(&self, new_state: AppState) {
        self.inner.store(Arc::new(new_state));
    }

    /// Update state by applying a function to the current snapshot.
    pub fn update(&self, f: impl FnOnce(&AppState) -> AppState) {
        let current = self.inner.load();
        let new_state = f(&current);
        self.inner.store(Arc::new(new_state));
    }
}
