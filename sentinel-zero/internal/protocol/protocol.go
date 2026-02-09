// Package protocol defines the OpenClaw Gateway Protocol v3 wire types.
package protocol

import "encoding/json"

const ProtocolVersion = 3

// Frame types
const (
	FrameTypeReq   = "req"
	FrameTypeRes   = "res"
	FrameTypeEvent = "event"
)

// GatewayRequest is an outgoing RPC request.
type GatewayRequest struct {
	Type           string                 `json:"type"`
	ID             string                 `json:"id"`
	Method         string                 `json:"method"`
	Params         map[string]interface{} `json:"params,omitempty"`
	IdempotencyKey string                 `json:"idempotencyKey,omitempty"`
}

// GatewayResponse is an incoming RPC response.
type GatewayResponse struct {
	Type    string           `json:"type"`
	ID      string           `json:"id"`
	OK      bool             `json:"ok"`
	Payload json.RawMessage  `json:"payload,omitempty"`
	Error   *GatewayRPCError `json:"error,omitempty"`
}

// GatewayRPCError is the error portion of a response.
type GatewayRPCError struct {
	Code    string          `json:"code,omitempty"`
	Message string          `json:"message,omitempty"`
	Details json.RawMessage `json:"details,omitempty"`
}

// GatewayEvent is an incoming server-pushed event.
type GatewayEvent struct {
	Type         string                 `json:"type"`
	Event        string                 `json:"event"`
	Payload      json.RawMessage        `json:"payload,omitempty"`
	Seq          *int                   `json:"seq,omitempty"`
	StateVersion map[string]int         `json:"stateVersion,omitempty"`
}

// GatewayFrame is a raw incoming frame before type discrimination.
type GatewayFrame struct {
	Type string `json:"type"`
}

// ParseFrame reads the frame type header, then unmarshals the full message.
func ParseFrame(data []byte) (interface{}, error) {
	var header GatewayFrame
	if err := json.Unmarshal(data, &header); err != nil {
		return nil, err
	}
	switch header.Type {
	case FrameTypeRes:
		var res GatewayResponse
		if err := json.Unmarshal(data, &res); err != nil {
			return nil, err
		}
		return &res, nil
	case FrameTypeEvent:
		var ev GatewayEvent
		if err := json.Unmarshal(data, &ev); err != nil {
			return nil, err
		}
		return &ev, nil
	case FrameTypeReq:
		var req GatewayRequest
		if err := json.Unmarshal(data, &req); err != nil {
			return nil, err
		}
		return &req, nil
	default:
		// Unknown frame type — return raw header
		return &header, nil
	}
}

// ConnectChallenge is the payload of a "connect.challenge" event.
type ConnectChallenge struct {
	Nonce string `json:"nonce"`
	TS    int64  `json:"ts,omitempty"`
}

// HelloOk is the payload of a "hello-ok" event or connect response.
type HelloOk struct {
	Type     string    `json:"type,omitempty"`
	Protocol int       `json:"protocol,omitempty"`
	Server   *ServerInfo `json:"server,omitempty"`
	Auth     *AuthInfo   `json:"auth,omitempty"`
	Snapshot *Snapshot   `json:"snapshot,omitempty"`
	Policy   *Policy     `json:"policy,omitempty"`
	UptimeMs int64       `json:"uptimeMs,omitempty"`

	// Capability advertisement — may appear at top level or nested
	Capabilities *CapabilityList `json:"capabilities,omitempty"`
	Methods      []string        `json:"methods,omitempty"`
	Events       []string        `json:"events,omitempty"`
}

type ServerInfo struct {
	ID        string `json:"id,omitempty"`
	Name      string `json:"name,omitempty"`
	Version   string `json:"version,omitempty"`
	StartedAt int64  `json:"startedAt,omitempty"`
}

type AuthInfo struct {
	DeviceToken string   `json:"deviceToken,omitempty"`
	Token       string   `json:"token,omitempty"`
	Role        string   `json:"role,omitempty"`
	Scopes      []string `json:"scopes,omitempty"`
}

