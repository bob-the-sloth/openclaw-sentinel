//! Sessions tab — table of all sessions with origin/status badges.

use crate::state::*;
use crate::tui::app::App;
use crate::tui::widgets::*;
use ratatui::prelude::*;
use ratatui::widgets::*;

pub fn render(f: &mut Frame, area: Rect, state: &AppState, app: &App) {
    let block = styled_block_with_count("Sessions", state.sessions.len());
    let inner = block.inner(area);
    f.render_widget(block, area);

    if state.sessions.is_empty() {
        empty_state("No sessions", inner, f.buffer_mut());
        return;
    }

    let header = Row::new(vec![
        Cell::from("Status"),
        Cell::from("Origin"),
        Cell::from("Agent"),
        Cell::from("Session Key"),
        Cell::from("Tokens"),
        Cell::from("Created"),
        Cell::from("Updated"),
    ])
    .style(Style::default().fg(C_DIM).bold())
    .bottom_margin(1);

    let rows: Vec<Row> = state
        .sessions
        .iter()
        .enumerate()
        .map(|(i, session)| {
            let is_selected = i == app.sessions_list.selected;
            let agent_name = state
                .agents
                .iter()
                .find(|a| a.id == session.agent_id)
                .map(|a| a.name.as_str())
                .unwrap_or(&session.agent_id);

            let origin_label = session
                .origin
                .map(|o| o.label())
                .unwrap_or("?");

            let row = Row::new(vec![
                Cell::from(session.status.label())
                    .style(Style::default().fg(session_status_color(session.status))),
                Cell::from(origin_label)
                    .style(Style::default().fg(match session.origin {
                        Some(SessionOrigin::Cli) => C_GREEN,
                        Some(SessionOrigin::Api) => C_CYAN,
                        Some(SessionOrigin::Web) => C_ACCENT,
                        Some(SessionOrigin::Mcp) => C_PURPLE,
                        None => C_DIM,
                    })),
                Cell::from(agent_name.to_string()).style(Style::default().fg(C_TEXT)),
                Cell::from(session.session_key.clone()).style(Style::default().fg(C_DIM)),
                Cell::from(format_tokens(session.tokens_used)),
                Cell::from(relative_time(&session.created_at)).style(Style::default().fg(C_DIM)),
                Cell::from(relative_time(&session.updated_at)).style(Style::default().fg(C_DIM)),
            ]);

            if is_selected {
                row.style(Style::default().bg(Color::Rgb(35, 35, 50)))
            } else {
                row
            }
        })
        .collect();

    let widths = [
        Constraint::Length(8),
        Constraint::Length(5),
        Constraint::Length(14),
        Constraint::Min(20),
        Constraint::Length(8),
        Constraint::Length(10),
        Constraint::Length(10),
    ];

    let table = Table::new(rows, widths)
        .header(header)
        .row_highlight_style(Style::default().bg(Color::Rgb(35, 35, 50)));

    f.render_widget(table, inner);
}
