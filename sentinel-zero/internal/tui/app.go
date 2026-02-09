// Package tui implements the Bubble Tea terminal UI.
package tui

import (
	"context"
	"fmt"
	"strings"

	tea "github.com/charmbracelet/bubbletea"
	"github.com/charmbracelet/lipgloss"
	"github.com/openclaw/sentinel-zero/internal/client"
	"github.com/openclaw/sentinel-zero/internal/state"
)

// Tab identifiers.
const (
	TabOverview   = 0
	TabAgents     = 1
	TabMissions   = 2
	TabSessions   = 3
	TabSkills     = 4
	TabChat       = 5
	TabApprovals  = 6
	TabNodes      = 7
	TabLogs       = 8
	NumTabs       = 9
)

var tabNames = [NumTabs]string{
	"Overview", "Agents", "Missions", "Sessions",
	"Skills", "Chat", "Approvals", "Nodes", "Logs",
}

// stateMsg carries a hub state update into the Bubble Tea event loop.
type stateMsg struct{ snap *state.AppState }

// Model is the top-level Bubble Tea model.
type Model struct {
	hub      *state.Hub
	client   *client.Client
	ctx      context.Context
	sub      *state.Subscriber

	snap     *state.AppState
	tab      int
	cursor   int
	width    int
	height   int
	input    string
	inputOn  bool
	quitting bool
}

// New creates a new TUI model.
func New(hub *state.Hub, cl *client.Client, ctx context.Context) Model {
	return Model{
		hub:    hub,
		client: cl,
		ctx:    ctx,
		snap:   hub.Snapshot(),
	}
}

// Init starts the state subscription.
func (m Model) Init() tea.Cmd {
	m.sub = m.hub.Subscribe(nil)
	return waitForState(m.sub)
}

func waitForState(sub *state.Subscriber) tea.Cmd {
	return func() tea.Msg {
		_, ok := <-sub.C
		if !ok {
			return nil
		}
		return stateMsg{}
	}
}

// Update handles messages.
func (m Model) Update(msg tea.Msg) (tea.Model, tea.Cmd) {
	switch msg := msg.(type) {
	case tea.KeyMsg:
		return m.handleKey(msg)

	case tea.WindowSizeMsg:
		m.width = msg.Width
		m.height = msg.Height
		return m, nil

	case stateMsg:
		m.snap = m.hub.Snapshot()
		// Re-subscribe for next event
		return m, waitForState(m.sub)
	}
	return m, nil
}

func (m Model) handleKey(msg tea.KeyMsg) (tea.Model, tea.Cmd) {
	// Input mode handling
	if m.inputOn {
		switch msg.String() {
		case "enter":
			if m.tab == TabChat && m.input != "" {
				go m.sendChat()
			}
			m.input = ""
			m.inputOn = false
		case "esc":
			m.input = ""
			m.inputOn = false
		case "backspace":
			if len(m.input) > 0 {
				m.input = m.input[:len(m.input)-1]
			}
		default:
			if len(msg.String()) == 1 || msg.String() == " " {
				m.input += msg.String()
			}
		}
		return m, nil
	}

	switch msg.String() {
	case "q", "ctrl+c":
		m.quitting = true
		if m.sub != nil {
			m.hub.Unsubscribe(m.sub)
		}
		return m, tea.Quit

	case "1", "2", "3", "4", "5", "6", "7", "8", "9":
		idx := int(msg.String()[0] - '1')
		if idx < NumTabs {
			m.tab = idx
			m.cursor = 0
		}

	case "tab":
		m.tab = (m.tab + 1) % NumTabs
		m.cursor = 0

	case "shift+tab":
		m.tab = (m.tab - 1 + NumTabs) % NumTabs
		m.cursor = 0

	case "j", "down":
		m.cursor++

	case "k", "up":
		if m.cursor > 0 {
			m.cursor--
		}

	case "i":
		if m.tab == TabChat {
			m.inputOn = true
		}

	case " ":
		if m.tab == TabSkills {
			m.toggleSkill()
		}

	case "a":
		if m.tab == TabApprovals {
			m.resolveApproval(true)
		}

	case "d":
		if m.tab == TabApprovals {
			m.resolveApproval(false)
		}

	case "r":
		if m.client != nil {
			go m.client.RefreshAll(m.ctx)
		}
	}

	return m, nil
}

func (m *Model) sendChat() {
	snap := m.hub.Snapshot()
	if len(snap.Sessions) == 0 {
		return
	}
	sessionKey := snap.Sessions[0].SessionKey
	if m.client != nil {
		m.client.Call(m.ctx, "chat.send", map[string]interface{}{
			"sessionKey": sessionKey,
			"content":    m.input,
			"role":       "user",
		})
	} else {
		// Demo mode: apply locally
		m.hub.Update(state.EventChatUpdated, sessionKey, func(s *state.AppState) {
			s.Chat[sessionKey] = append(s.Chat[sessionKey], state.ChatMessage{
				Role: "user", Content: m.input,
			})
		})
	}
}

