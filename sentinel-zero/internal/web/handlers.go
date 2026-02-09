package web

import (
	"bytes"
	"encoding/json"
	"net/http"
	"strings"

	"github.com/openclaw/sentinel-zero/internal/state"
)

// handleIndex serves the full page layout with current state.
func (s *Server) handleIndex(w http.ResponseWriter, r *http.Request) {
	if r.URL.Path != "/" && r.URL.Path != "/dashboard" {
		http.NotFound(w, r)
		return
	}

	snap := s.hub.Snapshot()
	tab := r.URL.Query().Get("tab")
	if tab == "" {
		tab = "overview"
	}

	data := map[string]interface{}{
		"State":    snap,
		"ActiveTab": tab,
	}

	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	if err := s.tmpl.ExecuteTemplate(w, "layout.html", data); err != nil {
		s.log.Error("template error", "error", err)
		http.Error(w, "Template error", http.StatusInternalServerError)
	}
}

// handleTab renders a single tab's content as an HTMX partial.
func (s *Server) handleTab(w http.ResponseWriter, r *http.Request) {
	tab := strings.TrimPrefix(r.URL.Path, "/tab/")
	snap := s.hub.Snapshot()

	data := map[string]interface{}{
		"State":    snap,
		"ActiveTab": tab,
	}

	templateName := tab + ".html"
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	if err := s.tmpl.ExecuteTemplate(w, templateName, data); err != nil {
		s.log.Error("tab template error", "tab", tab, "error", err)
		http.Error(w, "Template not found: "+tab, http.StatusNotFound)
	}
}

// handleSkillToggle toggles a skill via the gateway.
func (s *Server) handleSkillToggle(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	skillKey := r.FormValue("skillKey")
	enabled := r.FormValue("enabled") == "true"

	if s.client != nil {
		_, err := s.client.Call(r.Context(), "skills.update", map[string]interface{}{
			"skillKey": skillKey,
			"enabled":  !enabled,
		})
		if err != nil {
			s.log.Error("skill toggle failed", "skill", skillKey, "error", err)
		}
	} else {
		// Demo mode: toggle locally
		s.hub.Update(state.EventSkillsUpdated, "", func(st *state.AppState) {
			for i := range st.Skills {
				if st.Skills[i].ID == skillKey || st.Skills[i].SkillKey == skillKey {
					st.Skills[i].Enabled = !enabled
					break
				}
			}
		})
	}

	// Return updated skills tab
	snap := s.hub.Snapshot()
	data := map[string]interface{}{
		"State":    snap,
		"ActiveTab": "skills",
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	s.tmpl.ExecuteTemplate(w, "skills.html", data)
}

// handleApprovalResolve resolves an execution approval.
func (s *Server) handleApprovalResolve(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	approvalID := r.FormValue("id")
	action := r.FormValue("action")

	if s.client != nil {
		_, err := s.client.Call(r.Context(), "exec.approval.resolve", map[string]interface{}{
			"id":     approvalID,
			"action": action,
		})
		if err != nil {
			s.log.Error("approval resolve failed", "id", approvalID, "error", err)
		}
	} else {
		// Demo mode: remove locally
		s.hub.Update(state.EventApprovalsUpdated, "", func(st *state.AppState) {
			for i, a := range st.Approvals {
				if a.ID == approvalID {
					st.Approvals = append(st.Approvals[:i], st.Approvals[i+1:]...)
					break
				}
			}
		})
	}

	// Return updated approvals tab
	snap := s.hub.Snapshot()
	data := map[string]interface{}{
		"State":    snap,
		"ActiveTab": "approvals",
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	s.tmpl.ExecuteTemplate(w, "approvals.html", data)
}

// handleRefresh triggers a full state refresh.
func (s *Server) handleRefresh(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	if s.client != nil {
		go s.client.RefreshAll(r.Context())
	}

	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Write([]byte(`<div id="refresh-status">Refreshing...</div>`))
}

// renderFragment renders a template to a string for WebSocket delivery.
func (s *Server) renderFragment(templateName string, data interface{}) (string, error) {
	var buf bytes.Buffer
	if err := s.tmpl.ExecuteTemplate(&buf, templateName, data); err != nil {
		return "", err
	}
	return buf.String(), nil
}

// renderStateFragments renders all OOB fragments for the current state.
func (s *Server) renderStateFragments(tab string) (string, error) {
	snap := s.hub.Snapshot()
	data := map[string]interface{}{
		"State":    snap,
		"ActiveTab": tab,
	}

	// Render the header (always updated)
	header, err := s.renderFragment("header.html", data)
	if err != nil {
		return "", err
	}

	// Render the sidebar
	sidebar, err := s.renderFragment("sidebar.html", data)
	if err != nil {
		return "", err
	}

	// Render active tab content
	tabContent, _ := s.renderFragment(tab+".html", data)

	// Combine as OOB swaps
	var parts []string
	parts = append(parts, header)
	parts = append(parts, sidebar)
	if tabContent != "" {
		parts = append(parts, tabContent)
	}

	return strings.Join(parts, "\n"), nil
}

// statusJSON returns connection status as JSON (for health checks).
func (s *Server) statusJSON() []byte {
	snap := s.hub.Snapshot()
	data, _ := json.Marshal(map[string]interface{}{
		"connection": snap.Connection,
		"agents":     len(snap.Agents),
		"sessions":   len(snap.Sessions),
		"approvals":  len(snap.Approvals),
	})
	return data
}
