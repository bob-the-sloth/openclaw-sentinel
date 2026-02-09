//! OpenClaw Sentinel — A blazing-fast TUI mission control for multi-agent AI.
//!
//! Single binary. Zero JavaScript. Lock-free state. Vim keybindings.
//!
//! Usage:
//!   sentinel                          # Start with demo data
//!   sentinel --url ws://gw:18789      # Connect to gateway
//!   sentinel --url ws://gw:18789 --token SECRET
//!
//! Keybindings:
//!   1-9      Switch tabs
//!   Tab      Next tab / cycle sessions (in Chat)
//!   j/k      Navigate lists
//!   Enter    Select / Approve
//!   i        Start chat input
//!   Esc      Cancel input / Close help
//!   a/d      Approve / Deny (Approvals tab)
//!   Space    Toggle skill (Skills tab)
//!   r        Refresh data
//!   ?        Help
//!   q        Quit

mod actions;
mod client;
mod device;
mod mapping;
mod mock;
mod protocol;
mod state;
mod tui;

use crate::client::{ClientEvent, ClientEventReceiver, ClientHandle, ConnectionState};
use crate::state::{AppState, ConnectionInfo, ConnectionStatus, Store};
use crate::tui::app::{App, Tab};
use crate::tui::widgets::*;

use clap::Parser;
use crossterm::event::{self, Event, KeyCode, KeyEventKind, KeyModifiers};
use ratatui::prelude::*;
use ratatui::widgets::*;
use std::sync::Arc;
use std::time::Duration;

/// OpenClaw Sentinel — TUI Mission Control
#[derive(Parser, Debug)]
#[command(name = "sentinel", about = "Real-time TUI dashboard for OpenClaw")]
struct Args {
    /// Gateway WebSocket URL
    #[arg(long, default_value = "ws://127.0.0.1:18789")]
    url: String,

    /// Authentication token
    #[arg(long)]
    token: Option<String>,

    /// Start in demo mode (no gateway connection)
    #[arg(long)]
    demo: bool,

    /// Tick rate in milliseconds
    #[arg(long, default_value = "100")]
    tick_rate: u64,
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let args = Args::parse();

    let initial_state = mock::demo_state();
    let store = Arc::new(Store::new(initial_state));
    let device = Arc::new(device::DeviceIdentity::load_or_create());

    // Split client into sender (for RPCs) and receiver (for events)
    let (client_sender, mut client_receiver) = if !args.demo {
        let settings = client::ClientSettings {
            url: args.url.clone(),
            token: args.token.clone(),
            ..Default::default()
        };
        store.update(|s| {
            let mut s = s.clone();
            s.system_status.gateway_url = args.url.clone();
            s
        });
        let (handle, evt_rx) = client::spawn_client(settings, device);
        (Some(handle), Some(evt_rx))
    } else {
        (None, None)
    };

    // Terminal setup
    crossterm::terminal::enable_raw_mode()?;
    let mut stdout = std::io::stdout();
    crossterm::execute!(
        stdout,
        crossterm::terminal::EnterAlternateScreen,
        crossterm::event::EnableMouseCapture,
    )?;
    let backend = CrosstermBackend::new(stdout);
    let mut terminal = Terminal::new(backend)?;
    terminal.clear()?;

    let mut app = App::new();
    let tick_rate = Duration::from_millis(args.tick_rate);

    let result = run_loop(
        &mut terminal,
        &mut app,
        &store,
        &client_sender,
        &mut client_receiver,
        tick_rate,
    )
    .await;

    // Cleanup
    crossterm::terminal::disable_raw_mode()?;
    crossterm::execute!(
        terminal.backend_mut(),
        crossterm::terminal::LeaveAlternateScreen,
        crossterm::event::DisableMouseCapture,
    )?;
    terminal.show_cursor()?;

    result
}

