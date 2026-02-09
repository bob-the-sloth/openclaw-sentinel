package tui

import "github.com/charmbracelet/lipgloss"

// Color palette — matches the web dashboard's CSS variables.
var (
	ColorPrimary   = lipgloss.Color("#6366f1") // indigo-500
	ColorSecondary = lipgloss.Color("#8b5cf6") // violet-500
	ColorSuccess   = lipgloss.Color("#22c55e") // green-500
	ColorWarning   = lipgloss.Color("#eab308") // yellow-500
	ColorDanger    = lipgloss.Color("#ef4444") // red-500
	ColorMuted     = lipgloss.Color("#6b7280") // gray-500
	ColorText      = lipgloss.Color("#e5e7eb") // gray-200
	ColorDim       = lipgloss.Color("#9ca3af") // gray-400
	ColorBg        = lipgloss.Color("#111827") // gray-900
	ColorBgAlt     = lipgloss.Color("#1f2937") // gray-800
	ColorBorder    = lipgloss.Color("#374151") // gray-700

	// Role colors
	ColorLead       = lipgloss.Color("#f59e0b") // amber
	ColorSpecialist = lipgloss.Color("#6366f1") // indigo
	ColorIntegrator = lipgloss.Color("#06b6d4") // cyan
	ColorOps        = lipgloss.Color("#22c55e") // green
	ColorCommander  = lipgloss.Color("#ec4899") // pink
	ColorResearcher = lipgloss.Color("#8b5cf6") // violet
)

// Styles
var (
	StyleTitle = lipgloss.NewStyle().
			Bold(true).
			Foreground(ColorPrimary).
			MarginBottom(1)

	StyleSubtitle = lipgloss.NewStyle().
			Foreground(ColorDim)

	StyleStatusBar = lipgloss.NewStyle().
			Background(ColorBgAlt).
			Foreground(ColorText).
			Padding(0, 1)

	StyleTabActive = lipgloss.NewStyle().
			Bold(true).
			Foreground(ColorPrimary).
			Border(lipgloss.NormalBorder(), false, false, true, false).
			BorderForeground(ColorPrimary).
			Padding(0, 1)

	StyleTabInactive = lipgloss.NewStyle().
			Foreground(ColorMuted).
			Padding(0, 1)

	StyleCard = lipgloss.NewStyle().
			Border(lipgloss.RoundedBorder()).
			BorderForeground(ColorBorder).
			Padding(0, 1)

	StyleBadge = lipgloss.NewStyle().
			Padding(0, 1)

	StyleKey = lipgloss.NewStyle().
			Foreground(ColorDim)

	StyleValue = lipgloss.NewStyle().
			Foreground(ColorText)

	StyleHelp = lipgloss.NewStyle().
			Foreground(ColorMuted)
)

// StatusBadge returns a styled badge for a status string.
func StatusBadge(status string) string {
	switch status {
	case "WORKING", "active", "running":
		return StyleBadge.Copy().
			Foreground(lipgloss.Color("#000")).
			Background(ColorSuccess).
			Render("● " + status)
	case "IDLE", "idle":
		return StyleBadge.Copy().
			Foreground(lipgloss.Color("#000")).
			Background(ColorWarning).
			Render("○ " + status)
	case "OFFLINE", "closed", "disconnected":
		return StyleBadge.Copy().
			Foreground(lipgloss.Color("#fff")).
			Background(ColorDanger).
			Render("⊘ " + status)
	default:
		return StyleBadge.Copy().
			Foreground(ColorText).
			Background(ColorBgAlt).
			Render(status)
	}
}

// RoleBadge returns a styled role indicator.
func RoleBadge(role string) string {
	var color lipgloss.Color
	switch role {
	case "LEAD":
		color = ColorLead
	case "SPC":
		color = ColorSpecialist
	case "INT":
		color = ColorIntegrator
	case "OPS":
		color = ColorOps
	case "CMD":
		color = ColorCommander
	case "RSC":
		color = ColorResearcher
	default:
		color = ColorMuted
	}
	return lipgloss.NewStyle().Foreground(color).Render(role)
}

// PriorityBadge returns a styled priority indicator.
func PriorityBadge(priority string) string {
	switch priority {
	case "urgent":
		return lipgloss.NewStyle().Foreground(ColorDanger).Bold(true).Render("▲▲ URGENT")
	case "high":
		return lipgloss.NewStyle().Foreground(ColorWarning).Render("▲ HIGH")
	case "medium":
		return lipgloss.NewStyle().Foreground(ColorDim).Render("● MED")
	case "low":
		return lipgloss.NewStyle().Foreground(ColorMuted).Render("▽ LOW")
	default:
		return lipgloss.NewStyle().Foreground(ColorMuted).Render(priority)
	}
}

// Truncate shortens a string to max length with ellipsis.
func Truncate(s string, max int) string {
	if len(s) <= max {
		return s
	}
	if max <= 3 {
		return s[:max]
	}
	return s[:max-3] + "..."
}
