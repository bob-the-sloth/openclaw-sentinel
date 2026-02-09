//! Chat tab — session selector, message thread, and input.

use crate::state::*;
use crate::tui::app::App;
use crate::tui::widgets::*;
use ratatui::prelude::*;
use ratatui::widgets::*;

pub fn render(f: &mut Frame, area: Rect, state: &AppState, app: &App) {
    let chunks = Layout::vertical([
        Constraint::Length(3),
        Constraint::Min(8),
        Constraint::Length(3),
    ])
    .split(area);

    render_session_selector(f, chunks[0], state);
    render_messages(f, chunks[1], state, app);
    render_input(f, chunks[2], app);
}

fn render_session_selector(f: &mut Frame, area: Rect, state: &AppState) {
    let active_sessions: Vec<&Session> = state
        .sessions
        .iter()
        .filter(|s| s.status != SessionStatus::Closed)
        .collect();

    let selected_label = state
        .selected_session_key
        .as_ref()
        .map(|k| {
            let agent_name = state
                .agents
                .iter()
                .find(|a| {
                    state.sessions.iter().any(|s| s.session_key == *k && s.agent_id == a.id)
                })
                .map(|a| a.name.as_str())
                .unwrap_or("unknown");
            format!("{} ({})", k, agent_name)
        })
        .unwrap_or_else(|| format!("No session selected ({} available)", active_sessions.len()));

    let block = styled_block("Session");
    let inner = block.inner(area);
    f.render_widget(block, area);

    f.render_widget(
        Paragraph::new(Line::from(vec![
            dim("▸ "),
            Span::styled(selected_label, Style::default().fg(C_TEXT)),
            Span::raw("  "),
            dim("[Tab to cycle sessions]"),
        ])),
        inner,
    );
}

fn render_messages(f: &mut Frame, area: Rect, state: &AppState, app: &App) {
    let block = styled_block("Messages");
    let inner = block.inner(area);
    f.render_widget(block, area);

    let messages = state
        .selected_session_key
        .as_ref()
        .and_then(|k| state.chat_by_session.get(k));

    let msgs = match messages {
        Some(m) if !m.is_empty() => m,
        _ => {
            empty_state(
                "No messages yet. Select a session and start chatting.",
                inner,
                f.buffer_mut(),
            );
            return;
        }
    };

    let visible_height = inner.height as usize;
    let total = msgs.len();
    let start = if total > visible_height + app.chat_scroll {
        total - visible_height - app.chat_scroll
    } else {
        0
    };

    let lines: Vec<Line> = msgs
        .iter()
        .skip(start)
        .take(visible_height)
        .flat_map(|msg| {
            let role_label = msg.role.label();
            let role_c = message_role_color(msg.role);
            let time = msg.timestamp.format("%H:%M").to_string();

            let tok_span = match msg.tokens {
                Some(t) => dim(format!("  [{}tok]", t)),
                None => Span::raw(""),
            };

            let mut result = vec![Line::from(vec![
                Span::styled(format!("  {:<10}", role_label), Style::default().fg(role_c).bold()),
                dim(format!(" {}", time)),
                tok_span,
            ])];

            // Content lines
            let max_width = inner.width.saturating_sub(14) as usize;
            for line in msg.content.lines() {
                for chunk in line.as_bytes().chunks(max_width.max(20)) {
                    let text = String::from_utf8_lossy(chunk);
                    result.push(Line::from(vec![
                        Span::raw("              "),
                        Span::styled(text.to_string(), Style::default().fg(C_TEXT)),
                    ]));
                }
            }

            // Tool calls
            for tc in &msg.tool_calls {
                let status_label = if tc.result.is_some() { "done" } else { &tc.status };
                result.push(Line::from(vec![
                    Span::raw("              "),
                    Span::styled("⚙ ".to_string(), Style::default().fg(C_PURPLE)),
                    Span::styled(tc.name.clone(), Style::default().fg(C_PURPLE).bold()),
                    dim(format!(" [{}]", status_label)),
                ]));
            }

            result.push(Line::from(""));
            result
        })
        .collect();

    f.render_widget(Paragraph::new(lines), inner);
}

fn render_input(f: &mut Frame, area: Rect, app: &App) {
    let style = if app.chat_input_active {
        Style::default().fg(C_TEXT).bg(Color::Rgb(30, 30, 45))
    } else {
        Style::default().fg(C_DIM)
    };

    let prompt = if app.chat_input_active { "▸ " } else { "  " };
    let text = if app.chat_input.is_empty() && !app.chat_input_active {
        "Press 'i' to type a message...".to_string()
    } else {
        app.chat_input.clone()
    };

    let block = Block::default()
        .borders(Borders::ALL)
        .border_type(BorderType::Rounded)
        .border_style(Style::default().fg(if app.chat_input_active { C_ACCENT } else { C_BORDER }));

    let input = Paragraph::new(format!("{}{}", prompt, text)).style(style).block(block);
    f.render_widget(input, area);

    if app.chat_input_active {
        f.set_cursor_position(Position::new(
            area.x + prompt.len() as u16 + app.chat_input.len() as u16 + 1,
            area.y + 1,
        ));
    }
}
