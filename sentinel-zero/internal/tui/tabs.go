package tui

import (
	"fmt"
	"strings"
	"time"

	"github.com/charmbracelet/lipgloss"
	"github.com/openclaw/sentinel-zero/internal/state"
)

func (m Model) renderContent(height int) string {
	switch m.tab {
	case TabOverview:
		return m.renderOverview(height)
	case TabAgents:
		return m.renderAgents(height)
	case TabMissions:
		return m.renderMissions(height)
	case TabSessions:
		return m.renderSessions(height)
	case TabSkills:
		return m.renderSkills(height)
	case TabChat:
		return m.renderChat(height)
	case TabApprovals:
		return m.renderApprovals(height)
	case TabNodes:
		return m.renderNodes(height)
	case TabLogs:
		return m.renderLogs(height)
	default:
		return ""
	}
}

// --- Overview Tab ---

func (m Model) renderOverview(height int) string {
	s := m.snap

	uptimeStr := formatDuration(time.Duration(s.System.UptimeMs) * time.Millisecond)

	working, idle, offline := 0, 0, 0
	for _, a := range s.Agents {
		switch a.Status {
		case state.StatusWorking:
			working++
		case state.StatusIdle:
			idle++
		case state.StatusOffline:
			offline++
		}
	}

	lines := []string{
		StyleTitle.Render("System Overview"),
		"",
		fmt.Sprintf("  %s  %s  %s",
			StyleKey.Render("Gateway:"),
			StatusBadge(string(s.Connection)),
			StyleDim(s.System.GatewayURL)),
		fmt.Sprintf("  %s  %s", StyleKey.Render("Uptime:"), StyleValue.Render(uptimeStr)),
		"",
		fmt.Sprintf("  %s  %d total  │  %s %d  %s %d  %s %d",
			StyleKey.Render("Agents:"),
			len(s.Agents),
			lipgloss.NewStyle().Foreground(ColorSuccess).Render("●"),
			working,
			lipgloss.NewStyle().Foreground(ColorWarning).Render("○"),
			idle,
			lipgloss.NewStyle().Foreground(ColorDanger).Render("⊘"),
			offline),
		fmt.Sprintf("  %s  %d active", StyleKey.Render("Sessions:"), len(s.Sessions)),
		fmt.Sprintf("  %s  %d registered", StyleKey.Render("Skills:"), len(s.Skills)),
		fmt.Sprintf("  %s  %d connected", StyleKey.Render("Nodes:"), len(s.Nodes)),
	}

	if len(s.Approvals) > 0 {
		lines = append(lines, "",
			lipgloss.NewStyle().Bold(true).Foreground(ColorWarning).
				Render(fmt.Sprintf("  ⚠ %d pending approval(s)", len(s.Approvals))))
	}

	if len(s.Scopes) > 0 {
		lines = append(lines, "",
			fmt.Sprintf("  %s  %s", StyleKey.Render("Scopes:"), StyleDim(strings.Join(s.Scopes, ", "))))
	}

	return joinAndTrunc(lines, height)
}

// --- Agents Tab ---

func (m Model) renderAgents(height int) string {
	agents := m.snap.Agents
	if len(agents) == 0 {
		return StyleSubtitle.Render("  No agents connected")
	}

	var lines []string
	lines = append(lines, StyleTitle.Render("Agents")+" "+StyleDim(fmt.Sprintf("(%d)", len(agents))))
	lines = append(lines, "")

	header := fmt.Sprintf("  %-20s %-8s %-10s %-6s %-8s",
		"NAME", "ROLE", "STATUS", "SESS", "TOKENS")
	lines = append(lines, StyleKey.Render(header))
	lines = append(lines, "  "+strings.Repeat("─", 60))

	for i, a := range agents {
		cursor := "  "
		if i == m.cursor {
			cursor = "▸ "
		}
		name := a.Emoji + " " + Truncate(a.Name, 16)
		row := fmt.Sprintf("%s%-20s %-8s %-10s %-6d %-8d",
			cursor, name, RoleBadge(string(a.Role)),
			StatusBadge(string(a.Status)),
			a.ActiveSessions, a.TotalTokens)
		lines = append(lines, row)
	}

	return joinAndTrunc(lines, height)
}

// --- Missions Tab ---

func (m Model) renderMissions(height int) string {
	missions := m.snap.Missions
	if len(missions) == 0 {
		return StyleSubtitle.Render("  No missions")
	}

	var lines []string
	lines = append(lines, StyleTitle.Render("Missions")+" "+StyleDim(fmt.Sprintf("(%d)", len(missions))))
	lines = append(lines, "")

	for i, t := range missions {
		cursor := "  "
		if i == m.cursor {
			cursor = "▸ "
		}
		status := taskStatusBadge(string(t.Status))
		priority := PriorityBadge(string(t.Priority))
		title := Truncate(t.Title, m.width-50)
		agent := ""
		if t.AssignedAgentID != "" {
			agent = StyleDim("→ " + Truncate(t.AssignedAgentID, 12))
		}
		lines = append(lines, fmt.Sprintf("%s%s  %s  %s  %s", cursor, status, priority, title, agent))
	}

	return joinAndTrunc(lines, height)
}