async fn run_loop(
    terminal: &mut Terminal<CrosstermBackend<std::io::Stdout>>,
    app: &mut App,
    store: &Arc<Store>,
    client: &Option<ClientHandle>,
    evt_receiver: &mut Option<ClientEventReceiver>,
    tick_rate: Duration,
) -> anyhow::Result<()> {
    loop {
        // Draw
        let state = store.load();
        terminal.draw(|f| render_ui(f, app, &state))?;

        // Process client events (non-blocking)
        if let Some(receiver) = evt_receiver.as_mut() {
            while let Ok(evt) = receiver.evt_rx.try_recv() {
                process_client_event(evt, store);
            }
        }

        // Process terminal events with timeout
        if event::poll(tick_rate)? {
            if let Event::Key(key) = event::read()? {
                if key.kind != KeyEventKind::Press {
                    continue;
                }

                // Chat input mode
                if app.chat_input_active {
                    match key.code {
                        KeyCode::Esc => {
                            app.chat_input_active = false;
                        }
                        KeyCode::Enter => {
                            if !app.chat_input.is_empty() {
                                let input = app.chat_input.clone();
                                let session_key = store.load().selected_session_key.clone();
                                if let (Some(handle), Some(key)) = (client.as_ref(), session_key) {
                                    let _ = actions::send_chat(handle, &key, &input).await;
                                }
                                app.chat_input.clear();
                            }
                            app.chat_input_active = false;
                        }
                        KeyCode::Backspace => {
                            app.chat_input.pop();
                        }
                        KeyCode::Char(c) => {
                            app.chat_input.push(c);
                        }
                        _ => {}
                    }
                    continue;
                }

                // Help overlay
                if app.show_help {
                    match key.code {
                        KeyCode::Esc | KeyCode::Char('?') | KeyCode::Char('q') => {
                            app.show_help = false;
                        }
                        _ => {}
                    }
                    continue;
                }

                // Global keys
                match key.code {
                    KeyCode::Char('q') => {
                        if key.modifiers.contains(KeyModifiers::CONTROL) || !app.search_active {
                            app.should_quit = true;
                        }
                    }
                    KeyCode::Char('c') if key.modifiers.contains(KeyModifiers::CONTROL) => {
                        app.should_quit = true;
                    }
                    KeyCode::Char('?') => {
                        app.show_help = true;
                    }

                    // Tab switching: 1-9
                    KeyCode::Char(c @ '1'..='9') => {
                        if let Some(tab) = Tab::from_index((c as usize) - ('1' as usize)) {
                            app.tab = tab;
                        }
                    }
                    KeyCode::Tab => {
                        if app.tab == Tab::Chat {
                            // Cycle sessions
                            let state = store.load();
                            let sessions: Vec<_> = state
                                .sessions
                                .iter()
                                .filter(|s| s.status != crate::state::SessionStatus::Closed)
                                .collect();
                            if !sessions.is_empty() {
                                let current_idx = state
                                    .selected_session_key
                                    .as_ref()
                                    .and_then(|k| sessions.iter().position(|s| &s.session_key == k))
                                    .unwrap_or(0);
                                let next = (current_idx + 1) % sessions.len();
                                let next_key = sessions[next].session_key.clone();

                                // Fetch chat history in background
                                if let Some(handle) = client.as_ref() {
                                    let handle = handle.clone();
                                    let store_clone = store.clone();
                                    let key_clone = next_key.clone();
                                    tokio::spawn(async move {
                                        actions::fetch_chat_history(&handle, &store_clone, &key_clone).await;
                                    });
                                }

                                store.update(move |s| {
                                    let mut s = s.clone();
                                    s.selected_session_key = Some(next_key);
                                    s
                                });
                            }
                        } else {
                            app.next_tab();
                        }
                    }
                    KeyCode::BackTab => {
                        app.prev_tab();
                    }

                    // Navigation
                    KeyCode::Char('j') | KeyCode::Down => {
                        let len = app.active_list_len(&store.load());
                        if let Some(list) = app.active_list_mut() {
                            list.down(len);
                        }
                        if app.tab == Tab::Chat {
                            app.chat_scroll = app.chat_scroll.saturating_sub(1);
                        }
                    }
                    KeyCode::Char('k') | KeyCode::Up => {
                        if let Some(list) = app.active_list_mut() {
                            list.up();
                        }
                        if app.tab == Tab::Chat {
                            app.chat_scroll += 1;
                        }
                    }
                    KeyCode::Char('g') => {
                        if let Some(list) = app.active_list_mut() {
                            list.selected = 0;
                            list.offset = 0;
                        }
                    }
                    KeyCode::Char('G') => {
                        let len = app.active_list_len(&store.load());
                        if let Some(list) = app.active_list_mut() {
                            list.selected = len.saturating_sub(1);
                        }
                    }

                    // Chat input
                    KeyCode::Char('i') if app.tab == Tab::Chat => {
                        app.chat_input_active = true;
                    }

                    // Approvals: approve/deny
                    KeyCode::Char('a') if app.tab == Tab::Approvals => {
                        let state = store.load();
                        let pending: Vec<_> = state
                            .approvals
                            .iter()
                            .filter(|a| a.status == crate::state::ApprovalStatus::Pending)
                            .collect();
                        if let Some(approval) = pending.get(app.approvals_list.selected) {
                            if let Some(handle) = client.as_ref() {
                                let _ = actions::resolve_approval(handle, store, &approval.id, true).await;
                            }
                        }
                    }
                    KeyCode::Char('d') if app.tab == Tab::Approvals => {
                        let state = store.load();
                        let pending: Vec<_> = state
                            .approvals
                            .iter()
                            .filter(|a| a.status == crate::state::ApprovalStatus::Pending)
                            .collect();
                        if let Some(approval) = pending.get(app.approvals_list.selected) {
                            if let Some(handle) = client.as_ref() {
                                let _ = actions::resolve_approval(handle, store, &approval.id, false).await;
                            }
                        }
                    }

                    // Skills: toggle
                    KeyCode::Char(' ') if app.tab == Tab::Skills => {
                        let state = store.load();
                        if let Some(skill) = state.skills.get(app.skills_list.selected) {
                            if let Some(handle) = client.as_ref() {
                                let _ = actions::toggle_skill(handle, store, &skill.id).await;
                            } else {
                                // Demo mode: toggle locally
                                let idx = app.skills_list.selected;
                                store.update(move |s| {
                                    let mut s = s.clone();
                                    if let Some(skill) = s.skills.get_mut(idx) {
                                        skill.enabled = !skill.enabled;
                                    }
                                    s
                                });
                            }
                        }
                    }

                    // Refresh
                    KeyCode::Char('r') => {
                        if let Some(handle) = client.as_ref() {
                            actions::refresh_all(handle, store).await;
                        }
                    }

                    // Enter: select session (Sessions tab)
                    KeyCode::Enter if app.tab == Tab::Sessions => {
                        let state = store.load();
                        if let Some(session) = state.sessions.get(app.sessions_list.selected) {
                            let key = session.session_key.clone();
                            if let Some(handle) = client.as_ref() {
                                actions::fetch_chat_history(handle, store, &key).await;
                            }
                            store.update(move |s| {
                                let mut s = s.clone();
                                s.selected_session_key = Some(key);
                                s
                            });
                            app.tab = Tab::Chat;
                        }
                    }

                    _ => {}
                }
            }
        }

        app.tick += 1;

        if app.should_quit {
            return Ok(());
        }
    }
}

