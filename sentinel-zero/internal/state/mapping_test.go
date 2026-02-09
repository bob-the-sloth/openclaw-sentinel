package state

import (
	"encoding/json"
	"testing"
)

func TestMapAgent_BasicFields(t *testing.T) {
	raw := jsonObj{
		"id":          "agent-007",
		"displayName": "Bond",
		"emoji":       "🕵️",
		"vibe":        "License to kill",
		"role":        "lead",
	}
	a := MapAgent(raw, nil)
	if a.ID != "agent-007" {
		t.Errorf("ID = %q, want %q", a.ID, "agent-007")
	}
	if a.Name != "Bond" {
		t.Errorf("Name = %q, want %q", a.Name, "Bond")
	}
	if a.Emoji != "🕵️" {
		t.Errorf("Emoji = %q, want %q", a.Emoji, "🕵️")
	}
	if a.Role != RoleLead {
		t.Errorf("Role = %q, want %q", a.Role, RoleLead)
	}
}

func TestMapAgent_FallbackName(t *testing.T) {
	raw := jsonObj{"id": "x123"}
	a := MapAgent(raw, nil)
	if a.Name != "x123" {
		t.Errorf("Name should fall back to ID: got %q", a.Name)
	}
}

func TestMapAgent_IdentityNested(t *testing.T) {
	raw := jsonObj{
		"id": "a1",
		"identity": jsonObj{
			"name":  "Nested Name",
			"emoji": "🦊",
			"vibe":  "Foxy",
		},
	}
	a := MapAgent(raw, nil)
	if a.Name != "Nested Name" {
		t.Errorf("Name = %q, want %q", a.Name, "Nested Name")
	}
	if a.Emoji != "🦊" {
		t.Errorf("Emoji = %q, want %q", a.Emoji, "🦊")
	}
}

func TestMapAgent_StatusDerived_Working(t *testing.T) {
	raw := jsonObj{"id": "a1", "lastInputSeconds": float64(10)}
	a := MapAgent(raw, nil)
	if a.Status != StatusWorking {
		t.Errorf("Status = %q, want WORKING for lastInput=10", a.Status)
	}
}

func TestMapAgent_StatusDerived_Idle(t *testing.T) {
	raw := jsonObj{"id": "a1", "lastInputSeconds": float64(120)}
	a := MapAgent(raw, nil)
	if a.Status != StatusIdle {
		t.Errorf("Status = %q, want IDLE for lastInput=120", a.Status)
	}
}

func TestMapAgent_StatusDerived_Offline(t *testing.T) {
	raw := jsonObj{"id": "a1", "lastInputSeconds": float64(600)}
	a := MapAgent(raw, nil)
	if a.Status != StatusOffline {
		t.Errorf("Status = %q, want OFFLINE for lastInput=600", a.Status)
	}
}

func TestMapAgent_StatusDerived_Shutdown(t *testing.T) {
	raw := jsonObj{"id": "a1", "reason": "shutdown completed"}
	a := MapAgent(raw, nil)
	if a.Status != StatusOffline {
		t.Errorf("Status = %q, want OFFLINE for reason=shutdown", a.Status)
	}
}

func TestMapAgent_OperatorMode(t *testing.T) {
	raw := jsonObj{"id": "op1", "mode": "operator"}
	a := MapAgent(raw, nil)
	if a.Role != RoleLead {
		t.Errorf("Role = %q, want LEAD for mode=operator", a.Role)
	}
}

func TestMapRoleString(t *testing.T) {
	tests := []struct {
		input string
		want  AgentRole
	}{
		{"lead", RoleLead},
		{"Leader", RoleLead},
		{"specialist", RoleSpecialist},
		{"SPC", RoleSpecialist},
		{"integrator", RoleIntegrator},
		{"ops", RoleOps},
		{"commander", RoleCommander},
		{"researcher", RoleResearcher},
		{"unknown", RoleSpecialist},
	}
	for _, tt := range tests {
		got := MapRoleString(tt.input)
		if got != tt.want {
			t.Errorf("MapRoleString(%q) = %q, want %q", tt.input, got, tt.want)
		}
	}
}

func TestMapRunStatus(t *testing.T) {
	tests := []struct {
		input string
		want  TaskStatus
	}{
		{"queued", TaskInbox},
		{"pending", TaskInbox},
		{"assigned", TaskAssigned},
		{"running", TaskInProgress},
		{"working", TaskInProgress},
		{"review", TaskReview},
		{"completed", TaskDone},
		{"done", TaskDone},
		{"closed", TaskDone},
		{"garbage", TaskInbox},
	}
	for _, tt := range tests {
		got := MapRunStatus(tt.input)
		if got != tt.want {
			t.Errorf("MapRunStatus(%q) = %q, want %q", tt.input, got, tt.want)
		}
	}
}

