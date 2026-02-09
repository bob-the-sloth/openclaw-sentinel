package client

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"math"
	"net/url"
	"os"
	"runtime"
	"sync"
	"time"

	"github.com/openclaw/sentinel-zero/internal/device"
	"github.com/openclaw/sentinel-zero/internal/protocol"
	"github.com/openclaw/sentinel-zero/internal/state"
	"nhooyr.io/websocket"
)

const (
	rpcTimeout       = 15 * time.Second
	maxReconnect     = 5
	reconnectBase    = 1 * time.Second
	reconnectMax     = 30 * time.Second
	connectFallback  = 2 * time.Second

	clientVersion  = "0.1.0"
	clientPlatform = "sentinel-zero"
	clientMode     = "sentinel"
)

// Config holds connection parameters.
type Config struct {
	URL    string
	Token  string
	Scopes []string
}

// pendingRPC tracks an in-flight RPC call.
type pendingRPC struct {
	ch     chan rpcResult
	method string
}

type rpcResult struct {
	payload json.RawMessage
	err     error
}

// Client manages the WebSocket connection to the OpenClaw gateway.
type Client struct {
	config   Config
	hub      *state.Hub
	identity *device.Identity
	log      *slog.Logger

	mu          sync.Mutex
	conn        *websocket.Conn
	pending     map[string]*pendingRPC
	caps        *Capabilities
	lastSeq     int
	seqInit     bool
	connectSent bool
	cancel      context.CancelFunc
	reconnects  int
}

// New creates a new gateway client.
func New(cfg Config, hub *state.Hub) (*Client, error) {
	id, err := device.LoadOrCreate()
	if err != nil {
		return nil, fmt.Errorf("device identity: %w", err)
	}

	return &Client{
		config:   cfg,
		hub:      hub,
		identity: id,
		log:      slog.New(slog.NewTextHandler(os.Stderr, &slog.HandlerOptions{Level: slog.LevelInfo})),
		pending:  make(map[string]*pendingRPC),
		lastSeq:  -1,
	}, nil
}

// Connect starts the WebSocket connection and begins processing messages.
// It blocks until the context is cancelled or connection fails permanently.
func (c *Client) Connect(ctx context.Context) error {
	for attempt := 0; attempt <= maxReconnect; attempt++ {
		if ctx.Err() != nil {
			return ctx.Err()
		}

		c.hub.Update(state.EventConnectionChange, "", func(s *state.AppState) {
			s.Connection = state.StatusConnecting
			s.LastError = ""
		})

		err := c.connectOnce(ctx)
		if ctx.Err() != nil {
			return ctx.Err()
		}

		c.hub.Update(state.EventConnectionChange, "", func(s *state.AppState) {
			s.Connection = state.StatusDisconnected
			if err != nil {
				s.LastError = err.Error()
			}
		})

		c.mu.Lock()
		c.conn = nil
		c.connectSent = false
		// Reject all pending RPCs
		for id, p := range c.pending {
			p.ch <- rpcResult{err: fmt.Errorf("connection closed: %s", p.method)}
			delete(c.pending, id)
		}
		c.mu.Unlock()

		if attempt < maxReconnect {
			delay := backoffDelay(attempt)
			c.log.Info("reconnecting", "attempt", attempt+1, "delay", delay)
			select {
			case <-time.After(delay):
			case <-ctx.Done():
				return ctx.Err()
			}
		}
	}
	return fmt.Errorf("max reconnection attempts (%d) exceeded", maxReconnect)
}