func taskStatusBadge(status string) string {
	switch status {
	case "IN_PROGRESS":
		return lipgloss.NewStyle().Foreground(ColorSuccess).Render("◉ WIP")
	case "DONE":
		return lipgloss.NewStyle().Foreground(ColorDim).Render("✓ DONE")
	case "REVIEW":
		return lipgloss.NewStyle().Foreground(ColorWarning).Render("◎ REV")
	case "ASSIGNED":
		return lipgloss.NewStyle().Foreground(ColorSpecialist).Render("◌ ASG")
	default:
		return lipgloss.NewStyle().Foreground(ColorMuted).Render("○ NEW")
	}
}

// --- Sessions Tab ---

func (m Model) renderSessions(height int) string {
	sessions := m.snap.Sessions
	if len(sessions) == 0 {
		return StyleSubtitle.Render("  No sessions")
	}

	var lines []string
	lines = append(lines, StyleTitle.Render("Sessions")+" "+StyleDim(fmt.Sprintf("(%d)", len(sessions))))
	lines = append(lines, "")

	header := fmt.Sprintf("  %-24s %-14s %-8s %-10s",
		"KEY", "AGENT", "STATUS", "TOKENS")
	lines = append(lines, StyleKey.Render(header))
	lines = append(lines, "  "+strings.Repeat("─", 60))

	for i, s := range sessions {
		cursor := "  "
		if i == m.cursor {
			cursor = "▸ "
		}
		key := Truncate(s.SessionKey, 22)
		agent := Truncate(s.AgentID, 12)
		status := StatusBadge(string(s.Status))
		lines = append(lines, fmt.Sprintf("%s%-24s %-14s %-8s %d",
			cursor, key, agent, status, s.TokensUsed))
	}

	return joinAndTrunc(lines, height)
}

// --- Skills Tab ---

func (m Model) renderSkills(height int) string {
	skills := m.snap.Skills
	if len(skills) == 0 {
		return StyleSubtitle.Render("  No skills registered")
	}

	var lines []string
	lines = append(lines, StyleTitle.Render("Skills")+" "+StyleDim(fmt.Sprintf("(%d)  space:toggle", len(skills))))
	lines = append(lines, "")

	for i, sk := range skills {
		cursor := "  "
		if i == m.cursor {
			cursor = "▸ "
		}
		toggle := lipgloss.NewStyle().Foreground(ColorDanger).Render("○")
		if sk.Enabled {
			toggle = lipgloss.NewStyle().Foreground(ColorSuccess).Render("●")
		}
		name := sk.Icon + " " + Truncate(sk.Name, 20)
		desc := StyleDim(Truncate(sk.Description, m.width-40))
		cat := lipgloss.NewStyle().Foreground(ColorDim).Render(string(sk.Category))

		lines = append(lines, fmt.Sprintf("%s%s %-24s %s  %s", cursor, toggle, name, cat, desc))
	}

	return joinAndTrunc(lines, height)
}

// --- Chat Tab ---

func (m Model) renderChat(height int) string {
	snap := m.snap

	if len(snap.Sessions) == 0 {
		return StyleSubtitle.Render("  No sessions for chat")
	}

	// Use first session for now
	sessionKey := snap.Sessions[0].SessionKey
	messages := snap.Chat[sessionKey]

	var lines []string
	lines = append(lines, StyleTitle.Render("Chat")+" "+StyleDim(sessionKey)+" "+StyleDim("i:type"))
	lines = append(lines, "")

	if len(messages) == 0 {
		lines = append(lines, StyleSubtitle.Render("  No messages yet"))
	} else {
		// Show last N messages that fit
		start := 0
		if len(messages) > height-4 {
			start = len(messages) - (height - 4)
		}
		for _, msg := range messages[start:] {
			roleStyle := lipgloss.NewStyle().Foreground(ColorDim)
			switch msg.Role {
			case "user":
				roleStyle = lipgloss.NewStyle().Foreground(ColorPrimary).Bold(true)
			case "assistant":
				roleStyle = lipgloss.NewStyle().Foreground(ColorSuccess)
			case "system":
				roleStyle = lipgloss.NewStyle().Foreground(ColorWarning)
			}
			ts := msg.Timestamp.Format("15:04")
			content := Truncate(msg.Content, m.width-20)
			lines = append(lines, fmt.Sprintf("  %s %s %s",
				StyleDim(ts), roleStyle.Render(msg.Role+":"), content))
		}
	}

	return joinAndTrunc(lines, height)
}

// --- Approvals Tab ---

