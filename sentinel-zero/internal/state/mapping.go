package state

import (
	"encoding/json"
	"fmt"
	"math/rand"
	"regexp"
	"strings"
	"time"
)

// jsonObj is a convenience alias for untyped JSON objects.
type jsonObj = map[string]interface{}

// MapAgent maps a gateway agent payload to our domain Agent type.
func MapAgent(raw jsonObj, existing *Agent) Agent {
	a := Agent{
		Emoji: "🤖",
		Vibe:  "OpenClaw agent",
		Role:  RoleSpecialist,
	}
	if existing != nil {
		a = *existing
	}

	a.ID = strOr(raw, []string{"id", "agentId", "instanceId"}, a.ID)
	if a.ID == "" {
		a.ID = fmt.Sprintf("agent-%d", rand.Intn(100000))
	}

	identity, _ := raw["identity"].(jsonObj)
	a.Name = strOr(raw, []string{"displayName", "name", "host"}, "")
	if a.Name == "" && identity != nil {
		a.Name = strVal(identity, "name")
	}
	if a.Name == "" {
		a.Name = a.ID
	}

	if v := strVal(raw, "emoji"); v != "" {
		a.Emoji = v
	} else if identity != nil {
		if v := strVal(identity, "emoji"); v != "" {
			a.Emoji = v
		}
	}
	if v := strVal(raw, "vibe"); v != "" {
		a.Vibe = v
	} else if identity != nil {
		if v := strVal(identity, "vibe"); v != "" {
			a.Vibe = v
		}
	}

	if r := strVal(raw, "role"); r != "" {
		a.Role = MapRoleString(r)
	} else if mode := strVal(raw, "mode"); mode == "operator" {
		a.Role = RoleLead
	}

	a.Status = deriveAgentStatus(raw, existing)
	a.Workspace = strOr(raw, []string{"workspace"}, a.Workspace)
	if a.Workspace == "" {
		a.Workspace = "/agents/" + a.ID
	}
	a.ActiveSessions = intOr(raw, "activeSessions", a.ActiveSessions)
	a.TotalTokens = int64Or(raw, "totalTokens", a.TotalTokens)

	if skills, ok := raw["skills"].([]interface{}); ok {
		a.Skills = toStringSlice(skills)
	}

	a.CreatedAt = timeOr(raw, "createdAt", a.CreatedAt)
	a.LastActive = timeOr(raw, "lastActive", a.LastActive)
	if a.LastActive.IsZero() {
		a.LastActive = timeOr(raw, "updatedAt", time.Now())
	}
	if a.CreatedAt.IsZero() {
		a.CreatedAt = time.Now()
	}

	return a
}

// MapAgentFromConfig maps an agent config entry (from agents.list).
func MapAgentFromConfig(row jsonObj, existing *Agent) Agent {
	a := Agent{
		Emoji:  "🤖",
		Vibe:   "OpenClaw agent",
		Role:   RoleSpecialist,
		Status: StatusIdle,
	}
	if existing != nil {
		a = *existing
	}

	a.ID = strVal(row, "id")
	identity, _ := row["identity"].(jsonObj)

	if identity != nil {
		if v := strVal(identity, "name"); v != "" {
			a.Name = v
		}
		if v := strVal(identity, "emoji"); v != "" {
			a.Emoji = v
		}
		if v := strVal(identity, "theme"); v != "" {
			a.Vibe = v
		}
	}
	if a.Name == "" {
		a.Name = strOr(row, []string{"name"}, a.ID)
	}
	if r := strVal(row, "role"); r != "" {
		a.Role = MapRoleString(r)
	}
	if a.Workspace == "" {
		a.Workspace = "/agents/" + a.ID
	}
	if a.CreatedAt.IsZero() {
		a.CreatedAt = time.Now()
	}
	if a.LastActive.IsZero() {
		a.LastActive = time.Now()
	}
	return a
}

// MapRoleString converts a role string to AgentRole.
func MapRoleString(role string) AgentRole {
	switch strings.ToLower(role) {
	case "lead", "leader", "coordinator":
		return RoleLead
	case "specialist", "spc":
		return RoleSpecialist
	case "integrator", "int":
		return RoleIntegrator
	case "ops", "operations", "operator":
		return RoleOps
	case "cmd", "commander":
		return RoleCommander
	case "rsc", "researcher", "research":
		return RoleResearcher
	default:
		return RoleSpecialist
	}
}