fn process_client_event(evt: ClientEvent, store: &Arc<Store>) {
    match evt {
        ClientEvent::ConnectionStatus(cs) => {
            let status = match cs {
                ConnectionState::Connecting => ConnectionStatus::Connecting,
                ConnectionState::Connected => ConnectionStatus::Connected,
                ConnectionState::Disconnected => ConnectionStatus::Disconnected,
                ConnectionState::Reconnecting => ConnectionStatus::Reconnecting,
            };
            store.update(move |s| {
                let mut s = s.clone();
                s.connection.status = status;
                if status == ConnectionStatus::Connected {
                    s.connection.last_connected = Some(chrono::Utc::now());
                    s.connection.is_demo_mode = false;
                    s.system_status.gateway_connected = true;
                }
                s
            });
        }
        ClientEvent::HelloOk(hello) => {
            store.update(move |s| {
                let mut s = s.clone();
                if let Some(_policy) = &hello.policy {
                    s.connection = ConnectionInfo {
                        status: ConnectionStatus::Connected,
                        reconnect_attempts: 0,
                        last_connected: Some(chrono::Utc::now()),
                        messages_received: s.connection.messages_received,
                        last_error: None,
                        is_demo_mode: false,
                    };
                }
                if let Some(uptime) = hello.uptime_ms {
                    s.system_status.uptime_ms = uptime;
                }
                s
            });
        }
        ClientEvent::GatewayEvent { event, payload } => {
            let payload = payload.unwrap_or(serde_json::Value::Null);
            store.update(move |s| {
                let mut s = s.clone();
                s.connection.messages_received += 1;

                if let Some(activity) = mapping::map_activity_from_event(&event, &payload) {
                    s.activities.insert(0, activity);
                    if s.activities.len() > 200 {
                        s.activities.truncate(200);
                    }
                }

                match event.as_str() {
                    "chat" => {
                        if let Some(key) = payload.get("sessionKey").and_then(|x| x.as_str()) {
                            let msg = mapping::map_chat_message(&payload);
                            s.chat_by_session.entry(key.to_string()).or_default().push(msg);
                        }
                    }
                    "agent" => {
                        let updated = mapping::map_agent(&payload);
                        if let Some(existing) = s.agents.iter_mut().find(|a| a.id == updated.id) {
                            *existing = updated;
                        }
                    }
                    "presence" => {
                        if let Some(id) = payload.get("clientId").and_then(|x| x.as_str()) {
                            if let Some(agent) = s.agents.iter_mut().find(|a| a.id == id) {
                                let status = payload.get("status").and_then(|x| x.as_str()).unwrap_or("online");
                                agent.status = match status {
                                    "online" | "active" => crate::state::AgentStatus::Working,
                                    "idle" => crate::state::AgentStatus::Idle,
                                    _ => crate::state::AgentStatus::Offline,
                                };
                                agent.last_active = chrono::Utc::now();
                            }
                        }
                    }
                    "health" => {
                        s.system_status = mapping::map_system_status(&payload, &s.system_status.gateway_url);
                    }
                    "session.start" => {
                        let session = mapping::map_session(&payload);
                        if !s.sessions.iter().any(|ss| ss.session_key == session.session_key) {
                            s.sessions.push(session);
                        }
                    }
                    "session.end" | "session.patch" => {
                        if let Some(key) = payload.get("sessionKey").and_then(|x| x.as_str()) {
                            if let Some(existing) = s.sessions.iter_mut().find(|ss| ss.session_key == key) {
                                if event == "session.end" {
                                    existing.status = crate::state::SessionStatus::Closed;
                                } else {
                                    existing.updated_at = chrono::Utc::now();
                                }
                            }
                        }
                    }
                    "skill.updated" => {
                        let updated = mapping::map_skill(&payload);
                        if let Some(existing) = s.skills.iter_mut().find(|sk| sk.id == updated.id) {
                            *existing = updated;
                        }
                    }
                    "node.status" => {
                        let updated = mapping::map_node(&payload);
                        if let Some(existing) = s.nodes.iter_mut().find(|n| n.id == updated.id) {
                            *existing = updated;
                        }
                    }
                    "exec.approval.requested" => {
                        s.approvals.push(mapping::map_approval(&payload));
                    }
                    "exec.approval.resolved" => {
                        if let Some(id) = payload.get("id").and_then(|x| x.as_str()) {
                            s.approvals.retain(|a| a.id != id);
                        }
                    }
                    "logs.line" => {
                        let entry = crate::state::LogEntry {
                            id: payload.get("id").and_then(|x| x.as_str()).unwrap_or("").to_string(),
                            timestamp: chrono::Utc::now(),
                            level: payload.get("level").and_then(|x| x.as_str()).unwrap_or("info").to_string(),
                            source: payload.get("source").and_then(|x| x.as_str()).unwrap_or("").to_string(),
                            message: payload.get("message").and_then(|x| x.as_str()).unwrap_or("").to_string(),
                        };
                        s.logs.push(entry);
                        if s.logs.len() > 1000 {
                            s.logs.drain(..s.logs.len() - 1000);
                        }
                    }
                    _ => {}
                }

                s.system_status.active_agents = s.agents.iter().filter(|a| a.status == crate::state::AgentStatus::Working).count() as u32;
                s.system_status.total_sessions = s.sessions.len() as u32;
                s.system_status.tasks_in_queue = s.missions.len() as u32;

                s
            });
        }
        ClientEvent::Error(msg) => {
            store.update(move |s| {
                let mut s = s.clone();
                s.connection.last_error = Some(msg);
                s
            });
        }
    }
}