func (m *Model) toggleSkill() {
	snap := m.hub.Snapshot()
	if m.cursor >= len(snap.Skills) {
		return
	}
	skill := snap.Skills[m.cursor]
	if m.client != nil {
		m.client.Call(m.ctx, "skills.update", map[string]interface{}{
			"skillKey": skill.SkillKey,
			"enabled":  !skill.Enabled,
		})
	} else {
		// Demo mode: toggle locally
		m.hub.Update(state.EventSkillsUpdated, "", func(s *state.AppState) {
			for i := range s.Skills {
				if s.Skills[i].ID == skill.ID {
					s.Skills[i].Enabled = !s.Skills[i].Enabled
					break
				}
			}
		})
	}
}

func (m *Model) resolveApproval(approve bool) {
	snap := m.hub.Snapshot()
	if m.cursor >= len(snap.Approvals) {
		return
	}
	approval := snap.Approvals[m.cursor]
	action := "deny"
	if approve {
		action = "approve"
	}
	if m.client != nil {
		m.client.Call(m.ctx, "exec.approval.resolve", map[string]interface{}{
			"id":     approval.ID,
			"action": action,
		})
	} else {
		// Demo mode: remove locally
		m.hub.Update(state.EventApprovalsUpdated, "", func(s *state.AppState) {
			for i, a := range s.Approvals {
				if a.ID == approval.ID {
					s.Approvals = append(s.Approvals[:i], s.Approvals[i+1:]...)
					break
				}
			}
		})
	}
	_ = action
}

// View renders the full TUI.
func (m Model) View() string {
	if m.quitting {
		return "Goodbye!\n"
	}
	if m.width == 0 {
		return "Loading..."
	}

	// Layout: header + tabs + content + status bar
	header := m.renderHeader()
	tabs := m.renderTabs()
	statusBar := m.renderStatusBar()

	// Content area gets remaining height
	usedHeight := lipgloss.Height(header) + lipgloss.Height(tabs) + lipgloss.Height(statusBar)
	contentHeight := m.height - usedHeight - 2

	content := m.renderContent(contentHeight)

	return lipgloss.JoinVertical(lipgloss.Left,
		header,
		tabs,
		content,
		statusBar,
	)
}

func (m Model) renderHeader() string {
	connStatus := string(m.snap.Connection)
	connStyle := lipgloss.NewStyle().Foreground(ColorDanger)
	if m.snap.Connection == state.StatusConnected {
		connStyle = lipgloss.NewStyle().Foreground(ColorSuccess)
	} else if m.snap.Connection == state.StatusConnecting {
		connStyle = lipgloss.NewStyle().Foreground(ColorWarning)
	}

	title := lipgloss.NewStyle().Bold(true).Foreground(ColorPrimary).Render("⚡ Sentinel Zero")
	conn := connStyle.Render("● " + connStatus)

	agentCount := fmt.Sprintf("%d agents", len(m.snap.Agents))
	sessionCount := fmt.Sprintf("%d sessions", len(m.snap.Sessions))
	approvalCount := ""
	if len(m.snap.Approvals) > 0 {
		approvalCount = lipgloss.NewStyle().Foreground(ColorWarning).Bold(true).
			Render(fmt.Sprintf(" ⚠ %d approvals", len(m.snap.Approvals)))
	}

	left := title + "  " + conn
	right := lipgloss.NewStyle().Foreground(ColorDim).Render(agentCount+"  "+sessionCount) + approvalCount

	gap := m.width - lipgloss.Width(left) - lipgloss.Width(right)
	if gap < 1 {
		gap = 1
	}

	return left + strings.Repeat(" ", gap) + right
}

func (m Model) renderTabs() string {
	var tabs []string
	for i, name := range tabNames {
		label := fmt.Sprintf("%d:%s", i+1, name)
		if i == m.tab {
			tabs = append(tabs, StyleTabActive.Render(label))
		} else {
			tabs = append(tabs, StyleTabInactive.Render(label))
		}
	}
	return lipgloss.JoinHorizontal(lipgloss.Bottom, tabs...)
}

func (m Model) renderStatusBar() string {
	help := "q:quit  1-9:tabs  j/k:scroll  r:refresh"
	switch m.tab {
	case TabChat:
		help += "  i:input"
	case TabSkills:
		help += "  space:toggle"
	case TabApprovals:
		help += "  a:approve  d:deny"
	}

	if m.inputOn {
		help = "enter:send  esc:cancel  > " + m.input + "█"
	}

	errMsg := ""
	if m.snap.LastError != "" {
		errMsg = lipgloss.NewStyle().Foreground(ColorDanger).Render(" ⚠ " + Truncate(m.snap.LastError, 50))
	}

	return StyleStatusBar.Width(m.width).Render(
		StyleHelp.Render(help) + errMsg,
	)
}

// Run starts the Bubble Tea program.
func Run(hub *state.Hub, cl *client.Client, ctx context.Context) error {
	model := New(hub, cl, ctx)
	p := tea.NewProgram(model, tea.WithAltScreen())
	_, err := p.Run()
	return err
}
