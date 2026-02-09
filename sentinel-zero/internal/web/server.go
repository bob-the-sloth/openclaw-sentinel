// Package web implements the HTMX-based web dashboard server.
package web

import (
	"context"
	"embed"
	"fmt"
	"html/template"
	"io/fs"
	"log/slog"
	"net/http"
	"os"

	"github.com/openclaw/sentinel-zero/internal/client"
	"github.com/openclaw/sentinel-zero/internal/state"
)

// Server serves the web dashboard.
type Server struct {
	hub      *state.Hub
	client   *client.Client
	log      *slog.Logger
	tmpl     *template.Template
	addr     string
	staticFS embed.FS
}

// New creates a web server. staticFS and templateFS are embedded from the project root.
func New(hub *state.Hub, cl *client.Client, addr string, staticFS, templateFS embed.FS) (*Server, error) {
	funcMap := template.FuncMap{
		"statusClass":  statusClass,
		"roleClass":    roleClass,
		"truncate":     truncate,
		"formatUptime": formatUptime,
		"enabledIcon":  enabledIcon,
		"add":          func(a, b int) int { return a + b },
		"deref":        func(b *bool) bool { return b != nil && *b },
	}

	tmpl, err := template.New("").Funcs(funcMap).ParseFS(templateFS, "web/templates/*.html", "web/templates/partials/*.html")
	if err != nil {
		return nil, fmt.Errorf("parsing templates: %w", err)
	}

	return &Server{
		hub:      hub,
		client:   cl,
		log:      slog.New(slog.NewTextHandler(os.Stderr, &slog.HandlerOptions{Level: slog.LevelInfo})),
		tmpl:     tmpl,
		addr:     addr,
		staticFS: staticFS,
	}, nil
}

// Run starts the HTTP server. Blocks until ctx is cancelled.
func (s *Server) Run(ctx context.Context) error {
	mux := http.NewServeMux()

	// Static files
	staticSub, err := fs.Sub(s.staticFS, "web/static")
	if err != nil {
		return fmt.Errorf("static fs: %w", err)
	}
	mux.Handle("/static/", http.StripPrefix("/static/", http.FileServer(http.FS(staticSub))))

	// Pages
	mux.HandleFunc("/", s.handleIndex)
	mux.HandleFunc("/tab/", s.handleTab)

	// API endpoints for HTMX actions
	mux.HandleFunc("/api/skills/toggle", s.handleSkillToggle)
	mux.HandleFunc("/api/approvals/resolve", s.handleApprovalResolve)
	mux.HandleFunc("/api/refresh", s.handleRefresh)

	// WebSocket for real-time updates
	mux.HandleFunc("/ws", s.handleWebSocket)

	server := &http.Server{
		Addr:    s.addr,
		Handler: mux,
	}

	go func() {
		<-ctx.Done()
		server.Close()
	}()

	s.log.Info("web server starting", "addr", s.addr)
	if err := server.ListenAndServe(); err != http.ErrServerClosed {
		return err
	}
	return nil
}

// Template helper functions.

func statusClass(status string) string {
	switch status {
	case "WORKING", "active", "connected":
		return "status-success"
	case "IDLE", "idle", "connecting":
		return "status-warning"
	case "OFFLINE", "closed", "disconnected":
		return "status-danger"
	default:
		return "status-muted"
	}
}

func roleClass(role string) string {
	switch role {
	case "LEAD":
		return "role-lead"
	case "SPC":
		return "role-specialist"
	case "INT":
		return "role-integrator"
	case "OPS":
		return "role-ops"
	case "CMD":
		return "role-commander"
	case "RSC":
		return "role-researcher"
	default:
		return "role-default"
	}
}

func truncate(s string, max int) string {
	if len(s) <= max {
		return s
	}
	if max <= 3 {
		return s[:max]
	}
	return s[:max-3] + "..."
}

func formatUptime(ms int64) string {
	secs := ms / 1000
	if secs < 60 {
		return fmt.Sprintf("%ds", secs)
	}
	if secs < 3600 {
		return fmt.Sprintf("%dm %ds", secs/60, secs%60)
	}
	hours := secs / 3600
	if hours < 24 {
		return fmt.Sprintf("%dh %dm", hours, (secs%3600)/60)
	}
	days := hours / 24
	return fmt.Sprintf("%dd %dh", days, hours%24)
}

func enabledIcon(enabled bool) string {
	if enabled {
		return "●"
	}
	return "○"
}