// ── Rendering ────────────────────────────────────────────────────────

fn render_ui(f: &mut Frame, app: &App, state: &AppState) {
    let size = f.area();

    f.render_widget(Block::default().style(Style::default().bg(C_BG)), size);

    let layout = Layout::vertical([
        Constraint::Length(2),
        Constraint::Min(10),
        Constraint::Length(1),
    ])
    .split(size);

    render_tab_bar(f, layout[0], app);
    render_tab_content(f, layout[1], app, state);
    render_status_bar(f, layout[2], app, state);

    if app.show_help {
        render_help_overlay(f, size);
    }
}

fn render_tab_bar(f: &mut Frame, area: Rect, app: &App) {
    let tabs: Vec<Line> = Tab::ALL
        .iter()
        .map(|t| {
            let is_active = *t == app.tab;
            Line::from(Span::styled(
                format!(" {} {} ", t.key_hint(), t.label()),
                if is_active {
                    Style::default().fg(C_BG).bg(C_ACCENT).bold()
                } else {
                    Style::default().fg(C_DIM)
                },
            ))
        })
        .collect();

    let tabs_widget = Tabs::new(tabs)
        .divider(Span::styled(" ", Style::default().fg(C_BORDER)))
        .style(Style::default().bg(C_BG));

    f.render_widget(tabs_widget, area);
}