func (c *Client) connectOnce(ctx context.Context) error {
	connCtx, cancel := context.WithCancel(ctx)
	defer cancel()

	conn, _, err := websocket.Dial(connCtx, c.config.URL, nil)
	if err != nil {
		return fmt.Errorf("dial: %w", err)
	}
	conn.SetReadLimit(4 * 1024 * 1024) // 4MB

	c.mu.Lock()
	c.conn = conn
	c.cancel = cancel
	c.connectSent = false
	c.mu.Unlock()

	// For local URLs, send connect immediately (no challenge expected)
	if isLocalURL(c.config.URL) {
		if err := c.sendConnect(connCtx, nil); err != nil {
			conn.Close(websocket.StatusNormalClosure, "connect failed")
			return err
		}
	} else {
		// Start fallback timer for gateways that skip challenge
		go func() {
			select {
			case <-time.After(connectFallback):
				c.mu.Lock()
				sent := c.connectSent
				c.mu.Unlock()
				if !sent {
					c.sendConnect(connCtx, nil)
				}
			case <-connCtx.Done():
			}
		}()
	}

	// Read loop
	for {
		_, data, err := conn.Read(connCtx)
		if err != nil {
			return fmt.Errorf("read: %w", err)
		}
		c.handleMessage(connCtx, data)
	}
}

func (c *Client) handleMessage(ctx context.Context, data []byte) {
	frame, err := protocol.ParseFrame(data)
	if err != nil {
		c.log.Warn("invalid frame", "error", err)
		return
	}

	switch f := frame.(type) {
	case *protocol.GatewayResponse:
		c.handleResponse(f)
	case *protocol.GatewayEvent:
		c.handleEvent(ctx, f)
	}
}

func (c *Client) handleResponse(res *protocol.GatewayResponse) {
	c.mu.Lock()
	p, ok := c.pending[res.ID]
	if ok {
		delete(c.pending, res.ID)
	}
	c.mu.Unlock()

	if !ok {
		return
	}

	if res.OK {
		p.ch <- rpcResult{payload: res.Payload}
	} else {
		msg := "gateway error"
		if res.Error != nil && res.Error.Message != "" {
			msg = res.Error.Message
		}
		p.ch <- rpcResult{err: fmt.Errorf("%s: %s", p.method, msg)}
	}
}