func deriveAgentStatus(raw jsonObj, existing *Agent) AgentStatus {
	if s := strVal(raw, "status"); s != "" {
		switch AgentStatus(s) {
		case StatusWorking, StatusIdle, StatusOffline:
			return AgentStatus(s)
		}
	}

	reason := strings.ToLower(strVal(raw, "reason"))
	if strings.Contains(reason, "shutdown") || strings.Contains(reason, "timeout") {
		return StatusOffline
	}

	lastInput := floatOr(raw, []string{"lastInputSeconds", "lastInputSec", "lastInput"}, -1)
	if lastInput >= 0 {
		if lastInput <= 30 {
			return StatusWorking
		}
		if lastInput <= 300 {
			return StatusIdle
		}
		return StatusOffline
	}

	if existing != nil {
		return existing.Status
	}
	return StatusIdle
}

var agentKeyRegex = regexp.MustCompile(`^agent:([^:]+):`)

// ExtractAgentIDFromKey extracts agent ID from a session key like "agent:<id>:...".
func ExtractAgentIDFromKey(key string) string {
	m := agentKeyRegex.FindStringSubmatch(key)
	if len(m) > 1 {
		return m[1]
	}
	return ""
}

// MapSession maps a gateway session payload to our Session type.
func MapSession(raw jsonObj, existing *Session) Session {
	s := Session{
		Status: SessionIdle,
	}
	if existing != nil {
		s = *existing
	}

	s.ID = strOr(raw, []string{"id", "sessionId"}, s.ID)
	if s.ID == "" {
		s.ID = fmt.Sprintf("session-%d", rand.Intn(100000))
	}

	s.SessionKey = strOr(raw, []string{"sessionKey", "key"}, s.SessionKey)
	if s.SessionKey == "" {
		s.SessionKey = s.ID
	}

	s.AgentID = strOr(raw, []string{"agentId", "agent"}, "")
	if s.AgentID == "" {
		keyStr := strVal(raw, "key")
		s.AgentID = ExtractAgentIDFromKey(keyStr)
	}
	if s.AgentID == "" && existing != nil {
		s.AgentID = existing.AgentID
	}
	if s.AgentID == "" {
		s.AgentID = "agent-unknown"
	}

	if v := strVal(raw, "origin"); v != "" {
		switch v {
		case "cli", "api", "web", "mcp":
			s.Origin = v
		}
	}
	if v := strVal(raw, "status"); v != "" {
		switch SessionStatus(v) {
		case SessionActive, SessionIdle, SessionClosed:
			s.Status = SessionStatus(v)
		}
	}

	s.TokensUsed = int64Or(raw, "tokensUsed", int64Or(raw, "totalTokens", s.TokensUsed))
	s.CreatedAt = timeOr(raw, "createdAt", s.CreatedAt)
	s.UpdatedAt = timeOr(raw, "updatedAt", s.UpdatedAt)
	if s.UpdatedAt.IsZero() {
		s.UpdatedAt = timeOr(raw, "lastActive", time.Now())
	}
	if s.CreatedAt.IsZero() {
		s.CreatedAt = time.Now()
	}
	return s
}

