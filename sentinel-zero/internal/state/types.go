// Package state defines domain types and the Hub (fan-out state broker).
package state

import "time"

// AgentRole categorizes an agent's function.
type AgentRole string

const (
	RoleLead       AgentRole = "LEAD"
	RoleSpecialist AgentRole = "SPC"
	RoleIntegrator AgentRole = "INT"
	RoleOps        AgentRole = "OPS"
	RoleCommander  AgentRole = "CMD"
	RoleResearcher AgentRole = "RSC"
)

// AgentStatus represents an agent's current operational state.
type AgentStatus string

const (
	StatusWorking AgentStatus = "WORKING"
	StatusIdle    AgentStatus = "IDLE"
	StatusOffline AgentStatus = "OFFLINE"
)

// Agent represents a configured AI agent from the gateway.
type Agent struct {
	ID             string      `json:"id"`
	Name           string      `json:"name"`
	Emoji          string      `json:"emoji"`
	Vibe           string      `json:"vibe"`
	Role           AgentRole   `json:"role"`
	Status         AgentStatus `json:"status"`
	Workspace      string      `json:"workspace"`
	ActiveSessions int         `json:"activeSessions"`
	TotalTokens    int64       `json:"totalTokens"`
	Skills         []string    `json:"skills"`
	CreatedAt      time.Time   `json:"createdAt"`
	LastActive     time.Time   `json:"lastActive"`
}

// TaskStatus represents mission/task progress.
type TaskStatus string

const (
	TaskInbox      TaskStatus = "INBOX"
	TaskAssigned   TaskStatus = "ASSIGNED"
	TaskInProgress TaskStatus = "IN_PROGRESS"
	TaskReview     TaskStatus = "REVIEW"
	TaskDone       TaskStatus = "DONE"
)

// TaskPriority levels.
type TaskPriority string

const (
	PriorityLow    TaskPriority = "low"
	PriorityMedium TaskPriority = "medium"
	PriorityHigh   TaskPriority = "high"
	PriorityUrgent TaskPriority = "urgent"
)

// Task represents a mission/run from the gateway.
type Task struct {
	ID              string       `json:"id"`
	Title           string       `json:"title"`
	Description     string       `json:"description"`
	Status          TaskStatus   `json:"status"`
	Priority        TaskPriority `json:"priority"`
	AssignedAgentID string       `json:"assignedAgentId,omitempty"`
	Tags            []string     `json:"tags"`
	CreatedAt       time.Time    `json:"createdAt"`
	UpdatedAt       time.Time    `json:"updatedAt"`
	SessionID       string       `json:"sessionId,omitempty"`
}

// SessionStatus represents session lifecycle state.
type SessionStatus string

const (
	SessionActive SessionStatus = "active"
	SessionIdle   SessionStatus = "idle"
	SessionClosed SessionStatus = "closed"
)

// Session represents an agent session.
type Session struct {
	ID         string        `json:"id"`
	SessionKey string        `json:"sessionKey"`
	AgentID    string        `json:"agentId"`
	Origin     string        `json:"origin,omitempty"`
	Status     SessionStatus `json:"status"`
	TokensUsed int64         `json:"tokensUsed"`
	CreatedAt  time.Time     `json:"createdAt"`
	UpdatedAt  time.Time     `json:"updatedAt"`
}

// SkillCategory groups skills by function.
type SkillCategory string

const (
	SkillLLM           SkillCategory = "llm"
	SkillSearch        SkillCategory = "search"
	SkillCode          SkillCategory = "code"
	SkillBrowser       SkillCategory = "browser"
	SkillCommunication SkillCategory = "communication"
	SkillStorage       SkillCategory = "storage"
	SkillUtility       SkillCategory = "utility"
)

// SkillRequirement describes a dependency.
type SkillRequirement struct {
	Type      string `json:"type"` // "binary", "api_key", "config"
	Name      string `json:"name"`
	Installed bool   `json:"installed"`
}