func TestExtractAgentIDFromKey(t *testing.T) {
	tests := []struct {
		key  string
		want string
	}{
		{"agent:abc123:session-1", "abc123"},
		{"agent:my-agent:run:5", "my-agent"},
		{"something:else", ""},
		{"", ""},
	}
	for _, tt := range tests {
		got := ExtractAgentIDFromKey(tt.key)
		if got != tt.want {
			t.Errorf("ExtractAgentIDFromKey(%q) = %q, want %q", tt.key, got, tt.want)
		}
	}
}

func TestMapSession_BasicFields(t *testing.T) {
	raw := jsonObj{
		"id":        "s1",
		"sessionKey": "agent:a1:session-1",
		"agentId":   "a1",
		"status":    "active",
		"origin":    "cli",
	}
	s := MapSession(raw, nil)
	if s.ID != "s1" {
		t.Errorf("ID = %q", s.ID)
	}
	if s.AgentID != "a1" {
		t.Errorf("AgentID = %q", s.AgentID)
	}
	if s.Status != SessionActive {
		t.Errorf("Status = %q", s.Status)
	}
	if s.Origin != "cli" {
		t.Errorf("Origin = %q", s.Origin)
	}
}

func TestMapSession_ExtractsAgentFromKey(t *testing.T) {
	raw := jsonObj{
		"id":  "s2",
		"key": "agent:mybot:run-1",
	}
	s := MapSession(raw, nil)
	if s.AgentID != "mybot" {
		t.Errorf("AgentID = %q, want %q (extracted from key)", s.AgentID, "mybot")
	}
}

func TestMapSkill_BasicFields(t *testing.T) {
	raw := jsonObj{
		"skillKey":    "web-search",
		"name":        "Web Search",
		"description": "Searches the web",
		"disabled":    false,
		"category":    "search",
	}
	sk := MapSkill(raw, nil)
	if sk.ID != "web-search" {
		t.Errorf("ID = %q", sk.ID)
	}
	if sk.Name != "Web Search" {
		t.Errorf("Name = %q", sk.Name)
	}
	if !sk.Enabled {
		t.Error("Enabled should be true when disabled=false")
	}
	if sk.Category != SkillSearch {
		t.Errorf("Category = %q", sk.Category)
	}
}

func TestMapSkill_DisabledTrue(t *testing.T) {
	raw := jsonObj{
		"id":       "sk1",
		"name":     "Disabled Skill",
		"disabled": true,
	}
	sk := MapSkill(raw, nil)
	if sk.Enabled {
		t.Error("Enabled should be false when disabled=true")
	}
	if sk.Disabled == nil || !*sk.Disabled {
		t.Error("Disabled pointer should be true")
	}
}

func TestMapSkill_Requirements_Array(t *testing.T) {
	raw := jsonObj{
		"id":   "sk1",
		"name": "Tool",
		"requirements": []interface{}{
			jsonObj{"type": "binary", "name": "ffmpeg", "installed": true},
			jsonObj{"type": "api_key", "name": "OPENAI_KEY", "installed": false},
		},
	}
	sk := MapSkill(raw, nil)
	if len(sk.Requirements) != 2 {
		t.Fatalf("Requirements = %d, want 2", len(sk.Requirements))
	}
	if sk.Requirements[0].Type != "binary" || sk.Requirements[0].Name != "ffmpeg" {
		t.Errorf("req[0] = %+v", sk.Requirements[0])
	}
	if sk.Requirements[1].Installed {
		t.Error("OPENAI_KEY should not be installed")
	}
}

func TestMapSkill_Requirements_Object(t *testing.T) {
	raw := jsonObj{
		"id":   "sk1",
		"name": "Tool",
		"requirements": jsonObj{
			"bins": []interface{}{"git", "node"},
			"env":  []interface{}{"API_KEY"},
		},
		"missing": jsonObj{
			"bins": []interface{}{"node"},
		},
	}
	sk := MapSkill(raw, nil)
	if len(sk.Requirements) != 3 {
		t.Fatalf("Requirements = %d, want 3", len(sk.Requirements))
	}
	// git should be installed (not in missing)
	found := false
	for _, r := range sk.Requirements {
		if r.Name == "git" && r.Installed {
			found = true
		}
	}
	if !found {
		t.Error("git should be installed")
	}
	// node should NOT be installed (in missing.bins)
	for _, r := range sk.Requirements {
		if r.Name == "node" && r.Installed {
			t.Error("node should not be installed (it's in missing)")
		}
	}
}