func (c *Client) handleEvent(ctx context.Context, ev *protocol.GatewayEvent) {
	// Sequence gap detection
	if ev.Seq != nil {
		seq := *ev.Seq
		if c.seqInit && seq > c.lastSeq+1 {
			c.log.Warn("sequence gap", "expected", c.lastSeq+1, "got", seq)
			go c.RefreshAll(ctx)
		}
		c.lastSeq = seq
		c.seqInit = true
	}

	payload := state.ParsePayload(ev.Payload)

	switch ev.Event {
	case protocol.EventConnectChallenge:
		c.mu.Lock()
		sent := c.connectSent
		c.mu.Unlock()
		if !sent {
			var challenge protocol.ConnectChallenge
			json.Unmarshal(ev.Payload, &challenge)
			c.sendConnect(ctx, &challenge)
		}
		return

	case protocol.EventHelloOk:
		c.caps = DeriveFromHello(ev.Payload)
		c.reconnects = 0
		c.hub.Update(state.EventConnectionChange, "", func(s *state.AppState) {
			s.Connection = state.StatusConnected
			s.LastError = ""
			if c.caps != nil {
				s.Scopes = c.caps.Scopes
			}
		})
		// Parse uptime from hello
		if payload != nil {
			c.hub.Update(state.EventSystemUpdated, "", func(s *state.AppState) {
				s.System = state.MapSystemStatus(payload, &s.System)
				s.System.GatewayConnected = true
				s.System.GatewayURL = c.config.URL
			})
		}
		go c.RefreshAll(ctx)
		return

	case protocol.EventPresence:
		if payload != nil {
			c.handlePresence(payload)
		}

	case protocol.EventAgent:
		if payload != nil {
			c.hub.Update(state.EventAgentsUpdated, "", func(s *state.AppState) {
				agent := state.MapAgent(payload, findAgent(s.Agents, strFromPayload(payload, "id")))
				s.Agents = upsertAgent(s.Agents, agent)
			})
		}

	case protocol.EventChat:
		if payload != nil {
			msg := state.MapChatMessage(payload)
			sessionKey := strFromPayload(payload, "sessionKey")
			if sessionKey == "" {
				if sess, ok := payload["session"].(map[string]interface{}); ok {
					sessionKey, _ = sess["key"].(string)
				}
			}
			if sessionKey != "" {
				c.hub.Update(state.EventChatUpdated, sessionKey, func(s *state.AppState) {
					s.Chat[sessionKey] = append(s.Chat[sessionKey], msg)
				})
			}
		}

	case protocol.EventSessionStart, protocol.EventSessionPatch:
		if payload != nil {
			c.hub.Update(state.EventSessionsUpdated, "", func(s *state.AppState) {
				sess := state.MapSession(payload, findSession(s.Sessions, strFromPayload(payload, "id")))
				s.Sessions = upsertSession(s.Sessions, sess)
			})
		}

	case protocol.EventSessionEnd:
		if payload != nil {
			id := strFromPayload(payload, "id")
			if id == "" {
				id = strFromPayload(payload, "sessionId")
			}
			c.hub.Update(state.EventSessionsUpdated, "", func(s *state.AppState) {
				sess := state.MapSession(payload, findSession(s.Sessions, id))
				sess.Status = state.SessionClosed
				s.Sessions = upsertSession(s.Sessions, sess)
			})
		}

	case protocol.EventSkillUpdated:
		if payload != nil {
			c.hub.Update(state.EventSkillsUpdated, "", func(s *state.AppState) {
				skill := state.MapSkill(payload, findSkill(s.Skills, strFromPayload(payload, "skillKey")))
				s.Skills = upsertSkill(s.Skills, skill)
			})
		}

	case protocol.EventExecApprovalRequested:
		if payload != nil {
			c.hub.Update(state.EventApprovalsUpdated, "", func(s *state.AppState) {
				approval := state.MapApproval(payload)
				approval.Source = "event"
				s.Approvals = upsertApproval(s.Approvals, approval)
			})
		}

	case protocol.EventExecApprovalResolved:
		if payload != nil {
			id := strFromPayload(payload, "id")
			c.hub.Update(state.EventApprovalsUpdated, "", func(s *state.AppState) {
				s.Approvals = removeApproval(s.Approvals, id)
			})
		}

	case protocol.EventNodeStatus:
		if payload != nil {
			c.hub.Update(state.EventNodesUpdated, "", func(s *state.AppState) {
				node := state.MapNode(payload)
				s.Nodes = upsertNode(s.Nodes, node)
			})
		}

	case protocol.EventHealth:
		if payload != nil {
			c.hub.Update(state.EventSystemUpdated, "", func(s *state.AppState) {
				s.System = state.MapSystemStatus(payload, &s.System)
			})
		}

	case protocol.EventLogsLine:
		if payload != nil {
			entry := state.LogEntry{
				Level:     strFromPayload(payload, "level"),
				Message:   strFromPayload(payload, "message"),
				Timestamp: time.Now(),
				Source:    strFromPayload(payload, "source"),
			}
			c.hub.Update(state.EventLogsUpdated, "", func(s *state.AppState) {
				s.Logs = append(s.Logs, entry)
				// Cap at 1000 entries
				if len(s.Logs) > 1000 {
					s.Logs = s.Logs[len(s.Logs)-1000:]
				}
			})
		}

	case protocol.EventTick:
		// Tick events are connection health pings
	}
}

func (c *Client) handlePresence(payload map[string]interface{}) {
	agents, ok := payload["agents"].([]interface{})
	if !ok {
		return
	}
	c.hub.Update(state.EventAgentsUpdated, "", func(s *state.AppState) {
		for _, raw := range agents {
			if m, ok := raw.(map[string]interface{}); ok {
				id := strFromPayload(m, "id")
				existing := findAgent(s.Agents, id)
				agent := state.MapAgent(m, existing)
				s.Agents = upsertAgent(s.Agents, agent)
			}
		}
	})
}

