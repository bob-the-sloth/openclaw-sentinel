//! Agents tab — list of all agents with details.

use crate::state::*;
use crate::tui::app::App;
use crate::tui::widgets::*;
use ratatui::prelude::*;
use ratatui::widgets::*;

pub fn render(f: &mut Frame, area: Rect, state: &AppState, app: &App) {
    if state.agents.is_empty() {
        let block = styled_block("Agents");
        let inner = block.inner(area);
        f.render_widget(block, area);
        empty_state("No agents discovered", inner, f.buffer_mut());
        return;
    }

    let chunks = Layout::horizontal([
        Constraint::Percentage(40),
        Constraint::Percentage(60),
    ])
    .split(area);

    render_agent_list(f, chunks[0], state, app);

    let selected = app.agents_list.selected.min(state.agents.len().saturating_sub(1));
    if let Some(agent) = state.agents.get(selected) {
        render_agent_detail(f, chunks[1], agent, state);
    }
}

fn render_agent_list(f: &mut Frame, area: Rect, state: &AppState, app: &App) {
    let block = styled_block_with_count("Agents", state.agents.len());
    let inner = block.inner(area);
    f.render_widget(block, area);

    let items: Vec<ListItem> = state
        .agents
        .iter()
        .enumerate()
        .map(|(i, agent)| {
            let is_selected = i == app.agents_list.selected;
            let status_dot = match agent.status {
                AgentStatus::Working => "●",
                AgentStatus::Idle => "◌",
                AgentStatus::Offline => "○",
            };

            let line = Line::from(vec![
                Span::styled(status_dot.to_string(), Style::default().fg(agent_status_color(agent.status))),
                Span::raw(" "),
                Span::raw(agent.emoji.clone()),
                Span::raw(" "),
                Span::styled(
                    agent.name.clone(),
                    Style::default().fg(if is_selected { C_TEXT } else { C_DIM }).bold(),
                ),
                Span::raw(" "),
                badge(agent.role.short(), role_color(agent.role)),
            ]);

            ListItem::new(line).style(if is_selected {
                Style::default().bg(Color::Rgb(35, 35, 50))
            } else {
                Style::default()
            })
        })
        .collect();

    f.render_widget(List::new(items), inner);
}

fn render_agent_detail(f: &mut Frame, area: Rect, agent: &Agent, state: &AppState) {
    let title = format!("{} {}", agent.emoji, agent.name);
    let block = styled_block(&title);
    let inner = block.inner(area);
    f.render_widget(block, area);

    let chunks = Layout::vertical([
        Constraint::Length(4),
        Constraint::Length(1),
        Constraint::Length(3),
        Constraint::Length(1),
        Constraint::Min(3),
    ])
    .split(inner);

    // Header
    let header = vec![
        Line::from(vec![
            dim("Role: "),
            Span::styled(agent.role.short().to_string(), Style::default().fg(role_color(agent.role)).bold()),
            Span::raw("   "),
            dim("Status: "),
            Span::styled(agent.status.label().to_string(), Style::default().fg(agent_status_color(agent.status)).bold()),
        ]),
        Line::from(vec![
            dim("Workspace: "),
            Span::styled(agent.workspace.clone(), Style::default().fg(C_TEXT)),
        ]),
        Line::from(vec![
            dim(agent.vibe.clone()),
        ]),
    ];
    f.render_widget(Paragraph::new(header), chunks[0]);

    f.render_widget(
        Paragraph::new("─".repeat(area.width as usize)).style(Style::default().fg(C_BORDER)),
        chunks[1],
    );

    // Stats row
    let agent_sessions = state.sessions.iter().filter(|s| s.agent_id == agent.id).count();
    let stats = Line::from(vec![
        dim("Sessions: "),
        Span::styled(format!("{}", agent_sessions), Style::default().fg(C_CYAN).bold()),
        Span::raw("    "),
        dim("Tokens: "),
        Span::styled(format_tokens(agent.total_tokens), Style::default().fg(C_GREEN).bold()),
        Span::raw("    "),
        dim("Active: "),
        Span::styled(relative_time(&agent.last_active), Style::default().fg(C_TEXT)),
    ]);
    f.render_widget(Paragraph::new(stats), chunks[2]);

    // Skills
    let skills_text = if agent.skills.is_empty() {
        vec![Line::from(dim("No skills assigned"))]
    } else {
        vec![
            Line::from(dim("Skills:")),
            Line::from(
                agent.skills.iter()
                    .flat_map(|s| vec![
                        Span::styled(format!(" {} ", s), Style::default().fg(C_ACCENT)),
                        Span::raw(" "),
                    ])
                    .collect::<Vec<Span>>(),
            ),
        ]
    };
    f.render_widget(Paragraph::new(skills_text), chunks[4]);
}
