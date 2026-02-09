//! Approvals tab — pending execution approvals with approve/deny actions.

use crate::state::*;
use crate::tui::app::App;
use crate::tui::widgets::*;
use ratatui::prelude::*;
use ratatui::widgets::*;

pub fn render(f: &mut Frame, area: Rect, state: &AppState, app: &App) {
    let pending: Vec<&ExecApproval> = state
        .approvals
        .iter()
        .filter(|a| a.status == ApprovalStatus::Pending)
        .collect();

    let block = styled_block_with_count("Pending Approvals", pending.len());
    let inner = block.inner(area);
    f.render_widget(block, area);

    if pending.is_empty() {
        empty_state("No pending approvals — all clear", inner, f.buffer_mut());
        return;
    }

    let chunks = Layout::vertical([
        Constraint::Length(2),
        Constraint::Min(4),
    ])
    .split(inner);

    f.render_widget(
        Paragraph::new(Line::from(vec![
            dim("  [a] Approve  [d] Deny  [j/k] Navigate"),
        ])),
        chunks[0],
    );

    let items: Vec<ListItem> = pending
        .iter()
        .enumerate()
        .map(|(i, approval)| {
            let is_selected = i == app.approvals_list.selected;

            let wait_mins = chrono::Utc::now()
                .signed_duration_since(approval.requested_at)
                .num_minutes();
            let urgency = if wait_mins > 10 {
                Span::styled(" URGENT ".to_string(), Style::default().fg(Color::Black).bg(C_RED).bold())
            } else if wait_mins > 3 {
                Span::styled(" WAITING ".to_string(), Style::default().fg(Color::Black).bg(C_YELLOW).bold())
            } else {
                Span::styled(" NEW ".to_string(), Style::default().fg(Color::Black).bg(C_GREEN).bold())
            };

            let agent = approval.agent_name.as_deref().unwrap_or("unknown");
            let id_short = &approval.id[..approval.id.len().min(12)];
            let detail_text = format!(
                "Agent: {} │ Requested: {} │ ID: {}",
                agent,
                relative_time(&approval.requested_at),
                id_short,
            );

            let lines = vec![
                Line::from(vec![
                    Span::raw(if is_selected { "▸ " } else { "  " }),
                    urgency,
                    Span::raw(" "),
                    Span::styled(approval.description.clone(), Style::default().fg(C_TEXT).bold()),
                ]),
                Line::from(vec![
                    Span::raw("    "),
                    dim(detail_text),
                ]),
                Line::from(""),
            ];

            ListItem::new(lines).style(if is_selected {
                Style::default().bg(Color::Rgb(35, 35, 50))
            } else {
                Style::default()
            })
        })
        .collect();

    f.render_widget(List::new(items), chunks[1]);
}