// Call sends an RPC request and waits for the response.
func (c *Client) Call(ctx context.Context, method string, params map[string]interface{}) (json.RawMessage, error) {
	// Resolve method via capabilities (fallback aliases)
	actualMethod := ResolveMethod(c.caps, method)

	id := generateID()
	frame := protocol.GatewayRequest{
		Type:   protocol.FrameTypeReq,
		ID:     id,
		Method: actualMethod,
		Params: params,
	}

	data, err := json.Marshal(frame)
	if err != nil {
		return nil, fmt.Errorf("marshal: %w", err)
	}

	p := &pendingRPC{
		ch:     make(chan rpcResult, 1),
		method: method,
	}

	c.mu.Lock()
	conn := c.conn
	c.pending[id] = p
	c.mu.Unlock()

	if conn == nil {
		c.mu.Lock()
		delete(c.pending, id)
		c.mu.Unlock()
		return nil, fmt.Errorf("not connected")
	}

	if err := conn.Write(ctx, websocket.MessageText, data); err != nil {
		c.mu.Lock()
		delete(c.pending, id)
		c.mu.Unlock()
		return nil, fmt.Errorf("write: %w", err)
	}

	select {
	case result := <-p.ch:
		return result.payload, result.err
	case <-time.After(rpcTimeout):
		c.mu.Lock()
		delete(c.pending, id)
		c.mu.Unlock()
		return nil, fmt.Errorf("timeout: %s", method)
	case <-ctx.Done():
		c.mu.Lock()
		delete(c.pending, id)
		c.mu.Unlock()
		return nil, ctx.Err()
	}
}

func (c *Client) sendConnect(ctx context.Context, challenge *protocol.ConnectChallenge) error {
	c.mu.Lock()
	if c.connectSent {
		c.mu.Unlock()
		return nil
	}
	c.connectSent = true
	c.mu.Unlock()

	scopes := c.config.Scopes
	if len(scopes) == 0 {
		scopes = []string{"operator.read", "operator.write", "operator.approvals"}
	}

	params := map[string]interface{}{
		"role":   "operator",
		"scopes": scopes,
		"auth": map[string]interface{}{
			"token": c.config.Token,
		},
		"device": map[string]interface{}{
			"id":        c.identity.ID,
			"publicKey": c.identity.PublicKey,
		},
		"client": map[string]interface{}{
			"id":          c.identity.ID,
			"instanceId":  generateID(),
			"version":     clientVersion,
			"platform":    clientPlatform,
			"mode":        clientMode,
			"displayName": "Sentinel Zero",
		},
		"minProtocol": protocol.ProtocolVersion,
		"maxProtocol": protocol.ProtocolVersion,
		"locale":      "en-US",
		"userAgent":   fmt.Sprintf("sentinel-zero/%s (%s/%s)", clientVersion, runtime.GOOS, runtime.GOARCH),
	}

	// Sign the challenge if nonce is present
	if challenge != nil && challenge.Nonce != "" {
		signedAt := time.Now().UnixMilli()
		payload := device.BuildAuthPayload(device.AuthPayloadParams{
			DeviceID:   c.identity.ID,
			ClientID:   c.identity.ID,
			ClientMode: clientMode,
			Role:       "operator",
			Scopes:     scopes,
			SignedAtMs: signedAt,
			Token:      c.config.Token,
			Nonce:      challenge.Nonce,
		})
		sig, err := device.Sign(payload, c.identity)
		if err != nil {
			return fmt.Errorf("signing challenge: %w", err)
		}
		params["device"] = map[string]interface{}{
			"id":        c.identity.ID,
			"publicKey": c.identity.PublicKey,
			"nonce":     challenge.Nonce,
			"signedAt":  signedAt,
			"signature": sig,
		}
	}

	result, err := c.Call(ctx, protocol.MethodConnect, params)
	if err != nil {
		return err
	}

	// The connect response may itself be hello-ok
	var hello protocol.HelloOk
	if json.Unmarshal(result, &hello) == nil && hello.Auth != nil {
		c.caps = DeriveFromHello(result)
		c.hub.Update(state.EventConnectionChange, "", func(s *state.AppState) {
			s.Connection = state.StatusConnected
			s.LastError = ""
			if c.caps != nil {
				s.Scopes = c.caps.Scopes
			}
		})
	}

	return nil
}

