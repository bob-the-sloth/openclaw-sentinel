// Package demo provides mock data and simulated activity for preview mode.
package demo

import (
	"context"
	"math/rand"
	"time"

	"github.com/openclaw/sentinel-zero/internal/state"
)

var boolTrue = true

// Populate fills the Hub with realistic mock data so users can preview the UI
// without a live gateway connection.
func Populate(hub *state.Hub) {
	now := time.Now()

	hub.Update(state.EventConnectionChange, "", func(s *state.AppState) {
		s.Connection = state.StatusConnected
	})

	hub.Update(state.EventAgentsUpdated, "", func(s *state.AppState) {
		s.Agents = []state.Agent{
			{
				ID: "agent-alpha", Name: "Alpha", Emoji: "\U0001F43A", Vibe: "Lead wolf",
				Role: state.RoleLead, Status: state.StatusWorking, Workspace: "/agents/alpha",
				ActiveSessions: 2, TotalTokens: 145_000,
				Skills:    []string{"web-search", "code-gen", "file-edit"},
				CreatedAt: now.Add(-72 * time.Hour), LastActive: now,
			},
			{
				ID: "agent-beta", Name: "Beta", Emoji: "\U0001F98A", Vibe: "Foxy researcher",
				Role: state.RoleResearcher, Status: state.StatusWorking, Workspace: "/agents/beta",
				ActiveSessions: 1, TotalTokens: 89_000,
				Skills:    []string{"web-search", "doc-gen"},
				CreatedAt: now.Add(-48 * time.Hour), LastActive: now.Add(-30 * time.Second),
			},
			{
				ID: "agent-gamma", Name: "Gamma", Emoji: "\U0001F916", Vibe: "Code machine",
				Role: state.RoleSpecialist, Status: state.StatusIdle, Workspace: "/agents/gamma",
				ActiveSessions: 0, TotalTokens: 210_000,
				Skills:    []string{"code-gen", "file-edit", "test-runner"},
				CreatedAt: now.Add(-96 * time.Hour), LastActive: now.Add(-5 * time.Minute),
			},
			{
				ID: "agent-delta", Name: "Delta", Emoji: "\U0001F6E1\uFE0F", Vibe: "Guardian ops",
				Role: state.RoleOps, Status: state.StatusWorking, Workspace: "/agents/delta",
				ActiveSessions: 1, TotalTokens: 56_000,
				Skills:    []string{"deploy", "monitor", "rollback"},
				CreatedAt: now.Add(-24 * time.Hour), LastActive: now.Add(-2 * time.Second),
			},
			{
				ID: "agent-epsilon", Name: "Epsilon", Emoji: "\U0001F4A4",
				Role: state.RoleSpecialist, Status: state.StatusOffline, Workspace: "/agents/epsilon",
				CreatedAt: now.Add(-168 * time.Hour), LastActive: now.Add(-2 * time.Hour),
			},
		}
	})

	hub.Update(state.EventMissionsUpdated, "", func(s *state.AppState) {
		s.Missions = []state.Task{
			{
				ID: "run-101", Title: "Deploy v2.4 to production", Status: state.TaskInProgress,
				Priority: state.PriorityHigh, AssignedAgentID: "agent-alpha",
				Tags: []string{"deploy", "v2.4"}, CreatedAt: now.Add(-2 * time.Hour),
			},
			{
				ID: "run-102", Title: "Research competitor API changes", Status: state.TaskInProgress,
				Priority: state.PriorityMedium, AssignedAgentID: "agent-beta",
				Tags: []string{"research"}, CreatedAt: now.Add(-90 * time.Minute),
			},
			{
				ID: "run-103", Title: "Fix auth token refresh bug", Status: state.TaskAssigned,
				Priority: state.PriorityUrgent, AssignedAgentID: "agent-delta",
				Tags: []string{"bugfix", "auth"}, CreatedAt: now.Add(-45 * time.Minute),
			},
			{
				ID: "run-104", Title: "Update API documentation", Status: state.TaskInbox,
				Priority: state.PriorityLow,
				Tags: []string{"docs"}, CreatedAt: now.Add(-30 * time.Minute),
			},
			{
				ID: "run-100", Title: "Migrate database schema v3", Status: state.TaskDone,
				Priority: state.PriorityHigh, AssignedAgentID: "agent-gamma",
				Tags: []string{"migration", "db"}, CreatedAt: now.Add(-6 * time.Hour),
			},
		}
	})

	hub.Update(state.EventSessionsUpdated, "", func(s *state.AppState) {
		s.Sessions = []state.Session{
			{
				ID: "s1", SessionKey: "agent:agent-alpha:s1", AgentID: "agent-alpha",
				Status: state.SessionActive, Origin: "cli", TokensUsed: 12_500,
				CreatedAt: now.Add(-45 * time.Minute), UpdatedAt: now,
			},
			{
				ID: "s2", SessionKey: "agent:agent-alpha:s2", AgentID: "agent-alpha",
				Status: state.SessionActive, Origin: "api", TokensUsed: 8_300,
				CreatedAt: now.Add(-20 * time.Minute), UpdatedAt: now,
			},
			{
				ID: "s3", SessionKey: "agent:agent-beta:s3", AgentID: "agent-beta",
				Status: state.SessionActive, Origin: "cli", TokensUsed: 4_200,
				CreatedAt: now.Add(-15 * time.Minute), UpdatedAt: now,
			},
			{
				ID: "s4", SessionKey: "agent:agent-delta:s4", AgentID: "agent-delta",
				Status: state.SessionActive, Origin: "event", TokensUsed: 1_800,
				CreatedAt: now.Add(-5 * time.Minute), UpdatedAt: now,
			},
			{
				ID: "s0", SessionKey: "agent:agent-gamma:s0", AgentID: "agent-gamma",
				Status: state.SessionClosed, Origin: "cli", TokensUsed: 34_000,
				CreatedAt: now.Add(-3 * time.Hour), UpdatedAt: now.Add(-1 * time.Hour),
			},
		}
	})

	hub.Update(state.EventSkillsUpdated, "", func(s *state.AppState) {
		s.Skills = []state.Skill{
			{
				ID: "web-search", Name: "Web Search", Description: "Search the internet for information",
				Enabled: true, Category: state.SkillSearch, Icon: "\U0001F50D", Version: "2.1.0", Author: "OpenClaw",
				Requirements: []state.SkillRequirement{
					{Type: "api_key", Name: "SEARCH_API_KEY", Installed: true},
				},
			},
			{
				ID: "code-gen", Name: "Code Generation", Description: "Generate and modify code",
				Enabled: true, Category: state.SkillCode, Icon: "\U0001F4BB", Version: "3.0.1", Author: "OpenClaw",
			},
			{
				ID: "file-edit", Name: "File Editor", Description: "Read and edit files in workspace",
				Enabled: true, Category: state.SkillCode, Icon: "\U0001F4DD", Version: "1.5.0", Author: "OpenClaw",
				Requirements: []state.SkillRequirement{
					{Type: "binary", Name: "git", Installed: true},
				},
			},
			{
				ID: "doc-gen", Name: "Documentation Gen", Description: "Generate technical documentation",
				Enabled: true, Category: state.SkillLLM, Icon: "\U0001F4D6", Version: "1.2.0", Author: "Community",
			},
			{
				ID: "test-runner", Name: "Test Runner", Description: "Execute and analyze test suites",
				Enabled: true, Category: state.SkillCode, Icon: "\u2705", Version: "2.0.0", Author: "OpenClaw",
				Requirements: []state.SkillRequirement{
					{Type: "binary", Name: "node", Installed: true},
					{Type: "binary", Name: "pytest", Installed: false},
				},
			},
			{
				ID: "deploy", Name: "Deploy", Description: "Deploy applications to production",
				Enabled: true, Category: state.SkillUtility, Icon: "\U0001F680", Version: "1.0.0", Author: "OpenClaw",
			},
			{
				ID: "monitor", Name: "System Monitor", Description: "Monitor system health and metrics",
				Enabled: true, Category: state.SkillUtility, Icon: "\U0001F4CA", Version: "1.1.0", Author: "OpenClaw",
			},
			{
				ID: "slack-notify", Name: "Slack Notifications", Description: "Send notifications to Slack channels",
				Enabled: false, Category: state.SkillCommunication, Icon: "\U0001F4E2", Version: "0.9.0", Author: "Community",
				Requirements: []state.SkillRequirement{
					{Type: "api_key", Name: "SLACK_TOKEN", Installed: false},
				},
			},
		}
	})

	hub.Update(state.EventNodesUpdated, "", func(s *state.AppState) {
		s.Nodes = []state.NodeInfo{
			{ID: "node-gpu-1", Name: "GPU Box Alpha", Status: "online", Paired: &boolTrue, Caps: []string{"gpu", "inference", "training"}},
			{ID: "node-cpu-1", Name: "CPU Worker", Status: "online", Paired: &boolTrue, Caps: []string{"cpu", "batch"}},
			{ID: "node-edge-1", Name: "Edge Node", Status: "degraded", Paired: &boolTrue, Caps: []string{"edge", "inference"}},
		}
	})

	hub.Update(state.EventApprovalsUpdated, "", func(s *state.AppState) {
		s.Approvals = []state.ExecApproval{
			{
				ID: "ap-1", Status: "pending", Source: "event",
				Request:     "Execute: rm -rf /tmp/build-cache && docker system prune -f",
				RequestedAt: now.Add(-3 * time.Minute),
			},
			{
				ID: "ap-2", Status: "pending", Source: "event",
				Request:     "Execute: kubectl rollout restart deployment/api-server",
				RequestedAt: now.Add(-1 * time.Minute),
			},
		}
	})

	hub.Update(state.EventChatUpdated, "agent:agent-alpha:s1", func(s *state.AppState) {
		s.Chat["agent:agent-alpha:s1"] = []state.ChatMessage{
			{ID: "m1", Role: "user", Content: "Deploy v2.4 to production with zero downtime.", Timestamp: now.Add(-40 * time.Minute)},
			{ID: "m2", Role: "assistant", Content: "Starting deployment pipeline. I'll use blue-green deployment to ensure zero downtime.\n\n1. Building v2.4 artifacts...\n2. Running pre-deploy health checks...\n3. Switching traffic to new instances.", Timestamp: now.Add(-39 * time.Minute)},
			{ID: "m3", Role: "assistant", Content: "Build complete. Health checks passed. Initiating traffic switch now.", Timestamp: now.Add(-20 * time.Minute)},
			{ID: "m4", Role: "user", Content: "How's the traffic switch going?", Timestamp: now.Add(-5 * time.Minute)},
			{ID: "m5", Role: "assistant", Content: "Traffic switch is at 75%. Old instances still healthy. ETA to full cutover: ~3 minutes.", Timestamp: now.Add(-4 * time.Minute)},
		}
	})

	hub.Update(state.EventLogsUpdated, "", func(s *state.AppState) {
		s.Logs = []state.LogEntry{
			{Level: "info", Message: "Demo mode — no gateway connection", Timestamp: now.Add(-60 * time.Second), Source: "sentinel"},
			{Level: "info", Message: "Gateway connected (simulated)", Timestamp: now.Add(-59 * time.Second), Source: "client"},
			{Level: "info", Message: "Loaded 5 agents from config", Timestamp: now.Add(-58 * time.Second), Source: "client"},
			{Level: "info", Message: "Agent Alpha started session s1 (cli)", Timestamp: now.Add(-45 * time.Minute), Source: "session"},
			{Level: "info", Message: "Deployment pipeline initiated for v2.4", Timestamp: now.Add(-40 * time.Minute), Source: "agent-alpha"},
			{Level: "warn", Message: "Node edge-1 health check latency: 450ms", Timestamp: now.Add(-15 * time.Minute), Source: "monitor"},
			{Level: "info", Message: "Agent Beta started research task", Timestamp: now.Add(-12 * time.Minute), Source: "session"},
			{Level: "info", Message: "Build artifacts ready: v2.4.0-rc3", Timestamp: now.Add(-10 * time.Minute), Source: "agent-alpha"},
			{Level: "warn", Message: "Approval pending: cleanup build cache", Timestamp: now.Add(-3 * time.Minute), Source: "approvals"},
			{Level: "info", Message: "Traffic switch in progress: 75% on v2.4", Timestamp: now.Add(-2 * time.Minute), Source: "agent-alpha"},
		}
	})

	hub.Update(state.EventSystemUpdated, "", func(s *state.AppState) {
		s.System = state.SystemStatus{
			GatewayConnected: true,
			GatewayURL:       "ws://127.0.0.1:18789 (demo)",
			ActiveAgents:     4,
			TasksInQueue:     1,
			TotalSessions:    5,
			UptimeMs:         3_600_000 * 8, // 8 hours
			LastHealthCheck:  now,
		}
		s.Scopes = []string{"operator.read", "operator.write", "operator.approvals"}
	})
}