func (m Model) renderApprovals(height int) string {
	approvals := m.snap.Approvals
	if len(approvals) == 0 {
		return StyleSubtitle.Render("  No pending approvals")
	}

	var lines []string
	lines = append(lines, StyleTitle.Render("Approvals")+
		" "+lipgloss.NewStyle().Foreground(ColorWarning).Bold(true).
			Render(fmt.Sprintf("(%d pending)", len(approvals)))+
		" "+StyleDim("a:approve  d:deny"))
	lines = append(lines, "")

	for i, a := range approvals {
		cursor := "  "
		if i == m.cursor {
			cursor = "▸ "
		}
		status := StatusBadge(a.Status)
		request := Truncate(a.Request, m.width-40)
		ts := ""
		if !a.RequestedAt.IsZero() {
			ts = StyleDim(a.RequestedAt.Format("15:04:05"))
		}
		lines = append(lines, fmt.Sprintf("%s%s  %s  %s  %s",
			cursor, status, Truncate(a.ID, 12), request, ts))
	}

	return joinAndTrunc(lines, height)
}

// --- Nodes Tab ---

func (m Model) renderNodes(height int) string {
	nodes := m.snap.Nodes
	if len(nodes) == 0 {
		return StyleSubtitle.Render("  No nodes connected")
	}

	var lines []string
	lines = append(lines, StyleTitle.Render("Nodes")+" "+StyleDim(fmt.Sprintf("(%d)", len(nodes))))
	lines = append(lines, "")

	header := fmt.Sprintf("  %-16s %-16s %-10s %-8s %-20s",
		"ID", "NAME", "STATUS", "PAIRED", "CAPABILITIES")
	lines = append(lines, StyleKey.Render(header))
	lines = append(lines, "  "+strings.Repeat("─", 70))

	for i, n := range nodes {
		cursor := "  "
		if i == m.cursor {
			cursor = "▸ "
		}
		id := Truncate(n.ID, 14)
		name := Truncate(n.Name, 14)
		status := StatusBadge(n.Status)
		paired := StyleDim("?")
		if n.Paired != nil {
			if *n.Paired {
				paired = lipgloss.NewStyle().Foreground(ColorSuccess).Render("yes")
			} else {
				paired = lipgloss.NewStyle().Foreground(ColorDanger).Render("no")
			}
		}
		caps := StyleDim(Truncate(strings.Join(n.Caps, ","), 18))
		lines = append(lines, fmt.Sprintf("%s%-16s %-16s %-10s %-8s %s",
			cursor, id, name, status, paired, caps))
	}

	return joinAndTrunc(lines, height)
}

// --- Logs Tab ---

func (m Model) renderLogs(height int) string {
	logs := m.snap.Logs
	if len(logs) == 0 {
		return StyleSubtitle.Render("  No log entries")
	}

	var lines []string
	lines = append(lines, StyleTitle.Render("Logs")+" "+StyleDim(fmt.Sprintf("(%d entries)", len(logs))))
	lines = append(lines, "")

	// Show last N entries
	start := 0
	if len(logs) > height-4 {
		start = len(logs) - (height - 4)
	}

	for _, entry := range logs[start:] {
		levelStyle := lipgloss.NewStyle().Foreground(ColorDim)
		switch entry.Level {
		case "error":
			levelStyle = lipgloss.NewStyle().Foreground(ColorDanger).Bold(true)
		case "warn":
			levelStyle = lipgloss.NewStyle().Foreground(ColorWarning)
		case "info":
			levelStyle = lipgloss.NewStyle().Foreground(ColorSuccess)
		case "debug":
			levelStyle = lipgloss.NewStyle().Foreground(ColorMuted)
		}

		ts := entry.Timestamp.Format("15:04:05")
		level := levelStyle.Render(fmt.Sprintf("%-5s", entry.Level))
		msg := Truncate(entry.Message, m.width-30)
		source := ""
		if entry.Source != "" {
			source = StyleDim(" [" + entry.Source + "]")
		}

		lines = append(lines, fmt.Sprintf("  %s %s %s%s", StyleDim(ts), level, msg, source))
	}

	return joinAndTrunc(lines, height)
}

// --- Helpers ---

func StyleDim(s string) string {
	return lipgloss.NewStyle().Foreground(ColorDim).Render(s)
}

func joinAndTrunc(lines []string, maxHeight int) string {
	if maxHeight <= 0 {
		maxHeight = 20
	}
	if len(lines) > maxHeight {
		lines = lines[:maxHeight]
	}
	return strings.Join(lines, "\n")
}

func formatDuration(d time.Duration) string {
	if d < time.Minute {
		return fmt.Sprintf("%ds", int(d.Seconds()))
	}
	if d < time.Hour {
		return fmt.Sprintf("%dm %ds", int(d.Minutes()), int(d.Seconds())%60)
	}
	if d < 24*time.Hour {
		return fmt.Sprintf("%dh %dm", int(d.Hours()), int(d.Minutes())%60)
	}
	days := int(d.Hours()) / 24
	hours := int(d.Hours()) % 24
	return fmt.Sprintf("%dd %dh", days, hours)
}