// MapSkill maps a gateway skill payload to our Skill type.
func MapSkill(raw jsonObj, existing *Skill) Skill {
	sk := Skill{
		Category: SkillUtility,
		Icon:     "✨",
		Version:  "0.0.0",
		Author:   "OpenClaw",
	}
	if existing != nil {
		sk = *existing
	}

	sk.ID = strOr(raw, []string{"skillKey", "id"}, sk.ID)
	if sk.ID == "" {
		sk.ID = strOr(raw, []string{"name"}, fmt.Sprintf("skill-%d", rand.Intn(100000)))
	}
	sk.SkillKey = strOr(raw, []string{"skillKey"}, sk.SkillKey)
	sk.Name = strOr(raw, []string{"name", "skillKey"}, sk.Name)
	if sk.Name == "" {
		sk.Name = "Unknown Skill"
	}
	sk.Description = strOr(raw, []string{"description"}, sk.Description)
	sk.Source = strOr(raw, []string{"source"}, sk.Source)

	// Enabled/disabled logic
	if disabled, ok := raw["disabled"]; ok {
		d := toBool(disabled)
		sk.Disabled = &d
		sk.Enabled = !d
	} else if enabled, ok := raw["enabled"]; ok {
		e := toBool(enabled)
		sk.Enabled = e
		d := !e
		sk.Disabled = &d
	}

	if eligible, ok := raw["eligible"]; ok {
		e := toBool(eligible)
		sk.Eligible = &e
	}

	if cat := strVal(raw, "category"); cat != "" {
		switch SkillCategory(cat) {
		case SkillLLM, SkillSearch, SkillCode, SkillBrowser, SkillCommunication, SkillStorage, SkillUtility:
			sk.Category = SkillCategory(cat)
		}
	}

	sk.Requirements = mapSkillRequirements(raw["requirements"], raw["missing"], sk.Requirements)

	if v := strOr(raw, []string{"icon", "emoji"}, ""); v != "" {
		sk.Icon = v
	}
	sk.Version = strOr(raw, []string{"version"}, sk.Version)
	sk.Author = strOr(raw, []string{"author"}, sk.Author)

	return sk
}

func mapSkillRequirements(reqRaw, missingRaw interface{}, fallback []SkillRequirement) []SkillRequirement {
	if arr, ok := reqRaw.([]interface{}); ok {
		var reqs []SkillRequirement
		for _, item := range arr {
			if m, ok := item.(jsonObj); ok {
				reqs = append(reqs, SkillRequirement{
					Type:      strVal(m, "type"),
					Name:      strVal(m, "name"),
					Installed: toBool(m["installed"]),
				})
			}
		}
		if len(reqs) > 0 {
			return reqs
		}
	}

	reqObj, ok := reqRaw.(jsonObj)
	if !ok {
		return fallback
	}

	missingObj, _ := missingRaw.(jsonObj)
	if missingObj == nil {
		missingObj = jsonObj{}
	}

	var reqs []SkillRequirement
	pushEntries := func(key, typ string) {
		values := toStringSlice(toSlice(reqObj[key]))
		missingValues := toStringSet(toSlice(missingObj[key]))
		for _, v := range values {
			reqs = append(reqs, SkillRequirement{
				Type:      typ,
				Name:      v,
				Installed: !missingValues[v],
			})
		}
	}
	pushEntries("bins", "binary")
	pushEntries("anyBins", "binary")
	pushEntries("env", "api_key")
	pushEntries("config", "config")
	pushEntries("os", "config")

	if len(reqs) > 0 {
		return reqs
	}
	return fallback
}

// MapMission maps a gateway run/mission payload to our Task type.
func MapMission(raw jsonObj, existing *Task) Task {
	t := Task{
		Priority: PriorityMedium,
		Status:   TaskInbox,
	}
	if existing != nil {
		t = *existing
	}

	t.ID = strOr(raw, []string{"runId", "id", "sessionKey"}, t.ID)
	if t.ID == "" {
		t.ID = fmt.Sprintf("mission-%d", rand.Intn(100000))
	}
	t.Title = strOr(raw, []string{"title", "name", "input", "prompt"}, t.Title)
	if t.Title == "" {
		t.Title = "New Mission"
	}
	t.Description = strOr(raw, []string{"description", "summary"}, t.Description)

	if s := strVal(raw, "status"); s != "" {
		t.Status = MapRunStatus(s)
	}
	if p := strVal(raw, "priority"); p != "" {
		switch TaskPriority(p) {
		case PriorityLow, PriorityMedium, PriorityHigh, PriorityUrgent:
			t.Priority = TaskPriority(p)
		}
	}

	t.AssignedAgentID = strOr(raw, []string{"agentId", "agent"}, t.AssignedAgentID)
	t.SessionID = strOr(raw, []string{"sessionId"}, t.SessionID)

	if tags, ok := raw["tags"].([]interface{}); ok {
		t.Tags = toStringSlice(tags)
	}

	t.CreatedAt = timeOr(raw, "createdAt", t.CreatedAt)
	if t.CreatedAt.IsZero() {
		t.CreatedAt = timeOr(raw, "startedAt", time.Now())
	}
	t.UpdatedAt = timeOr(raw, "updatedAt", t.UpdatedAt)
	if t.UpdatedAt.IsZero() {
		t.UpdatedAt = timeOr(raw, "finishedAt", time.Now())
	}
	return t
}

