package client

import (
	"encoding/json"
	"testing"
)

func TestDeriveFromHello_WithMethods(t *testing.T) {
	hello := `{
		"protocol": 3,
		"methods": ["agents.list", "sessions.list", "skills.status"],
		"events": ["tick", "presence"],
		"auth": {"scopes": ["operator.read", "operator.write"]}
	}`
	caps := DeriveFromHello(json.RawMessage(hello))

	if caps.Protocol != 3 {
		t.Errorf("Protocol = %d, want 3", caps.Protocol)
	}
	if len(caps.Methods) != 3 {
		t.Errorf("Methods count = %d, want 3", len(caps.Methods))
	}
	if caps.Methods["agents.list"].Status != Supported {
		t.Error("agents.list should be Supported")
	}
	if len(caps.Events) != 2 {
		t.Errorf("Events count = %d, want 2", len(caps.Events))
	}
	if len(caps.Scopes) != 2 {
		t.Errorf("Scopes = %d, want 2", len(caps.Scopes))
	}
}

func TestDeriveFromHello_NestedCapabilities(t *testing.T) {
	hello := `{
		"capabilities": {
			"methods": ["agents.list"],
			"events": ["chat"]
		}
	}`
	caps := DeriveFromHello(json.RawMessage(hello))
	if caps.Methods["agents.list"].Status != Supported {
		t.Error("agents.list from nested capabilities should be supported")
	}
	if caps.Events["chat"].Status != Supported {
		t.Error("chat event from nested capabilities should be supported")
	}
}

func TestDeriveFromHello_MergesBothLocations(t *testing.T) {
	hello := `{
		"methods": ["agents.list"],
		"capabilities": {
			"methods": ["sessions.list"]
		}
	}`
	caps := DeriveFromHello(json.RawMessage(hello))
	if len(caps.Methods) != 2 {
		t.Errorf("should merge methods from both locations, got %d", len(caps.Methods))
	}
}

func TestDeriveFromHello_InvalidJSON(t *testing.T) {
	caps := DeriveFromHello(json.RawMessage(`not json`))
	if caps == nil {
		t.Fatal("should return unknown capabilities, not nil")
	}
	if len(caps.Methods) != 0 {
		t.Error("invalid JSON should produce empty methods")
	}
}

func TestIsMethodSupported_Direct(t *testing.T) {
	caps := &Capabilities{
		Methods: map[string]MethodSupport{
			"agents.list": {Status: Supported},
		},
	}
	ms := IsMethodSupported(caps, "agents.list")
	if ms.Status != Supported {
		t.Errorf("Status = %q, want Supported", ms.Status)
	}
}

func TestIsMethodSupported_Fallback(t *testing.T) {
	caps := &Capabilities{
		Methods: map[string]MethodSupport{
			"skills.list": {Status: Supported},
		},
	}
	// skills.status has fallback to skills.list
	ms := IsMethodSupported(caps, "skills.status")
	if ms.Status != Supported {
		t.Errorf("Status = %q, want Supported (via fallback)", ms.Status)
	}
	if ms.Reason == "" {
		t.Error("should include reason about fallback")
	}
}

func TestIsMethodSupported_Unsupported(t *testing.T) {
	caps := &Capabilities{
		Methods: map[string]MethodSupport{
			"agents.list": {Status: Supported},
		},
	}
	ms := IsMethodSupported(caps, "nonexistent.method")
	if ms.Status != Unsupported {
		t.Errorf("Status = %q, want Unsupported", ms.Status)
	}
}

func TestIsMethodSupported_EmptyMethods_TreatedAsUnknown(t *testing.T) {
	caps := &Capabilities{
		Methods: map[string]MethodSupport{},
	}
	ms := IsMethodSupported(caps, "anything")
	if ms.Status != Unknown {
		t.Errorf("Status = %q, want Unknown (empty method list)", ms.Status)
	}
}

func TestIsMethodSupported_NilCaps(t *testing.T) {
	ms := IsMethodSupported(nil, "agents.list")
	if ms.Status != Unknown {
		t.Errorf("Status = %q, want Unknown for nil caps", ms.Status)
	}
}

func TestResolveMethod_Direct(t *testing.T) {
	caps := &Capabilities{
		Methods: map[string]MethodSupport{
			"skills.status": {Status: Supported},
		},
	}
	got := ResolveMethod(caps, "skills.status")
	if got != "skills.status" {
		t.Errorf("got %q, want %q", got, "skills.status")
	}
}

func TestResolveMethod_Fallback(t *testing.T) {
	caps := &Capabilities{
		Methods: map[string]MethodSupport{
			"skills.list": {Status: Supported},
		},
	}
	got := ResolveMethod(caps, "skills.status")
	if got != "skills.list" {
		t.Errorf("got %q, want %q (fallback)", got, "skills.list")
	}
}

func TestResolveMethod_NilCaps(t *testing.T) {
	got := ResolveMethod(nil, "test.method")
	if got != "test.method" {
		t.Errorf("nil caps should return original: got %q", got)
	}
}

func TestFallbackAliases(t *testing.T) {
	tests := []struct {
		method   string
		expected []string
	}{
		{"skills.status", []string{"skills.list"}},
		{"skills.update", []string{"skills.toggle"}},
		{"exec.approvals.list", []string{"exec.approvals.get"}},
	}
	for _, tt := range tests {
		aliases := FallbackAliases[tt.method]
		if len(aliases) != len(tt.expected) {
			t.Errorf("FallbackAliases[%q] = %v, want %v", tt.method, aliases, tt.expected)
			continue
		}
		for i, a := range aliases {
			if a != tt.expected[i] {
				t.Errorf("alias[%d] = %q, want %q", i, a, tt.expected[i])
			}
		}
	}
}

func TestRequiredScopes_Defaults(t *testing.T) {
	scopes := RequiredScopes("agents.list")
	if len(scopes) != 1 || scopes[0] != "operator.read" {
		t.Errorf("default scope = %v, want [operator.read]", scopes)
	}
}

func TestRequiredScopes_Explicit(t *testing.T) {
	scopes := RequiredScopes("exec.approval.resolve")
	if len(scopes) != 1 || scopes[0] != "operator.approvals" {
		t.Errorf("scopes = %v, want [operator.approvals]", scopes)
	}
}

func TestHasRequiredScopes_Pass(t *testing.T) {
	caps := &Capabilities{
		Scopes: []string{"operator.read", "operator.write", "operator.approvals"},
	}
	if !HasRequiredScopes(caps, "exec.approval.resolve") {
		t.Error("should have required scopes")
	}
}

func TestHasRequiredScopes_Fail(t *testing.T) {
	caps := &Capabilities{
		Scopes: []string{"operator.read"},
	}
	if HasRequiredScopes(caps, "exec.approval.resolve") {
		t.Error("should not have operator.approvals scope")
	}
}

func TestHasRequiredScopes_NilCaps(t *testing.T) {
	if HasRequiredScopes(nil, "agents.list") {
		t.Error("nil caps should return false")
	}
}
