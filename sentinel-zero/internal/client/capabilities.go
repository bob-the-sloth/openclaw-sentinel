// Package client implements the WebSocket gateway client and capability negotiation.
package client

import (
	"encoding/json"

	"github.com/openclaw/sentinel-zero/internal/protocol"
)

// SupportStatus indicates whether a method/event is available.
type SupportStatus string

const (
	Supported   SupportStatus = "supported"
	Unsupported SupportStatus = "unsupported"
	Unknown     SupportStatus = "unknown"
)

// MethodSupport describes support for a specific method.
type MethodSupport struct {
	Status SupportStatus `json:"status"`
	Reason string        `json:"reason,omitempty"`
}

// Capabilities holds the negotiated gateway capabilities.
type Capabilities struct {
	Protocol int                      `json:"protocol"`
	Methods  map[string]MethodSupport `json:"methods"`
	Events   map[string]MethodSupport `json:"events"`
	Scopes   []string                 `json:"scopes"`
}

// FallbackAliases maps preferred method names to legacy alternatives.
var FallbackAliases = map[string][]string{
	"skills.status":       {"skills.list"},
	"skills.update":       {"skills.toggle"},
	"exec.approvals.list": {"exec.approvals.get"},
	"channels.config.patch": {"config.patch"},
}

// ScopeMap maps methods to required scopes.
var ScopeMap = map[string][]string{
	"exec.approval.resolve":       {"operator.approvals"},
	"exec.approvals.policy.set":   {"operator.approvals"},
	"exec.approvals.allowlist.set": {"operator.approvals"},
	"config.set":                  {"operator.write"},
	"config.patch":                {"operator.write"},
	"config.apply":                {"operator.write"},
	"update.run":                  {"operator.write"},
	"sessions.patch":              {"operator.write"},
	"sessions.delete":             {"operator.write"},
	"chat.inject":                 {"operator.write"},
	"chat.abort":                  {"operator.write"},
}

// NewUnknownCapabilities returns a Capabilities with no known methods.
func NewUnknownCapabilities() *Capabilities {
	return &Capabilities{
		Protocol: protocol.ProtocolVersion,
		Methods:  make(map[string]MethodSupport),
		Events:   make(map[string]MethodSupport),
	}
}

// DeriveFromHello parses a hello-ok payload to determine gateway capabilities.
func DeriveFromHello(raw json.RawMessage) *Capabilities {
	var hello protocol.HelloOk
	if err := json.Unmarshal(raw, &hello); err != nil {
		return NewUnknownCapabilities()
	}

	caps := NewUnknownCapabilities()
	if hello.Protocol > 0 {
		caps.Protocol = hello.Protocol
	}
	if hello.Auth != nil {
		caps.Scopes = hello.Auth.Scopes
	}

	// Collect method names from both locations
	methods := make(map[string]bool)
	events := make(map[string]bool)

	for _, m := range hello.Methods {
		methods[m] = true
	}
	for _, e := range hello.Events {
		events[e] = true
	}
	if hello.Capabilities != nil {
		for _, m := range hello.Capabilities.Methods {
			methods[m] = true
		}
		for _, e := range hello.Capabilities.Events {
			events[e] = true
		}
	}

	for m := range methods {
		caps.Methods[m] = MethodSupport{Status: Supported}
	}
	for e := range events {
		caps.Events[e] = MethodSupport{Status: Supported}
	}

	return caps
}

// IsMethodSupported checks if a method is available, trying fallback aliases.
func IsMethodSupported(caps *Capabilities, method string) MethodSupport {
	if caps == nil {
		return MethodSupport{Status: Unknown}
	}

	if ms, ok := caps.Methods[method]; ok && ms.Status == Supported {
		return ms
	}

	for _, alias := range FallbackAliases[method] {
		if ms, ok := caps.Methods[alias]; ok && ms.Status == Supported {
			return MethodSupport{
				Status: Supported,
				Reason: "Using fallback method " + alias,
			}
		}
	}

	// If gateway advertises no methods at all, treat everything as unknown (allowed)
	if len(caps.Methods) == 0 {
		return MethodSupport{Status: Unknown}
	}

	return MethodSupport{
		Status: Unsupported,
		Reason: "Gateway does not advertise method \"" + method + "\"",
	}
}

// ResolveMethod returns the actual method name to send, considering fallbacks.
func ResolveMethod(caps *Capabilities, method string) string {
	if caps == nil {
		return method
	}
	if ms, ok := caps.Methods[method]; ok && ms.Status == Supported {
		return method
	}
	for _, alias := range FallbackAliases[method] {
		if ms, ok := caps.Methods[alias]; ok && ms.Status == Supported {
			return alias
		}
	}
	return method
}

// RequiredScopes returns the scopes needed for a method.
func RequiredScopes(method string) []string {
	if scopes, ok := ScopeMap[method]; ok {
		return scopes
	}
	return []string{"operator.read"}
}

// HasRequiredScopes checks if all required scopes are present.
func HasRequiredScopes(caps *Capabilities, method string) bool {
	if caps == nil {
		return false
	}
	required := RequiredScopes(method)
	scopeSet := make(map[string]bool, len(caps.Scopes))
	for _, s := range caps.Scopes {
		scopeSet[s] = true
	}
	for _, r := range required {
		if !scopeSet[r] {
			return false
		}
	}
	return true
}