// MapRunStatus converts a gateway run status string to TaskStatus.
func MapRunStatus(status string) TaskStatus {
	switch strings.ToLower(status) {
	case "queued", "pending":
		return TaskInbox
	case "assigned", "idle":
		return TaskAssigned
	case "running", "working", "active":
		return TaskInProgress
	case "review":
		return TaskReview
	case "closed", "completed", "done", "success":
		return TaskDone
	default:
		return TaskInbox
	}
}

// MapNode maps a gateway node payload to our NodeInfo type.
func MapNode(raw jsonObj) NodeInfo {
	n := NodeInfo{
		ID: strOr(raw, []string{"id", "nodeId"}, fmt.Sprintf("node-%d", rand.Intn(100000))),
	}
	n.Name = strOr(raw, []string{"name", "displayName"}, "")
	n.Status = strOr(raw, []string{"status", "state"}, "")

	if paired, ok := raw["paired"]; ok {
		b := toBool(paired)
		n.Paired = &b
	} else if paired, ok := raw["isPaired"]; ok {
		b := toBool(paired)
		n.Paired = &b
	}

	if caps, ok := raw["caps"].([]interface{}); ok {
		n.Caps = toStringSlice(caps)
	} else if caps, ok := raw["capabilities"].([]interface{}); ok {
		n.Caps = toStringSlice(caps)
	}

	if ls := raw["lastSeen"]; ls != nil {
		n.LastSeen = parseTime(ls)
	}
	return n
}

// MapApproval maps a gateway approval payload to our ExecApproval type.
func MapApproval(raw jsonObj) ExecApproval {
	a := ExecApproval{
		ID:      strOr(raw, []string{"id", "approvalId"}, fmt.Sprintf("approval-%d", rand.Intn(100000))),
		Status:  strOr(raw, []string{"status", "state"}, ""),
		Request: strOr(raw, []string{"request", "summary"}, ""),
		Details: raw,
	}

	if v := strVal(raw, "source"); v == "list" || v == "event" || v == "unsupported" {
		a.Source = v
	}
	if rt := raw["requestedAt"]; rt != nil {
		a.RequestedAt = parseTime(rt)
	}
	return a
}

// MapChatMessage maps a gateway chat payload to our ChatMessage type.
func MapChatMessage(raw jsonObj) ChatMessage {
	role := strOr(raw, []string{"role", "author"}, "assistant")
	switch role {
	case "user", "assistant", "system", "tool":
		// valid
	default:
		role = "assistant"
	}

	content := NormalizeContent(raw["content"])
	if content == "" {
		content = NormalizeContent(raw["text"])
	}

	return ChatMessage{
		ID:        strOr(raw, []string{"id"}, fmt.Sprintf("msg-%d", time.Now().UnixMilli())),
		Role:      role,
		Content:   content,
		Timestamp: timeOr(raw, "timestamp", timeOr(raw, "createdAt", time.Now())),
		Tokens:    intOr(raw, "tokens", 0),
	}
}

// MapSystemStatus maps a gateway status/health payload to SystemStatus.
func MapSystemStatus(raw jsonObj, fallback *SystemStatus) SystemStatus {
	ss := SystemStatus{}
	if fallback != nil {
		ss = *fallback
	}

	if v, ok := raw["uptimeMs"]; ok {
		ss.UptimeMs = int64Val(v)
	} else if v, ok := raw["uptimeSeconds"]; ok {
		ss.UptimeMs = int64Val(v) * 1000
	} else if v, ok := raw["uptime"]; ok {
		ss.UptimeMs = int64Val(v)
	}

	ss.GatewayConnected = boolOr(raw, "gatewayConnected", ss.GatewayConnected)
	ss.GatewayURL = strOr(raw, []string{"gatewayUrl"}, ss.GatewayURL)
	ss.ActiveAgents = intOr(raw, "activeAgents", ss.ActiveAgents)
	ss.TasksInQueue = intOr(raw, "tasksInQueue", ss.TasksInQueue)
	ss.TotalSessions = intOr(raw, "totalSessions", ss.TotalSessions)
	ss.LastHealthCheck = timeOr(raw, "lastHealthCheck", timeOr(raw, "timestamp", ss.LastHealthCheck))

	return ss
}