fn render_tab_content(f: &mut Frame, area: Rect, app: &App, state: &AppState) {
    match app.tab {
        Tab::Overview => tui::tabs::overview::render(f, area, state, app),
        Tab::Agents => tui::tabs::agents::render(f, area, state, app),
        Tab::Chat => tui::tabs::chat::render(f, area, state, app),
        Tab::Missions => tui::tabs::missions::render(f, area, state, app),
        Tab::Sessions => tui::tabs::sessions::render(f, area, state, app),
        Tab::Skills => tui::tabs::skills::render(f, area, state, app),
        Tab::Approvals => tui::tabs::approvals::render(f, area, state, app),
        Tab::Logs => tui::tabs::logs::render(f, area, state, app),
        Tab::Nodes => tui::tabs::nodes::render(f, area, state, app),
    }
}

fn render_status_bar(f: &mut Frame, area: Rect, app: &App, state: &AppState) {
    let status = app.status_text(&Arc::new(state.clone()));
    let bar = Paragraph::new(Line::from(vec![
        Span::styled(status, Style::default().fg(C_DIM)),
        Span::raw("  "),
        dim("[?] Help  [q] Quit"),
    ]))
    .style(Style::default().bg(Color::Rgb(20, 20, 30)));

    f.render_widget(bar, area);
}

fn render_help_overlay(f: &mut Frame, area: Rect) {
    let popup_area = centered_popup(60, 70, area);

    f.render_widget(Clear, popup_area);

    let block = Block::default()
        .title(" ⌨ Keybindings ")
        .title_style(Style::default().fg(C_ACCENT).bold())
        .borders(Borders::ALL)
        .border_type(BorderType::Double)
        .border_style(Style::default().fg(C_ACCENT))
        .style(Style::default().bg(C_SURFACE));

    let inner = block.inner(popup_area);
    f.render_widget(block, popup_area);

    let help_text = vec![
        Line::from(Span::styled("Navigation".to_string(), Style::default().fg(C_ACCENT).bold())),
        Line::from(""),
        key_line("1-9", "Switch to tab"),
        key_line("Tab / Shift+Tab", "Next / previous tab"),
        key_line("j / k / ↑ / ↓", "Navigate list items"),
        key_line("g / G", "Go to top / bottom"),
        key_line("Enter", "Select item / confirm"),
        Line::from(""),
        Line::from(Span::styled("Actions".to_string(), Style::default().fg(C_ACCENT).bold())),
        Line::from(""),
        key_line("i", "Start chat input (Chat tab)"),
        key_line("Space", "Toggle skill (Skills tab)"),
        key_line("a / d", "Approve / Deny (Approvals tab)"),
        key_line("r", "Refresh data from gateway"),
        key_line("Esc", "Cancel / close"),
        Line::from(""),
        Line::from(Span::styled("General".to_string(), Style::default().fg(C_ACCENT).bold())),
        Line::from(""),
        key_line("?", "Toggle this help"),
        key_line("q / Ctrl+C", "Quit"),
    ];

    f.render_widget(Paragraph::new(help_text), inner);
}

fn key_line(key: &str, desc: &str) -> Line<'static> {
    Line::from(vec![
        Span::styled(format!("  {:20}", key), Style::default().fg(C_GREEN).bold()),
        Span::styled(desc.to_string(), Style::default().fg(C_TEXT)),
    ])
}

fn centered_popup(percent_x: u16, percent_y: u16, area: Rect) -> Rect {
    let vert = Layout::vertical([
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
    .split(vert[1])[1]
}
