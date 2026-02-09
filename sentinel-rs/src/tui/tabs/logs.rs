//! Logs tab — streaming log viewer with level-based coloring.

use crate::state::*;
use crate::tui::app::App;
use crate::tui::widgets::*;
use ratatui::prelude::*;
use ratatui::widgets::*;

pub fn render(f: &mut Frame, area: Rect, state: &AppState, _app: &App) {
    let block = styled_block_with_count("Logs", state.logs.len());
    let inner = block.inner(area);
    f.render_widget(block, area);

    if state.logs.is_empty() {
        let chunks = Layout::vertical([
            Constraint::Percentage(40),
            Constraint::Length(3),
            Constraint::Percentage(40),
        ])
        .split(inner);

        f.render_widget(
            Paragraph::new(vec![
                Line::from(Span::styled("No log entries".to_string(), Style::default().fg(C_DIM))),
                Line::from(""),
                Line::from(dim("Connect to a gateway to start streaming logs")),
            ])
            .alignment(Alignment::Center),
            chunks[1],
        );
        return;
    }

    let visible = inner.height as usize;
    let start = state.logs.len().saturating_sub(visible);

    let lines: Vec<Line> = state
        .logs
        .iter()
        .skip(start)
        .map(|entry| {
            let level_color = match entry.level.as_str() {
                "error" => C_RED,
                "warn" => C_ORANGE,
                "info" => C_GREEN,
                "debug" => C_DIM,
                _ => C_TEXT,
            };

            let ts = entry.timestamp.format("%H:%M:%S").to_string();

            Line::from(vec![
                dim(format!("{} ", ts)),
                Span::styled(
                    format!("{:>5} ", entry.level.to_uppercase()),
                    Style::default().fg(level_color).bold(),
                ),
                Span::styled(
                    format!("[{}] ", entry.source),
                    Style::default().fg(C_CYAN),
                ),
                Span::styled(entry.message.clone(), Style::default().fg(C_TEXT)),
            ])
        })
        .collect();

    f.render_widget(
        Paragraph::new(lines).style(Style::default().fg(C_TEXT)),
        inner,
    );
}
