package stream

import (
	"bytes"
	"context"
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/openclaw/sentinel-zero/internal/state"
)

func TestRun_EmitsInitialSnapshot(t *testing.T) {
	hub := state.NewHub()
	hub.Update(state.EventAgentsUpdated, "", func(s *state.AppState) {
		s.Agents = append(s.Agents, state.Agent{ID: "a1", Name: "Alpha"})
	})

	ctx, cancel := context.WithCancel(context.Background())
	var buf bytes.Buffer

	done := make(chan error)
	go func() {
		done <- Run(ctx, hub, &buf)
	}()

	// Give it a moment to emit the initial snapshot
	time.Sleep(50 * time.Millisecond)
	cancel()
	<-done

	lines := strings.Split(strings.TrimSpace(buf.String()), "\n")
	if len(lines) < 1 {
		t.Fatal("expected at least one line (initial snapshot)")
	}

	var env envelope
	if err := json.Unmarshal([]byte(lines[0]), &env); err != nil {
		t.Fatalf("JSON decode error: %v", err)
	}
	if env.Event != "snapshot" {
		t.Errorf("first event = %q, want %q", env.Event, "snapshot")
	}
	if env.State == nil {
		t.Fatal("State should not be nil")
	}
	if len(env.State.Agents) != 1 {
		t.Errorf("Agents = %d, want 1", len(env.State.Agents))
	}
}

func TestRun_EmitsOnHubUpdate(t *testing.T) {
	hub := state.NewHub()

	ctx, cancel := context.WithCancel(context.Background())
	var buf bytes.Buffer

	done := make(chan error)
	go func() {
		done <- Run(ctx, hub, &buf)
	}()

	// Wait for subscriber to register, then push an event
	time.Sleep(50 * time.Millisecond)
	hub.Update(state.EventLogsUpdated, "test", func(s *state.AppState) {
		s.Logs = append(s.Logs, state.LogEntry{Level: "info", Message: "hello"})
	})

	time.Sleep(50 * time.Millisecond)
	cancel()
	<-done

	lines := strings.Split(strings.TrimSpace(buf.String()), "\n")
	if len(lines) < 2 {
		t.Fatalf("expected at least 2 lines (snapshot + event), got %d", len(lines))
	}

	var env envelope
	if err := json.Unmarshal([]byte(lines[1]), &env); err != nil {
		t.Fatalf("JSON decode error: %v", err)
	}
	if env.Event != "logs" {
		t.Errorf("event = %q, want %q", env.Event, "logs")
	}
	if env.Key != "test" {
		t.Errorf("key = %q, want %q", env.Key, "test")
	}
}
