//! Missions tab — task list grouped by status (terminal-friendly kanban).

use crate::state::*;
use crate::tui::app::App;
use crate::tui::widgets::*;
use ratatui::prelude::*;
use ratatui::widgets::*;

pub fn render(f: &mut Frame, area: Rect, state: &AppState, app: &App) {
    if state.missions.is_empty() {
        let block = styled_block("Missions");
        let inner = block.inner(area);
        f.render_widget(block, area);
        empty_state("No missions in queue", inner, f.buffer_mut());
        return;
    }

    let cols = Layout::horizontal([
        Constraint::Ratio(1, 5),
        Constraint::Ratio(1, 5),
        Constraint::Ratio(1, 5),
        Constraint::Ratio(1, 5),
        Constraint::Ratio(1, 5),
    ])
    .split(area);

    let statuses = [
        TaskStatus::Inbox, TaskStatus::Assigned, TaskStatus::InProgress,
        TaskStatus::Review, TaskStatus::Done,
    ];

    for (i, status) in statuses.iter().enumerate() {
        render_column(f, cols[i], state, app, *status);
    }
}

fn render_column(f: &mut Frame, area: Rect, state: &AppState, _app: &App, status: TaskStatus) {
    let tasks: Vec<&Task> = state.missions.iter().filter(|t| t.status == status).collect();

    let color = task_status_color(status);
    let block = Block::default()
        .title(format!(" {} ({}) ", status.label(), tasks.len()))
        .title_style(Style::default().fg(color).bold())
        .borders(Borders::ALL)
        .border_type(BorderType::Rounded)
        .border_style(Style::default().fg(C_BORDER))
        .style(Style::default().bg(C_SURFACE));

    let inner = block.inner(area);
    f.render_widget(block, area);

    if tasks.is_empty() {
        f.render_widget(
            Paragraph::new("  (empty)").style(Style::default().fg(C_DIM)),
            inner,
        );
        return;
    }

    let items: Vec<ListItem> = tasks
        .iter()
        .map(|task| {
            let priority_marker = match task.priority {
                TaskPriority::Urgent => Span::styled("!! ".to_string(), Style::default().fg(C_RED).bold()),
                TaskPriority::High => Span::styled("!  ".to_string(), Style::default().fg(C_ORANGE).bold()),
                TaskPriority::Medium => Span::styled("·  ".to_string(), Style::default().fg(C_DIM)),
                TaskPriority::Low => Span::styled("   ".to_string(), Style::default()),
            };

            let max_len = area.width.saturating_sub(6) as usize;
            let title = if task.title.len() > max_len {
                format!("{}…", &task.title[..max_len.saturating_sub(1)])
            } else {
                task.title.clone()
            };

            let mut lines = vec![Line::from(vec![
                priority_marker,
                Span::styled(title, Style::default().fg(C_TEXT)),
            ])];

            if let Some(agent_id) = &task.assigned_agent_id {
                let agent_name = state
                    .agents
                    .iter()
                    .find(|a| a.id == *agent_id)
                    .map(|a| a.name.as_str())
                    .unwrap_or(agent_id);
                lines.push(Line::from(vec![
                    Span::raw("  "),
                    dim(format!("→ {}", agent_name)),
                ]));
            }

            if !task.tags.is_empty() {
                lines.push(Line::from(vec![
                    Span::raw("  "),
                    dim(task.tags.join(" ")),
                ]));
            }

            lines.push(Line::from(""));
            ListItem::new(lines)
        })
        .collect();

    f.render_widget(List::new(items), inner);
}
