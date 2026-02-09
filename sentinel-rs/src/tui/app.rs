//! TUI application state — tracks selected tab, scroll positions, input buffers,
//! and drives the render + event loop.

use crate::state::{AppState, ConnectionStatus};
use std::sync::Arc;

/// Which tab is currently active.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Tab {
    Overview,
    Agents,
    Chat,
    Missions,
    Sessions,
    Skills,
    Approvals,
    Logs,
    Nodes,
}

impl Tab {
    pub const ALL: &[Tab] = &[
        Tab::Overview,
        Tab::Agents,
        Tab::Chat,
        Tab::Missions,
        Tab::Sessions,
        Tab::Skills,
        Tab::Approvals,
        Tab::Logs,
        Tab::Nodes,
    ];

    pub fn label(&self) -> &'static str {
        match self {
            Tab::Overview => "Overview",
            Tab::Agents => "Agents",
            Tab::Chat => "Chat",
            Tab::Missions => "Missions",
            Tab::Sessions => "Sessions",
            Tab::Skills => "Skills",
            Tab::Approvals => "Approvals",
            Tab::Logs => "Logs",
            Tab::Nodes => "Nodes",
        }
    }

    pub fn key_hint(&self) -> &'static str {
        match self {
            Tab::Overview => "1",
            Tab::Agents => "2",
            Tab::Chat => "3",
            Tab::Missions => "4",
            Tab::Sessions => "5",
            Tab::Skills => "6",
            Tab::Approvals => "7",
            Tab::Logs => "8",
            Tab::Nodes => "9",
        }
    }

    pub fn from_index(i: usize) -> Option<Tab> {
        Tab::ALL.get(i).copied()
    }
}

/// Per-tab scroll/selection state.
#[derive(Debug, Default)]
pub struct ListState {
    pub selected: usize,
    pub offset: usize,
}

impl ListState {
    pub fn up(&mut self) {
        self.selected = self.selected.saturating_sub(1);
    }

    pub fn down(&mut self, len: usize) {
        if len > 0 && self.selected < len - 1 {
            self.selected += 1;
        }
    }

    pub fn ensure_visible(&mut self, visible_height: usize) {
        if self.selected < self.offset {
            self.offset = self.selected;
        }
        if visible_height > 0 && self.selected >= self.offset + visible_height {
            self.offset = self.selected - visible_height + 1;
        }
    }
}

/// Mutable application UI state (not domain data).
pub struct App {
    pub tab: Tab,
    pub should_quit: bool,
    pub show_help: bool,
    pub show_activity: bool,

    // Per-tab list states
    pub agents_list: ListState,
    pub missions_list: ListState,
    pub sessions_list: ListState,
    pub skills_list: ListState,
    pub approvals_list: ListState,
    pub logs_list: ListState,
    pub nodes_list: ListState,
    pub chat_scroll: usize,
    pub activity_list: ListState,

    // Chat input
    pub chat_input: String,
    pub chat_input_active: bool,

    // Search
    pub search_input: String,
    pub search_active: bool,

    // Tick counter for animations
    pub tick: u64,
}

impl App {
    pub fn new() -> Self {
        Self {
            tab: Tab::Overview,
            should_quit: false,
            show_help: false,
            show_activity: true,

            agents_list: ListState::default(),
            missions_list: ListState::default(),
            sessions_list: ListState::default(),
            skills_list: ListState::default(),
            approvals_list: ListState::default(),
            logs_list: ListState::default(),
            nodes_list: ListState::default(),
            chat_scroll: 0,
            activity_list: ListState::default(),

            chat_input: String::new(),
            chat_input_active: false,

            search_input: String::new(),
            search_active: false,

            tick: 0,
        }
    }

    pub fn next_tab(&mut self) {
        let idx = Tab::ALL.iter().position(|t| *t == self.tab).unwrap_or(0);
        self.tab = Tab::from_index((idx + 1) % Tab::ALL.len()).unwrap();
    }

    pub fn prev_tab(&mut self) {
        let idx = Tab::ALL.iter().position(|t| *t == self.tab).unwrap_or(0);
        self.tab = Tab::from_index(if idx == 0 { Tab::ALL.len() - 1 } else { idx - 1 }).unwrap();
    }

    /// Get the active list state for the current tab.
    pub fn active_list_mut(&mut self) -> Option<&mut ListState> {
        match self.tab {
            Tab::Agents => Some(&mut self.agents_list),
            Tab::Missions => Some(&mut self.missions_list),
            Tab::Sessions => Some(&mut self.sessions_list),
            Tab::Skills => Some(&mut self.skills_list),
            Tab::Approvals => Some(&mut self.approvals_list),
            Tab::Logs => Some(&mut self.logs_list),
            Tab::Nodes => Some(&mut self.nodes_list),
            _ => None,
        }
    }

    pub fn active_list_len(&self, state: &AppState) -> usize {
        match self.tab {
            Tab::Agents => state.agents.len(),
            Tab::Missions => state.missions.len(),
            Tab::Sessions => state.sessions.len(),
            Tab::Skills => state.skills.len(),
            Tab::Approvals => state.approvals.len(),
            Tab::Logs => state.logs.len(),
            Tab::Nodes => state.nodes.len(),
            _ => 0,
        }
    }

    /// Format the status bar text.
    pub fn status_text(&self, state: &Arc<AppState>) -> String {
        let conn = match state.connection.status {
            ConnectionStatus::Connected => "● LIVE",
            ConnectionStatus::Connecting => "◌ CONNECTING",
            ConnectionStatus::Reconnecting => "◌ RECONNECTING",
            ConnectionStatus::Disconnected => {
                if state.connection.is_demo_mode {
                    "◇ DEMO"
                } else {
                    "○ OFFLINE"
                }
            }
        };

        let agents = state
            .agents
            .iter()
            .filter(|a| a.status == crate::state::AgentStatus::Working)
            .count();
        let pending = state
            .approvals
            .iter()
            .filter(|a| a.status == crate::state::ApprovalStatus::Pending)
            .count();

        format!(
            " {} │ {} agents active │ {} missions │ {} sessions │ {} pending approvals │ {}",
            conn,
            agents,
            state.missions.len(),
            state.sessions.len(),
            pending,
            state.system_status.gateway_url,
        )
    }
}
