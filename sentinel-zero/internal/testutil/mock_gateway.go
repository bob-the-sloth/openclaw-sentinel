package testutil

import (
	"context"
	"encoding/json"
	"fmt"
	"net"
	"net/http"
	"sync"

	"nhooyr.io/websocket"
)

// MockGateway is a test WebSocket server that simulates the OpenClaw Gateway.
type MockGateway struct {
	URL      string
	listener net.Listener
	server   *http.Server
	mu       sync.Mutex
	conns    []*websocket.Conn
	onReq    func(method string, params map[string]interface{}) (interface{}, error)
}

// NewMockGateway creates and starts a mock gateway on a random port.
func NewMockGateway() (*MockGateway, error) {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return nil, err
	}
	mg := &MockGateway{
		URL:      fmt.Sprintf("ws://%s", ln.Addr().String()),
		listener: ln,
	}
	mux := http.NewServeMux()
	mux.HandleFunc("/", mg.handleWS)
	mg.server = &http.Server{Handler: mux}

	go mg.server.Serve(ln)
	return mg, nil
}

// OnRequest sets a handler for incoming RPC requests.
func (mg *MockGateway) OnRequest(fn func(method string, params map[string]interface{}) (interface{}, error)) {
	mg.mu.Lock()
	mg.onReq = fn
	mg.mu.Unlock()
}

// Close shuts down the mock gateway.
func (mg *MockGateway) Close() {
	for _, c := range mg.conns {
		c.Close(websocket.StatusNormalClosure, "shutdown")
	}
	mg.server.Close()
	mg.listener.Close()
}

func (mg *MockGateway) handleWS(w http.ResponseWriter, r *http.Request) {
	conn, err := websocket.Accept(w, r, &websocket.AcceptOptions{
		OriginPatterns: []string{"*"},
	})
	if err != nil {
		return
	}
	mg.mu.Lock()
	mg.conns = append(mg.conns, conn)
	mg.mu.Unlock()

	ctx := r.Context()
	mg.readLoop(ctx, conn)
}

func (mg *MockGateway) readLoop(ctx context.Context, conn *websocket.Conn) {
	for {
		_, data, err := conn.Read(ctx)
		if err != nil {
			return
		}

		var frame struct {
			Type   string                 `json:"type"`
			ID     string                 `json:"id"`
			Method string                 `json:"method"`
			Params map[string]interface{} `json:"params"`
		}
		if err := json.Unmarshal(data, &frame); err != nil {
			continue
		}

		if frame.Type != "req" {
			continue
		}

		// Handle connect — send hello-ok
		if frame.Method == "connect" {
			mg.sendResponse(ctx, conn, frame.ID, true, FixtureHelloOkJSON())
			continue
		}

		// Custom handler
		mg.mu.Lock()
		handler := mg.onReq
		mg.mu.Unlock()

		if handler != nil {
			result, err := handler(frame.Method, frame.Params)
			if err != nil {
				mg.sendErrorResponse(ctx, conn, frame.ID, err.Error())
			} else {
				payload, _ := json.Marshal(result)
				mg.sendResponse(ctx, conn, frame.ID, true, payload)
			}
		} else {
			// Default: empty success
			mg.sendResponse(ctx, conn, frame.ID, true, json.RawMessage(`{}`))
		}
	}
}

func (mg *MockGateway) sendResponse(ctx context.Context, conn *websocket.Conn, id string, ok bool, payload json.RawMessage) {
	resp := map[string]interface{}{
		"type":    "res",
		"id":      id,
		"ok":      ok,
		"payload": json.RawMessage(payload),
	}
	data, _ := json.Marshal(resp)
	conn.Write(ctx, websocket.MessageText, data)
}

func (mg *MockGateway) sendErrorResponse(ctx context.Context, conn *websocket.Conn, id, msg string) {
	resp := map[string]interface{}{
		"type": "res",
		"id":   id,
		"ok":   false,
		"error": map[string]interface{}{
			"code":    "ERROR",
			"message": msg,
		},
	}
	data, _ := json.Marshal(resp)
	conn.Write(ctx, websocket.MessageText, data)
}

// SendEvent pushes an event to all connected clients.
func (mg *MockGateway) SendEvent(ctx context.Context, event string, payload interface{}) error {
	data, err := json.Marshal(payload)
	if err != nil {
		return err
	}
	ev := map[string]interface{}{
		"type":    "event",
		"event":   event,
		"payload": json.RawMessage(data),
	}
	msg, _ := json.Marshal(ev)

	mg.mu.Lock()
	conns := make([]*websocket.Conn, len(mg.conns))
	copy(conns, mg.conns)
	mg.mu.Unlock()

	for _, c := range conns {
		c.Write(ctx, websocket.MessageText, msg)
	}
	return nil
}
