//! Reusable TUI widgets — status badges, sparklines, formatted token counts.

use crate::state::*;
use ratatui::prelude::*;
use ratatui::widgets::*;

// ── Color palette ────────────────────────────────────────────────────
// Matches the web UI's dark theme accent colors.

pub const C_BG: Color = Color::Rgb(15, 15, 20);
pub const C_SURFACE: Color = Color::Rgb(25, 25, 35);
pub const C_BORDER: Color = Color::Rgb(50, 50, 65);
pub const C_TEXT: Color = Color::Rgb(200, 200, 210);
pub const C_DIM: Color = Color::Rgb(100, 100, 120);
pub const C_ACCENT: Color = Color::Rgb(99, 102, 241);   // indigo
pub const C_GREEN: Color = Color::Rgb(34, 197, 94);
pub const C_YELLOW: Color = Color::Rgb(250, 204, 21);
pub const C_RED: Color = Color::Rgb(239, 68, 68);
pub const C_ORANGE: Color = Color::Rgb(249, 115, 22);
pub const C_CYAN: Color = Color::Rgb(6, 182, 212);
pub const C_PURPLE: Color = Color::Rgb(168, 85, 247);
pub const C_LEAD: Color = Color::Rgb(250, 204, 21);     // gold
pub const C_SPC: Color = Color::Rgb(99, 102, 241);      // indigo
pub const C_INT: Color = Color::Rgb(168, 85, 247);      // purple
pub const C_OPS: Color = Color::Rgb(249, 115, 22);      // orange
pub const C_CMD: Color = Color::Rgb(239, 68, 68);       // red
pub const C_RSC: Color = Color::Rgb(6, 182, 212);       // cyan

// ── Status colors ────────────────────────────────────────────────────

pub fn agent_status_color(status: AgentStatus) -> Color {
    match status {
        AgentStatus::Working => C_GREEN,
        AgentStatus::Idle => C_YELLOW,
        AgentStatus::Offline => C_DIM,
    }
}

pub fn role_color(role: AgentRole) -> Color {
    match role {
        AgentRole::Lead => C_LEAD,
        AgentRole::Specialist => C_SPC,
        AgentRole::Integrator => C_INT,
        AgentRole::Ops => C_OPS,
        AgentRole::Commander => C_CMD,
        AgentRole::Researcher => C_RSC,
    }
}

pub fn task_status_color(status: TaskStatus) -> Color {
    match status {
        TaskStatus::Inbox => C_DIM,
        TaskStatus::Assigned => C_LEAD,
        TaskStatus::InProgress => C_ACCENT,
        TaskStatus::Review => C_PURPLE,
        TaskStatus::Done => C_GREEN,
    }
}

pub fn priority_color(_priority: TaskPriority) -> Color {
    match _priority {
        TaskPriority::Low => C_DIM,
        TaskPriority::Medium => C_TEXT,
        TaskPriority::High => C_ORANGE,
        TaskPriority::Urgent => C_RED,
    }
}

pub fn session_status_color(status: SessionStatus) -> Color {
    match status {
        SessionStatus::Active => C_GREEN,
        SessionStatus::Idle => C_YELLOW,
        SessionStatus::Closed => C_DIM,
    }
}

pub fn connection_color(status: ConnectionStatus) -> Color {
    match status {
        ConnectionStatus::Connected => C_GREEN,
        ConnectionStatus::Connecting | ConnectionStatus::Reconnecting => C_YELLOW,
        ConnectionStatus::Disconnected => C_RED,
    }
}

pub fn message_role_color(role: MessageRole) -> Color {
    match role {
        MessageRole::User => C_CYAN,
        MessageRole::Assistant => C_GREEN,
        MessageRole::System => C_YELLOW,
        MessageRole::Tool => C_PURPLE,
    }
}

// ── Token formatting ─────────────────────────────────────────────────

pub fn format_tokens(n: u64) -> String {
    if n >= 1_000_000 {
        format!("{:.1}M", n as f64 / 1_000_000.0)
    } else if n >= 1_000 {
        format!("{:.1}k", n as f64 / 1_000.0)
    } else {
        n.to_string()
    }
}

