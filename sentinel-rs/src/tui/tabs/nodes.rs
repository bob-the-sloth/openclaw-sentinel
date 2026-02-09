//! Nodes tab — list of connected compute nodes.

use crate::state::*;
use crate::tui::app::App;
use crate::tui::widgets::*;
use ratatui::prelude::*;
use ratatui::widgets::*;

pub fn render(f: &mut Frame, area: Rect, state: &AppState, app: &App) {
    let block = styled_block_with_count("Nodes", state.nodes.len());
    let inner = block.inner(area);
    f.render_widget(block, area);

    if state.nodes.is_empty() {
        empty_state("No nodes registered", inner, f.buffer_mut());
        return;
    }

    let header = Row::new(vec![
        Cell::from(""),
        Cell::from("Name"),
        Cell::from("Status"),
        Cell::from("Paired"),
        Cell::from("Capabilities"),
        Cell::from("Last Seen"),
    ])
    .style(Style::default().fg(C_DIM).bold())
    .bottom_margin(1);

    let rows: Vec<Row> = state
        .nodes
        .iter()
        .enumerate()
        .map(|(i, node)| {
            let is_selected = i == app.nodes_list.selected;
            let status_color = match node.status.as_str() {
                "online" => C_GREEN,
                "offline" => C_RED,
                _ => C_DIM,
            };
            let dot = match node.status.as_str() {
                "online" => "●",
                "offline" => "○",
                _ => "◌",
            };

            let row = Row::new(vec![
                Cell::from(dot).style(Style::default().fg(status_color)),
                Cell::from(node.name.clone()).style(Style::default().fg(C_TEXT).bold()),
                Cell::from(node.status.clone()).style(Style::default().fg(status_color)),
                Cell::from(if node.paired { "✓" } else { "✗" })
                    .style(Style::default().fg(if node.paired { C_GREEN } else { C_DIM })),
                Cell::from(node.capabilities.join(", "))
                    .style(Style::default().fg(C_CYAN)),
                Cell::from(
                    node.last_seen
                        .as_ref()
                        .map(|dt| relative_time(dt))
                        .unwrap_or_else(|| "—".to_string()),
                )
                .style(Style::default().fg(C_DIM)),
            ]);

            if is_selected {
                row.style(Style::default().bg(Color::Rgb(35, 35, 50)))
            } else {
                row
            }
        })
        .collect();

    let widths = [
        Constraint::Length(2),
        Constraint::Length(20),
        Constraint::Length(10),
        Constraint::Length(7),
        Constraint::Min(15),
        Constraint::Length(10),
    ];

    let table = Table::new(rows, widths)
        .header(header)
        .row_highlight_style(Style::default().bg(Color::Rgb(35, 35, 50)));

    f.render_widget(table, inner);
}
