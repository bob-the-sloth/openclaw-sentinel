//! Skills tab — list with category filters and enable/disable toggle.

use crate::state::*;
use crate::tui::app::App;
use crate::tui::widgets::*;
use ratatui::prelude::*;
use ratatui::widgets::*;

pub fn render(f: &mut Frame, area: Rect, state: &AppState, app: &App) {
    let block = styled_block_with_count("Skills", state.skills.len());
    let inner = block.inner(area);
    f.render_widget(block, area);

    if state.skills.is_empty() {
        empty_state("No skills configured", inner, f.buffer_mut());
        return;
    }

    let header = Row::new(vec![
        Cell::from(""),
        Cell::from("Skill"),
        Cell::from("Category"),
        Cell::from("Description"),
        Cell::from("Version"),
        Cell::from("Author"),
    ])
    .style(Style::default().fg(C_DIM).bold())
    .bottom_margin(1);

    let rows: Vec<Row> = state
        .skills
        .iter()
        .enumerate()
        .map(|(i, skill)| {
            let is_selected = i == app.skills_list.selected;
            let toggle = if skill.enabled {
                Cell::from(" ✓ ").style(Style::default().fg(C_GREEN).bold())
            } else {
                Cell::from(" ✗ ").style(Style::default().fg(C_RED))
            };

            let cat_color = match skill.category {
                SkillCategory::Llm => C_PURPLE,
                SkillCategory::Search => C_CYAN,
                SkillCategory::Code => C_GREEN,
                SkillCategory::Browser => C_ORANGE,
                SkillCategory::Communication => C_ACCENT,
                SkillCategory::Storage => C_YELLOW,
                SkillCategory::Utility => C_DIM,
            };

            let row = Row::new(vec![
                toggle,
                Cell::from(skill.name.clone()).style(Style::default().fg(C_TEXT).bold()),
                Cell::from(skill.category.label()).style(Style::default().fg(cat_color)),
                Cell::from(skill.description.clone()).style(Style::default().fg(C_DIM)),
                Cell::from(skill.version.clone()),
                Cell::from(skill.author.clone()).style(Style::default().fg(C_DIM)),
            ]);

            if is_selected {
                row.style(Style::default().bg(Color::Rgb(35, 35, 50)))
            } else {
                row
            }
        })
        .collect();

    let widths = [
        Constraint::Length(4),
        Constraint::Length(18),
        Constraint::Length(9),
        Constraint::Min(20),
        Constraint::Length(8),
        Constraint::Length(12),
    ];

    let table = Table::new(rows, widths)
        .header(header)
        .row_highlight_style(Style::default().bg(Color::Rgb(35, 35, 50)));

    f.render_widget(table, inner);
}