// NormalizeContent converts Anthropic content (string or content-block array) to plain text.
func NormalizeContent(v interface{}) string {
	if s, ok := v.(string); ok {
		return s
	}
	if arr, ok := v.([]interface{}); ok {
		var parts []string
		for _, block := range arr {
			if m, ok := block.(jsonObj); ok {
				if strVal(m, "type") == "text" {
					if t := strVal(m, "text"); t != "" {
						parts = append(parts, t)
					}
				}
			}
		}
		return strings.Join(parts, "\n")
	}
	return ""
}

// ParsePayload unmarshals a json.RawMessage into a map.
func ParsePayload(raw json.RawMessage) jsonObj {
	if len(raw) == 0 {
		return nil
	}
	var m jsonObj
	if err := json.Unmarshal(raw, &m); err != nil {
		return nil
	}
	return m
}

// --- helpers ---

func strVal(m jsonObj, key string) string {
	if v, ok := m[key]; ok {
		if s, ok := v.(string); ok {
			return s
		}
	}
	return ""
}

func strOr(m jsonObj, keys []string, fallback string) string {
	for _, k := range keys {
		if v := strVal(m, k); v != "" {
			return v
		}
	}
	return fallback
}

func intOr(m jsonObj, key string, fallback int) int {
	if v, ok := m[key]; ok {
		return intFromVal(v, fallback)
	}
	return fallback
}

func int64Or(m jsonObj, key string, fallback int64) int64 {
	if v, ok := m[key]; ok {
		return int64Val(v)
	}
	return fallback
}

func int64Val(v interface{}) int64 {
	switch n := v.(type) {
	case float64:
		return int64(n)
	case json.Number:
		i, _ := n.Int64()
		return i
	}
	return 0
}

func intFromVal(v interface{}, fallback int) int {
	switch n := v.(type) {
	case float64:
		return int(n)
	case json.Number:
		i, _ := n.Int64()
		return int(i)
	}
	return fallback
}

func floatOr(m jsonObj, keys []string, fallback float64) float64 {
	for _, k := range keys {
		if v, ok := m[k]; ok {
			if f, ok := v.(float64); ok {
				return f
			}
		}
	}
	return fallback
}

func boolOr(m jsonObj, key string, fallback bool) bool {
	if v, ok := m[key]; ok {
		return toBool(v)
	}
	return fallback
}

func toBool(v interface{}) bool {
	if b, ok := v.(bool); ok {
		return b
	}
	return false
}

func timeOr(m jsonObj, key string, fallback time.Time) time.Time {
	if v, ok := m[key]; ok {
		t := parseTime(v)
		if !t.IsZero() {
			return t
		}
	}
	return fallback
}

func parseTime(v interface{}) time.Time {
	switch t := v.(type) {
	case string:
		if p, err := time.Parse(time.RFC3339, t); err == nil {
			return p
		}
		if p, err := time.Parse(time.RFC3339Nano, t); err == nil {
			return p
		}
	case float64:
		if t > 1e12 {
			return time.UnixMilli(int64(t))
		}
		return time.Unix(int64(t), 0)
	}
	return time.Time{}
}

func toSlice(v interface{}) []interface{} {
	if arr, ok := v.([]interface{}); ok {
		return arr
	}
	return nil
}

func toStringSlice(arr []interface{}) []string {
	var out []string
	for _, v := range arr {
		if s, ok := v.(string); ok {
			out = append(out, s)
		}
	}
	return out
}

func toStringSet(arr []interface{}) map[string]bool {
	m := make(map[string]bool)
	for _, v := range arr {
		if s, ok := v.(string); ok {
			m[s] = true
		}
	}
	return m
}
