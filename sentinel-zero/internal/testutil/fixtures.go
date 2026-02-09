// Package testutil provides shared test helpers and fixtures.
package testutil

import (
	"encoding/json"
	"time"

	"github.com/openclaw/sentinel-zero/internal/state"
)

// FixtureAgentPayload returns a realistic agent payload as gateway JSON.
func FixtureAgentPayload() map[string]interface{} {
	return map[string]interface{}{
		"id":          "agent-alpha",
		"displayName": "Alpha",
		"emoji":       "🐺",
		"vibe":        "Lead wolf",
		"role":        "lead",
		"status":      "WORKING",
		"workspace":   "/agents/alpha",
		"skills":      []interface{}{"web-search", "code-gen"},
		"createdAt":   time.Now().Add(-24 * time.Hour).Format(time.RFC3339),
		"lastActive":  time.Now().Format(time.RFC3339),
	}
}

// FixtureSessionPayload returns a session payload.
func FixtureSessionPayload() map[string]interface{} {
	return map[string]interface{}{
		"id":         "session-001",
		"sessionKey": "agent:agent-alpha:session-001",
		"agentId":    "agent-alpha",
		"status":     "active",
		"origin":     "cli",
		"tokensUsed": float64(1500),
		"createdAt":  time.Now().Add(-1 * time.Hour).Format(time.RFC3339),
		"updatedAt":  time.Now().Format(time.RFC3339),
	}
}

// FixtureSkillPayload returns a skill payload.
func FixtureSkillPayload() map[string]interface{} {
	return map[string]interface{}{
		"skillKey":    "web-search",
		"name":        "Web Search",
		"description": "Searches the internet",
		"disabled":    false,
		"category":    "search",
		"version":     "1.2.0",
		"author":      "OpenClaw",
		"requirements": map[string]interface{}{
			"bins": []interface{}{"curl"},
			"env":  []interface{}{"SEARCH_API_KEY"},
		},
	}
}

// FixtureMissionPayload returns a mission/run payload.
func FixtureMissionPayload() map[string]interface{} {
	return map[string]interface{}{
		"runId":    "run-42",
		"title":    "Deploy v2.0",
		"status":   "running",
		"priority": "high",
		"agentId":  "agent-alpha",
		"tags":     []interface{}{"deploy", "v2"},
	}
}

// FixtureNodePayload returns a node payload.
func FixtureNodePayload() map[string]interface{} {
	return map[string]interface{}{
		"id":     "node-gpu-1",
		"name":   "GPU Box",
		"status": "online",
		"paired": true,
		"caps":   []interface{}{"gpu", "inference", "training"},
	}
}

// FixtureApprovalPayload returns an approval payload.
func FixtureApprovalPayload() map[string]interface{} {
	return map[string]interface{}{
		"id":      "approval-1",
		"status":  "pending",
		"request": "Execute: rm -rf /tmp/cache",
		"source":  "event",
	}
}

// FixtureHelloOkJSON returns a hello-ok response payload as JSON.
func FixtureHelloOkJSON() json.RawMessage {
	return json.RawMessage(`{
		"type": "hello-ok",
		"protocol": 3,
		"methods": ["agents.list", "sessions.list", "skills.status", "skills.update", "node.list", "chat.history", "chat.send", "exec.approvals.list", "exec.approval.resolve"],
		"events": ["tick", "presence", "chat", "agent", "session.patch", "skill.updated", "exec.approval.requested", "node.status"],
		"auth": {
			"scopes": ["operator.read", "operator.write", "operator.approvals"],
			"role": "operator"
		},
		"server": {
			"id": "gw-1",
			"name": "OpenClaw Gateway",
			"version": "3.0.0"
		}
	}`)
}

// PopulatedAppState returns an AppState with test data for web/TUI tests.
func PopulatedAppState() *state.AppState {
	s := state.NewAppState()
	s.Connection = state.StatusConnected
	s.Agents = []state.Agent{
		{
			ID: "a1", Name: "Alpha", Emoji: "🐺", Role: state.RoleLead,
			Status: state.StatusWorking, Workspace: "/agents/a1",
			Skills: []string{"web-search"}, ActiveSessions: 1,
			CreatedAt: time.Now().Add(-48 * time.Hour), LastActive: time.Now(),
		},
		{
			ID: "a2", Name: "Beta", Emoji: "🦊", Role: state.RoleSpecialist,
			Status: state.StatusIdle, Workspace: "/agents/a2",
			CreatedAt: time.Now().Add(-24 * time.Hour), LastActive: time.Now().Add(-5 * time.Minute),
		},
	}
	s.Missions = []state.Task{
		{
			ID: "m1", Title: "Deploy v2", Status: state.TaskInProgress,
			Priority: state.PriorityHigh, AssignedAgentID: "a1",
			Tags: []string{"deploy"}, CreatedAt: time.Now().Add(-1 * time.Hour),
		},
	}
	s.Sessions = []state.Session{
		{
			ID: "s1", SessionKey: "agent:a1:s1", AgentID: "a1",
			Status: state.SessionActive, TokensUsed: 2500,
			CreatedAt: time.Now().Add(-30 * time.Minute), UpdatedAt: time.Now(),
		},
	}
	s.Skills = []state.Skill{
		{
			ID: "web-search", Name: "Web Search", Enabled: true,
			Category: state.SkillSearch, Icon: "🔍", Version: "1.0",
		},
	}
	s.System = state.SystemStatus{
		GatewayConnected: true,
		ActiveAgents:     2,
		UptimeMs:         3600000,
	}
	s.Logs = []state.LogEntry{
		{Level: "info", Message: "Gateway connected", Timestamp: time.Now()},
	}
	return s
}