// RefreshAll fetches all state from the gateway in parallel.
func (c *Client) RefreshAll(ctx context.Context) {
	c.log.Info("refreshing all state")

	type result struct {
		domain string
		data   json.RawMessage
		err    error
	}

	calls := []struct {
		domain string
		method string
	}{
		{"agents", protocol.MethodAgentsList},
		{"sessions", protocol.MethodSessionsList},
		{"skills", protocol.MethodSkillsStatus},
		{"nodes", protocol.MethodNodeList},
		{"approvals", protocol.MethodExecApprovalsList},
	}

	ch := make(chan result, len(calls))
	for _, call := range calls {
		go func(domain, method string) {
			data, err := c.Call(ctx, method, nil)
			ch <- result{domain: domain, data: data, err: err}
		}(call.domain, call.method)
	}

	for i := 0; i < len(calls); i++ {
		r := <-ch
		if r.err != nil {
			c.log.Warn("refresh failed", "domain", r.domain, "error", r.err)
			continue
		}
		c.applyRefreshResult(r.domain, r.data)
	}

	// Update system status
	c.hub.Update(state.EventSystemUpdated, "", func(s *state.AppState) {
		s.System.GatewayConnected = true
		s.System.GatewayURL = c.config.URL
		s.System.ActiveAgents = countActive(s.Agents)
		s.System.TotalSessions = len(s.Sessions)
		s.System.LastHealthCheck = time.Now()
	})

	c.hub.Update(state.EventFullRefresh, "", func(s *state.AppState) {})
	c.log.Info("refresh complete")
}

func (c *Client) applyRefreshResult(domain string, data json.RawMessage) {
	// Most list responses are either an array directly or {items: [...]}
	items := parseListResponse(data)

	switch domain {
	case "agents":
		c.hub.Update(state.EventAgentsUpdated, "", func(s *state.AppState) {
			var agents []state.Agent
			for _, item := range items {
				existing := findAgent(s.Agents, strFromPayload(item, "id"))
				agents = append(agents, state.MapAgentFromConfig(item, existing))
			}
			if len(agents) > 0 {
				s.Agents = agents
			}
		})

	case "sessions":
		c.hub.Update(state.EventSessionsUpdated, "", func(s *state.AppState) {
			var sessions []state.Session
			for _, item := range items {
				existing := findSession(s.Sessions, strFromPayload(item, "id"))
				sessions = append(sessions, state.MapSession(item, existing))
			}
			s.Sessions = sessions
		})

	case "skills":
		c.hub.Update(state.EventSkillsUpdated, "", func(s *state.AppState) {
			var skills []state.Skill
			for _, item := range items {
				existing := findSkill(s.Skills, strFromPayload(item, "skillKey"))
				skills = append(skills, state.MapSkill(item, existing))
			}
			s.Skills = skills
		})

	case "nodes":
		c.hub.Update(state.EventNodesUpdated, "", func(s *state.AppState) {
			var nodes []state.NodeInfo
			for _, item := range items {
				nodes = append(nodes, state.MapNode(item))
			}
			s.Nodes = nodes
		})

	case "approvals":
		c.hub.Update(state.EventApprovalsUpdated, "", func(s *state.AppState) {
			var approvals []state.ExecApproval
			for _, item := range items {
				a := state.MapApproval(item)
				a.Source = "list"
				approvals = append(approvals, a)
			}
			s.Approvals = approvals
		})
	}
}

// Capabilities returns the current gateway capabilities (may be nil before hello).
func (c *Client) Capabilities() *Capabilities {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.caps
}

// Disconnect closes the connection.
func (c *Client) Disconnect() {
	c.mu.Lock()
	conn := c.conn
	cancel := c.cancel
	c.mu.Unlock()

	if cancel != nil {
		cancel()
	}
	if conn != nil {
		conn.Close(websocket.StatusNormalClosure, "client disconnect")
	}
}