// Simulate runs a background loop that periodically pushes fake activity
// into the Hub — log entries, agent status toggles, token increments — so
// the demo feels alive. It blocks until ctx is cancelled.
func Simulate(ctx context.Context, hub *state.Hub) {
	ticker := time.NewTicker(3 * time.Second)
	defer ticker.Stop()

	messages := []string{
		"Health check passed for all nodes",
		"Agent Alpha: file analysis complete",
		"Token usage checkpoint: 2,450 tokens",
		"Agent Beta: found 3 relevant documents",
		"Build cache cleared successfully",
		"Agent Delta: monitoring metrics collected",
		"WebSocket ping: 12ms latency",
		"Session s2 token refresh",
		"Agent Alpha: deployment step 4/6 complete",
		"Node GPU Box: inference queue depth = 2",
		"Agent Beta: summarizing research findings",
		"Heartbeat: all systems nominal",
		"Agent Delta: auth patch analysis in progress",
		"Edge node latency improved to 180ms",
		"Agent Alpha: traffic switch 90% complete",
	}

	levels := []string{"info", "info", "info", "info", "warn"}
	i := 0

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			msg := messages[i%len(messages)]
			lvl := levels[rand.Intn(len(levels))]
			hub.Update(state.EventLogsUpdated, "", func(s *state.AppState) {
				s.Logs = append(s.Logs, state.LogEntry{
					Level:     lvl,
					Message:   msg,
					Timestamp: time.Now(),
					Source:    "demo",
				})
				if len(s.Logs) > 200 {
					s.Logs = s.Logs[len(s.Logs)-200:]
				}
			})

			// Periodically bump token counts
			if i%3 == 0 {
				hub.Update(state.EventSessionsUpdated, "", func(s *state.AppState) {
					for j := range s.Sessions {
						if s.Sessions[j].Status == state.SessionActive {
							s.Sessions[j].TokensUsed += int64(rand.Intn(500) + 100)
							s.Sessions[j].UpdatedAt = time.Now()
						}
					}
				})
			}

			i++
		}
	}
}
