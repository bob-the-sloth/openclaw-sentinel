package web

import (
	"context"
	"net/http"
	"time"

	"nhooyr.io/websocket"
)

const debounceInterval = 50 * time.Millisecond

// handleWebSocket upgrades the connection and streams HTML fragments.
func (s *Server) handleWebSocket(w http.ResponseWriter, r *http.Request) {
	conn, err := websocket.Accept(w, r, &websocket.AcceptOptions{
		OriginPatterns: []string{"*"},
	})
	if err != nil {
		s.log.Error("ws accept error", "error", err)
		return
	}
	defer conn.Close(websocket.StatusNormalClosure, "bye")

	ctx := r.Context()
	sub := s.hub.Subscribe(nil)
	defer s.hub.Unsubscribe(sub)

	activeTab := "overview"

	// Read loop — handles tab switches from client
	go func() {
		for {
			_, msg, err := conn.Read(ctx)
			if err != nil {
				return
			}
			// HTMX WS sends tab switch messages
			tab := string(msg)
			if tab != "" {
				activeTab = tab
			}
		}
	}()

	// Write loop with debouncing
	timer := time.NewTimer(debounceInterval)
	defer timer.Stop()

	pending := false

	for {
		select {
		case _, ok := <-sub.C:
			if !ok {
				return
			}
			if !pending {
				pending = true
				timer.Reset(debounceInterval)
			}

		case <-timer.C:
			if !pending {
				continue
			}
			pending = false

			// Render and send fragments
			html, err := s.renderStateFragments(activeTab)
			if err != nil {
				s.log.Error("fragment render error", "error", err)
				continue
			}
			if html == "" {
				continue
			}

			writeCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
			err = conn.Write(writeCtx, websocket.MessageText, []byte(html))
			cancel()
			if err != nil {
				return
			}

		case <-ctx.Done():
			return
		}
	}
}