pub fn format_uptime(ms: u64) -> String {
    let secs = ms / 1000;
    let hours = secs / 3600;
    let minutes = (secs % 3600) / 60;
    if hours > 24 {
        format!("{}d {}h", hours / 24, hours % 24)
    } else if hours > 0 {
        format!("{}h {}m", hours, minutes)
    } else {
        format!("{}m", minutes)
    }
}

pub fn relative_time(dt: &chrono::DateTime<chrono::Utc>) -> String {
    let now = chrono::Utc::now();
    let diff = now.signed_duration_since(*dt);

    if diff.num_seconds() < 60 {
        format!("{}s ago", diff.num_seconds())
    } else if diff.num_minutes() < 60 {
        format!("{}m ago", diff.num_minutes())
    } else if diff.num_hours() < 24 {
        format!("{}h ago", diff.num_hours())
    } else {
        format!("{}d ago", diff.num_days())
    }
}

// ── Styled block (owned title) ───────────────────────────────────────

pub fn styled_block(title: &str) -> Block<'static> {
    Block::default()
        .title(format!(" {} ", title))
        .title_style(Style::default().fg(C_ACCENT).bold())
        .borders(Borders::ALL)
        .border_type(BorderType::Rounded)
        .border_style(Style::default().fg(C_BORDER))
        .style(Style::default().bg(C_SURFACE))
}

pub fn styled_block_with_count(title: &str, count: usize) -> Block<'static> {
    Block::default()
        .title(format!(" {} ({}) ", title, count))
        .title_style(Style::default().fg(C_ACCENT).bold())
        .borders(Borders::ALL)
        .border_type(BorderType::Rounded)
        .border_style(Style::default().fg(C_BORDER))
        .style(Style::default().bg(C_SURFACE))
}

// ── Badge/dim spans (owned) ──────────────────────────────────────────

pub fn badge(label: &str, color: Color) -> Span<'static> {
    Span::styled(
        format!(" {} ", label),
        Style::default().fg(Color::Black).bg(color).bold(),
    )
}

/// Create a dim-styled span. Accepts owned String to avoid lifetime issues.
pub fn dim(text: impl Into<String>) -> Span<'static> {
    Span::styled(text.into(), Style::default().fg(C_DIM))
}

// ── Connection pulse animation ───────────────────────────────────────

pub fn connection_indicator(status: ConnectionStatus, tick: u64) -> Span<'static> {
    let (symbol, color) = match status {
        ConnectionStatus::Connected => {
            let symbols = ["●", "●", "◉", "●"];
            let s = symbols[(tick / 4) as usize % symbols.len()];
            (s, C_GREEN)
        }
        ConnectionStatus::Connecting | ConnectionStatus::Reconnecting => {
            let symbols = ["◐", "◓", "◑", "◒"];
            let s = symbols[(tick / 2) as usize % symbols.len()];
            (s, C_YELLOW)
        }
        ConnectionStatus::Disconnected => ("○", C_RED),
    };
    Span::styled(
        symbol.to_string(),
        Style::default().fg(color),
    )
}

// ── Empty state ──────────────────────────────────────────────────────

pub fn empty_state(message: &str, area: Rect, buf: &mut Buffer) {
    let text = Paragraph::new(message.to_string())
        .style(Style::default().fg(C_DIM))
        .alignment(Alignment::Center);
    let centered = centered_rect(60, 20, area);
    text.render(centered, buf);
}

fn centered_rect(percent_x: u16, percent_y: u16, area: Rect) -> Rect {
    let popup_layout = Layout::vertical([
        Constraint::Percentage((100 - percent_y) / 2),
        Constraint::Percentage(percent_y),
        Constraint::Percentage((100 - percent_y) / 2),
    ])
    .split(area);
    Layout::horizontal([
        Constraint::Percentage((100 - percent_x) / 2),
        Constraint::Percentage(percent_x),
        Constraint::Percentage((100 - percent_x) / 2),
    ])
    .split(popup_layout[1])[1]
}