func TestMapNode(t *testing.T) {
	paired := true
	_ = paired
	raw := jsonObj{
		"id":     "node-1",
		"name":   "GPU Box",
		"status": "online",
		"paired": true,
		"caps":   []interface{}{"gpu", "inference"},
	}
	n := MapNode(raw)
	if n.ID != "node-1" {
		t.Errorf("ID = %q", n.ID)
	}
	if n.Paired == nil || !*n.Paired {
		t.Error("Paired should be true")
	}
	if len(n.Caps) != 2 {
		t.Errorf("Caps = %d, want 2", len(n.Caps))
	}
}

func TestMapNode_IsPairedAlias(t *testing.T) {
	raw := jsonObj{
		"id":       "n2",
		"isPaired": false,
	}
	n := MapNode(raw)
	if n.Paired == nil || *n.Paired {
		t.Error("isPaired=false should set Paired to false")
	}
}

func TestMapApproval(t *testing.T) {
	raw := jsonObj{
		"id":      "ap-1",
		"status":  "pending",
		"request": "Run rm -rf /tmp/data",
		"source":  "event",
	}
	a := MapApproval(raw)
	if a.ID != "ap-1" {
		t.Errorf("ID = %q", a.ID)
	}
	if a.Source != "event" {
		t.Errorf("Source = %q", a.Source)
	}
}

func TestNormalizeContent_String(t *testing.T) {
	got := NormalizeContent("hello world")
	if got != "hello world" {
		t.Errorf("got %q", got)
	}
}

func TestNormalizeContent_ContentBlockArray(t *testing.T) {
	blocks := []interface{}{
		jsonObj{"type": "text", "text": "Hello"},
		jsonObj{"type": "image", "data": "..."},
		jsonObj{"type": "text", "text": "World"},
	}
	got := NormalizeContent(blocks)
	if got != "Hello\nWorld" {
		t.Errorf("got %q, want %q", got, "Hello\nWorld")
	}
}

func TestNormalizeContent_Nil(t *testing.T) {
	if got := NormalizeContent(nil); got != "" {
		t.Errorf("nil should return empty, got %q", got)
	}
}

func TestMapChatMessage_ValidRoles(t *testing.T) {
	for _, role := range []string{"user", "assistant", "system", "tool"} {
		raw := jsonObj{"role": role, "content": "test"}
		msg := MapChatMessage(raw)
		if msg.Role != role {
			t.Errorf("Role = %q, want %q", msg.Role, role)
		}
	}
}

func TestMapChatMessage_InvalidRole(t *testing.T) {
	raw := jsonObj{"role": "badguy", "content": "test"}
	msg := MapChatMessage(raw)
	if msg.Role != "assistant" {
		t.Errorf("invalid role should default to assistant, got %q", msg.Role)
	}
}

func TestMapSystemStatus(t *testing.T) {
	raw := jsonObj{
		"uptimeMs":     float64(3600000),
		"activeAgents": float64(5),
		"tasksInQueue": float64(3),
	}
	ss := MapSystemStatus(raw, nil)
	if ss.UptimeMs != 3600000 {
		t.Errorf("UptimeMs = %d, want 3600000", ss.UptimeMs)
	}
	if ss.ActiveAgents != 5 {
		t.Errorf("ActiveAgents = %d", ss.ActiveAgents)
	}
}

func TestMapSystemStatus_UptimeSeconds(t *testing.T) {
	raw := jsonObj{"uptimeSeconds": float64(60)}
	ss := MapSystemStatus(raw, nil)
	if ss.UptimeMs != 60000 {
		t.Errorf("UptimeMs = %d, want 60000 (60s * 1000)", ss.UptimeMs)
	}
}

func TestParsePayload(t *testing.T) {
	raw := json.RawMessage(`{"foo":"bar","num":42}`)
	m := ParsePayload(raw)
	if m == nil {
		t.Fatal("expected non-nil map")
	}
	if m["foo"] != "bar" {
		t.Errorf("foo = %v", m["foo"])
	}
}

func TestParsePayload_Empty(t *testing.T) {
	m := ParsePayload(nil)
	if m != nil {
		t.Error("nil input should return nil")
	}
}

func TestParsePayload_Invalid(t *testing.T) {
	m := ParsePayload(json.RawMessage(`not json`))
	if m != nil {
		t.Error("invalid JSON should return nil")
	}
}