// Skill represents a gateway skill/tool.
type Skill struct {
	ID           string             `json:"id"`
	SkillKey     string             `json:"skillKey,omitempty"`
	Name         string             `json:"name"`
	Description  string             `json:"description"`
	Enabled      bool               `json:"enabled"`
	Disabled     *bool              `json:"disabled,omitempty"`
	Eligible     *bool              `json:"eligible,omitempty"`
	Source       string             `json:"source,omitempty"`
	Category     SkillCategory      `json:"category"`
	Requirements []SkillRequirement `json:"requirements"`
	Icon         string             `json:"icon"`
	Version      string             `json:"version"`
	Author       string             `json:"author"`
}

// NodeInfo represents a connected compute node.
type NodeInfo struct {
	ID       string    `json:"id"`
	Name     string    `json:"name,omitempty"`
	Status   string    `json:"status,omitempty"`
	Paired   *bool     `json:"paired,omitempty"`
	Caps     []string  `json:"caps,omitempty"`
	LastSeen time.Time `json:"lastSeen,omitempty"`
}

// ExecApproval represents a pending execution approval.
type ExecApproval struct {
	ID          string                 `json:"id"`
	Status      string                 `json:"status,omitempty"`
	RequestedAt time.Time              `json:"requestedAt,omitempty"`
	Request     string                 `json:"request,omitempty"`
	Details     map[string]interface{} `json:"details,omitempty"`
	Source      string                 `json:"source,omitempty"`
}

// ChatMessage represents a chat/transcript message.
type ChatMessage struct {
	ID        string    `json:"id"`
	Role      string    `json:"role"` // "user", "assistant", "system", "tool"
	Content   string    `json:"content"`
	Timestamp time.Time `json:"timestamp"`
	Tokens    int       `json:"tokens,omitempty"`
}

// SystemStatus holds gateway-level status info.
type SystemStatus struct {
	GatewayConnected bool      `json:"gatewayConnected"`
	GatewayURL       string    `json:"gatewayUrl"`
	ActiveAgents     int       `json:"activeAgents"`
	TasksInQueue     int       `json:"tasksInQueue"`
	TotalSessions    int       `json:"totalSessions"`
	UptimeMs         int64     `json:"uptime"`
	LastHealthCheck  time.Time `json:"lastHealthCheck"`
}

// LogEntry is a single log line from the gateway.
type LogEntry struct {
	Level     string    `json:"level"`
	Message   string    `json:"message"`
	Timestamp time.Time `json:"timestamp"`
	Source    string    `json:"source,omitempty"`
}

// ConnectionStatus tracks the gateway connection state.
type ConnectionStatus string

const (
	StatusDisconnected ConnectionStatus = "disconnected"
	StatusConnecting   ConnectionStatus = "connecting"
	StatusConnected    ConnectionStatus = "connected"
)

// AppState is the full application state snapshot.
type AppState struct {
	Agents     []Agent        `json:"agents"`
	Missions   []Task         `json:"missions"`
	Skills     []Skill        `json:"skills"`
	Sessions   []Session      `json:"sessions"`
	Nodes      []NodeInfo     `json:"nodes"`
	Approvals  []ExecApproval `json:"approvals"`
	Logs       []LogEntry     `json:"logs"`
	System     SystemStatus   `json:"system"`
	Connection ConnectionStatus `json:"connection"`
	LastError  string         `json:"lastError,omitempty"`

	// Chat messages keyed by session key
	Chat map[string][]ChatMessage `json:"chat"`

	// Active scopes from the gateway
	Scopes []string `json:"scopes"`
}

// NewAppState returns a zero-value AppState with initialized maps/slices.
func NewAppState() *AppState {
	return &AppState{
		Agents:     []Agent{},
		Missions:   []Task{},
		Skills:     []Skill{},
		Sessions:   []Session{},
		Nodes:      []NodeInfo{},
		Approvals:  []ExecApproval{},
		Logs:       []LogEntry{},
		Chat:       make(map[string][]ChatMessage),
		Connection: StatusDisconnected,
		Scopes:     []string{},
	}
}