type Snapshot struct {
	Presence     []json.RawMessage `json:"presence,omitempty"`
	Health       json.RawMessage   `json:"health,omitempty"`
	StateVersion map[string]int    `json:"stateVersion,omitempty"`
	UptimeMs     int64             `json:"uptimeMs,omitempty"`
}

type Policy struct {
	TickIntervalMs  int `json:"tickIntervalMs,omitempty"`
	MaxPayloadBytes int `json:"maxPayloadBytes,omitempty"`
	MaxBufferedBytes int `json:"maxBufferedBytes,omitempty"`
}

type CapabilityList struct {
	Methods []string `json:"methods,omitempty"`
	Events  []string `json:"events,omitempty"`
}

// ConnectParams are sent with the "connect" RPC.
type ConnectParams struct {
	Role        string                 `json:"role"`
	Scopes      []string               `json:"scopes,omitempty"`
	Auth        *ConnectAuth           `json:"auth,omitempty"`
	Device      *DeviceInfo            `json:"device,omitempty"`
	Client      *ClientInfo            `json:"client,omitempty"`
	MinProtocol int                    `json:"minProtocol"`
	MaxProtocol int                    `json:"maxProtocol"`
	Locale      string                 `json:"locale,omitempty"`
	UserAgent   string                 `json:"userAgent,omitempty"`
}

type ConnectAuth struct {
	Token    string `json:"token,omitempty"`
	Password string `json:"password,omitempty"`
}

type DeviceInfo struct {
	ID        string `json:"id"`
	Name      string `json:"name,omitempty"`
	PublicKey string `json:"publicKey,omitempty"`
	Signature string `json:"signature,omitempty"`
	SignedAt  int64  `json:"signedAt,omitempty"`
	Nonce     string `json:"nonce,omitempty"`
}

type ClientInfo struct {
	ID          string `json:"id"`
	InstanceID  string `json:"instanceId"`
	Version     string `json:"version"`
	Platform    string `json:"platform"`
	Mode        string `json:"mode"`
	DisplayName string `json:"displayName,omitempty"`
}

// Known RPC method names.
const (
	MethodConnect           = "connect"
	MethodHealth            = "health"
	MethodSystemPresence    = "system-presence"
	MethodStatus            = "status"
	MethodAgentsList        = "agents.list"
	MethodSessionsList      = "sessions.list"
	MethodSessionsPatch     = "sessions.patch"
	MethodSessionsGet       = "sessions.get"
	MethodSkillsStatus      = "skills.status"
	MethodSkillsList        = "skills.list"
	MethodSkillsUpdate      = "skills.update"
	MethodSkillsToggle      = "skills.toggle"
	MethodNodeList          = "node.list"
	MethodNodeDescribe      = "node.describe"
	MethodChatHistory       = "chat.history"
	MethodChatSend          = "chat.send"
	MethodExecApprovalsList = "exec.approvals.list"
	MethodExecApprovalsGet  = "exec.approvals.get"
	MethodExecApprovalResolve = "exec.approval.resolve"
	MethodModelsList        = "models.list"
	MethodLogsTail          = "logs.tail"
	MethodLogsStop          = "logs.stop"
)

// Known event names.
const (
	EventConnectChallenge      = "connect.challenge"
	EventHelloOk               = "hello-ok"
	EventTick                  = "tick"
	EventHealth                = "health"
	EventPresence              = "presence"
	EventChat                  = "chat"
	EventAgent                 = "agent"
	EventSessionPatch          = "session.patch"
	EventSessionStart          = "session.start"
	EventSessionEnd            = "session.end"
	EventSkillUpdated          = "skill.updated"
	EventExecApprovalRequested = "exec.approval.requested"
	EventExecApprovalResolved  = "exec.approval.resolved"
	EventNodeStatus            = "node.status"
	EventLogsLine              = "logs.line"
	EventLogsEnd               = "logs.end"
	EventShutdown              = "shutdown"
	EventError                 = "error"
	EventWarn                  = "warn"
)