// --- helpers ---

func parseListResponse(data json.RawMessage) []map[string]interface{} {
	// Try as direct array
	var arr []map[string]interface{}
	if json.Unmarshal(data, &arr) == nil {
		return arr
	}

	// Try as {items: [...]} or {data: [...]}
	var wrapper map[string]json.RawMessage
	if json.Unmarshal(data, &wrapper) == nil {
		for _, key := range []string{"items", "data", "agents", "sessions", "skills", "nodes", "approvals"} {
			if raw, ok := wrapper[key]; ok {
				if json.Unmarshal(raw, &arr) == nil {
					return arr
				}
			}
		}
	}
	return nil
}

func findAgent(agents []state.Agent, id string) *state.Agent {
	if id == "" {
		return nil
	}
	for i := range agents {
		if agents[i].ID == id {
			return &agents[i]
		}
	}
	return nil
}

func findSession(sessions []state.Session, id string) *state.Session {
	if id == "" {
		return nil
	}
	for i := range sessions {
		if sessions[i].ID == id || sessions[i].SessionKey == id {
			return &sessions[i]
		}
	}
	return nil
}

func findSkill(skills []state.Skill, id string) *state.Skill {
	if id == "" {
		return nil
	}
	for i := range skills {
		if skills[i].ID == id || skills[i].SkillKey == id {
			return &skills[i]
		}
	}
	return nil
}

func upsertAgent(agents []state.Agent, agent state.Agent) []state.Agent {
	for i, a := range agents {
		if a.ID == agent.ID {
			agents[i] = agent
			return agents
		}
	}
	return append(agents, agent)
}

func upsertSession(sessions []state.Session, sess state.Session) []state.Session {
	for i, s := range sessions {
		if s.ID == sess.ID || s.SessionKey == sess.SessionKey {
			sessions[i] = sess
			return sessions
		}
	}
	return append(sessions, sess)
}

func upsertSkill(skills []state.Skill, skill state.Skill) []state.Skill {
	for i, s := range skills {
		if s.ID == skill.ID {
			skills[i] = skill
			return skills
		}
	}
	return append(skills, skill)
}

func upsertApproval(approvals []state.ExecApproval, approval state.ExecApproval) []state.ExecApproval {
	for i, a := range approvals {
		if a.ID == approval.ID {
			approvals[i] = approval
			return approvals
		}
	}
	return append(approvals, approval)
}

func removeApproval(approvals []state.ExecApproval, id string) []state.ExecApproval {
	for i, a := range approvals {
		if a.ID == id {
			return append(approvals[:i], approvals[i+1:]...)
		}
	}
	return approvals
}

func upsertNode(nodes []state.NodeInfo, node state.NodeInfo) []state.NodeInfo {
	for i, n := range nodes {
		if n.ID == node.ID {
			nodes[i] = node
			return nodes
		}
	}
	return append(nodes, node)
}

func countActive(agents []state.Agent) int {
	count := 0
	for _, a := range agents {
		if a.Status != state.StatusOffline {
			count++
		}
	}
	return count
}

func strFromPayload(m map[string]interface{}, key string) string {
	if v, ok := m[key]; ok {
		if s, ok := v.(string); ok {
			return s
		}
	}
	return ""
}

func isLocalURL(rawURL string) bool {
	u, err := url.Parse(rawURL)
	if err != nil {
		return false
	}
	host := u.Hostname()
	return host == "localhost" || host == "127.0.0.1" || host == "::1"
}

func backoffDelay(attempt int) time.Duration {
	delay := reconnectBase * time.Duration(math.Pow(2, float64(attempt)))
	if delay > reconnectMax {
		delay = reconnectMax
	}
	return delay
}

var idCounter uint64
var idMu sync.Mutex

func generateID() string {
	idMu.Lock()
	idCounter++
	id := idCounter
	idMu.Unlock()
	return fmt.Sprintf("sz-%d-%d", time.Now().UnixMilli(), id)
}
