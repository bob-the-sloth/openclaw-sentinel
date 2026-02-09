//! Overview tab — system snapshot with metric cards.

use crate::state::*;
use crate::tui::app::App;
use crate::tui::widgets::*;
use ratatui::prelude::*;
use ratatui::widgets::*;

pub fn render(f: &mut Frame, area: Rect, state: &AppState, app: &App) {
    let chunks = Layout::vertical([
        Constraint::Length(3),
        Constraint::Length(7),
        Constraint::Length(9),
        Constraint::Min(4),
    ])
    .split(area);

    render_title(f, chunks[0], state, app);
    render_snapshot(f, chunks[1], state);
    render_metrics(f, chunks[2], state);
    render_activity_summary(f, chunks[3], state);
}

fn render_title(f: &mut Frame, area: Rect, state: &AppState, app: &App) {
    let indicator = connection_indicator(state.connection.status, app.tick);
    let mode = if state.connection.is_demo_mode {
        Span::styled(" DEMO ".to_string(), Style::default().fg(Color::Black).bg(C_YELLOW).bold())
    } else {
        Span::styled(
            format!(" {} ", state.connection.status.label()),
            Style::default().fg(Color::Black).bg(connection_color(state.connection.status)).bold(),
        )
    };

    let version_str = format!("v{}", env!("CARGO_PKG_VERSION"));
    let title = Line::from(vec![
        Span::raw(" 🦀 "),
        Span::styled("OpenClaw Sentinel".to_string(), Style::default().fg(C_TEXT).bold()),
        Span::raw(" "),
        indicator,
        Span::raw(" "),
        mode,
        Span::raw("  "),
        dim(version_str),
    ]);

    f.render_widget(
        Paragraph::new(title).style(Style::default().bg(C_BG)).alignment(Alignment::Left),
        area,
    );
}

fn render_snapshot(f: &mut Frame, area: Rect, state: &AppState) {
    let block = styled_block("System Snapshot");
    let inner = block.inner(area);
    f.render_widget(block, area);

    let cols = Layout::horizontal([
        Constraint::Ratio(1, 5),
        Constraint::Ratio(1, 5),
        Constraint::Ratio(1, 5),
        Constraint::Ratio(1, 5),
        Constraint::Ratio(1, 5),
    ])
    .split(inner);

    let working = state.agents.iter().filter(|a| a.status == AgentStatus::Working).count();
    let total_agents = state.agents.len();
    let active_sessions = state.sessions.iter().filter(|s| s.status == SessionStatus::Active).count();
    let pending_approvals = state.approvals.iter().filter(|a| a.status == ApprovalStatus::Pending).count();

    render_stat_card(f, cols[0], "Agents", &format!("{}/{}", working, total_agents), C_GREEN);
    render_stat_card(f, cols[1], "Missions", &state.missions.len().to_string(), C_ACCENT);
    render_stat_card(f, cols[2], "Sessions", &format!("{} active", active_sessions), C_CYAN);
    render_stat_card(f, cols[3], "Approvals", &format!("{} pending", pending_approvals), if pending_approvals > 0 { C_ORANGE } else { C_DIM });
    render_stat_card(f, cols[4], "Uptime", &format_uptime(state.system_status.uptime_ms), C_PURPLE);
}

fn render_stat_card(f: &mut Frame, area: Rect, label: &str, value: &str, color: Color) {
    let content = vec![
        Line::from(dim(label.to_string())),
        Line::from(""),
        Line::from(Span::styled(value.to_string(), Style::default().fg(color).bold())),
    ];
    f.render_widget(Paragraph::new(content).alignment(Alignment::Center), area);
}

fn render_metrics(f: &mut Frame, area: Rect, state: &AppState) {
    let block = styled_block("Agent Fleet");
    let inner = block.inner(area);
    f.render_widget(block, area);

    if state.agents.is_empty() {
        empty_state("No agents configured", inner, f.buffer_mut());
        return;
    }

    let header = Row::new(vec!["", "Agent", "Role", "Status", "Sessions", "Tokens", "Last Active"])
        .style(Style::default().fg(C_DIM))
        .bottom_margin(0);

    let rows: Vec<Row> = state
        .agents
        .iter()
        .map(|agent| {
            Row::new(vec![
                Cell::from(agent.emoji.clone()),
                Cell::from(agent.name.clone()).style(Style::default().fg(C_TEXT)),
                Cell::from(agent.role.short().to_string()).style(Style::default().fg(role_color(agent.role))),
                Cell::from(agent.status.label().to_string()).style(Style::default().fg(agent_status_color(agent.status))),
                Cell::from(agent.active_sessions.to_string()),
                Cell::from(format_tokens(agent.total_tokens)),
                Cell::from(relative_time(&agent.last_active)).style(Style::default().fg(C_DIM)),
            ])
        })
        .collect();

    let widths = [
        Constraint::Length(3), Constraint::Min(12), Constraint::Length(6),
        Constraint::Length(9), Constraint::Length(9), Constraint::Length(8),
        Constraint::Length(10),
    ];

    f.render_widget(Table::new(rows, widths).header(header), inner);
}

fn render_activity_summary(f: &mut Frame, area: Rect, state: &AppState) {
    let block = styled_block_with_count("Recent Activity", state.activities.len());
    let inner = block.inner(area);
    f.render_widget(block, area);

    if state.activities.is_empty() {
        empty_state("No recent activity", inner, f.buffer_mut());
        return;
    }

    let items: Vec<ListItem> = state
        .activities
        .iter()
        .take(inner.height as usize)
        .map(|act| {
            let icon = match act.event_type.as_str() {
                "chat" => "💬", "agent" => "🤖",
                "exec.approval.requested" | "exec.approval.resolved" => "⚡",
                "session.start" => "▶", "session.end" => "■",
                "skill.updated" => "🔧", "health" => "💚", _ => "·",
            };
            let time_str = relative_time(&act.timestamp);
            let line = Line::from(vec![
                Span::raw(format!("{} ", icon)),
                Span::styled(act.description.clone(), Style::default().fg(C_TEXT)),
                Span::raw("  "),
                dim(time_str),
            ]);
            ListItem::new(line)
        })
        .collect();

    f.render_widget(List::new(items), inner);
}
