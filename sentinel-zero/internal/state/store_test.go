package state

import (
	"sync"
	"testing"
	"time"
)

func TestHub_SnapshotInitialState(t *testing.T) {
	hub := NewHub()
	snap := hub.Snapshot()
	if snap == nil {
		t.Fatal("Snapshot should not be nil")
	}
	if len(snap.Agents) != 0 {
		t.Errorf("Agents = %d, want 0", len(snap.Agents))
	}
	if snap.Connection != StatusDisconnected {
		t.Errorf("Connection = %q, want %q", snap.Connection, StatusDisconnected)
	}
}

func TestHub_UpdateAndSnapshot(t *testing.T) {
	hub := NewHub()
	hub.Update(EventAgentsUpdated, "", func(s *AppState) {
		s.Agents = append(s.Agents, Agent{ID: "a1", Name: "Alpha"})
	})

	snap := hub.Snapshot()
	if len(snap.Agents) != 1 {
		t.Fatalf("Agents = %d, want 1", len(snap.Agents))
	}
	if snap.Agents[0].ID != "a1" {
		t.Errorf("Agent ID = %q, want %q", snap.Agents[0].ID, "a1")
	}
}

func TestHub_CopyOnWrite(t *testing.T) {
	hub := NewHub()
	hub.Update(EventAgentsUpdated, "", func(s *AppState) {
		s.Agents = append(s.Agents, Agent{ID: "a1"})
	})

	snap1 := hub.Snapshot()

	// Mutate state
	hub.Update(EventAgentsUpdated, "", func(s *AppState) {
		s.Agents = append(s.Agents, Agent{ID: "a2"})
	})

	snap2 := hub.Snapshot()

	// snap1 should be unchanged (copy-on-write)
	if len(snap1.Agents) != 1 {
		t.Errorf("snap1.Agents = %d, want 1 (snapshot should be immutable)", len(snap1.Agents))
	}
	if len(snap2.Agents) != 2 {
		t.Errorf("snap2.Agents = %d, want 2", len(snap2.Agents))
	}
}

func TestHub_SubscribeReceivesEvents(t *testing.T) {
	hub := NewHub()
	sub := hub.Subscribe(nil)
	defer hub.Unsubscribe(sub)

	hub.Update(EventAgentsUpdated, "a1", func(s *AppState) {
		s.Agents = append(s.Agents, Agent{ID: "a1"})
	})

	select {
	case ev := <-sub.C:
		if ev.Type != EventAgentsUpdated {
			t.Errorf("event type = %q, want %q", ev.Type, EventAgentsUpdated)
		}
		if ev.Key != "a1" {
			t.Errorf("event key = %q, want %q", ev.Key, "a1")
		}
	case <-time.After(time.Second):
		t.Error("subscriber did not receive event within 1s")
	}
}

func TestHub_SubscribeWithFilter(t *testing.T) {
	hub := NewHub()

	// Only listen for agent events
	sub := hub.Subscribe(func(et EventType) bool {
		return et == EventAgentsUpdated
	})
	defer hub.Unsubscribe(sub)

	// Publish a non-matching event
	hub.Update(EventLogsUpdated, "", func(s *AppState) {
		s.Logs = append(s.Logs, LogEntry{Message: "test"})
	})

	// Publish a matching event
	hub.Update(EventAgentsUpdated, "", func(s *AppState) {
		s.Agents = append(s.Agents, Agent{ID: "a1"})
	})

	select {
	case ev := <-sub.C:
		if ev.Type != EventAgentsUpdated {
			t.Errorf("expected agents event, got %q", ev.Type)
		}
	case <-time.After(time.Second):
		t.Error("filtered subscriber did not receive matching event")
	}
}

func TestHub_UnsubscribeClosesChannel(t *testing.T) {
	hub := NewHub()
	sub := hub.Subscribe(nil)
	hub.Unsubscribe(sub)

	// Channel should be closed
	_, ok := <-sub.C
	if ok {
		t.Error("channel should be closed after Unsubscribe")
	}
}

func TestHub_ConcurrentAccess(t *testing.T) {
	hub := NewHub()
	sub := hub.Subscribe(nil)
	defer hub.Unsubscribe(sub)

	var wg sync.WaitGroup
	const n = 100

	// Concurrent writers
	for i := 0; i < n; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			hub.Update(EventAgentsUpdated, "", func(s *AppState) {
				s.Agents = append(s.Agents, Agent{ID: "a"})
			})
		}()
	}

	// Concurrent readers
	for i := 0; i < n; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			snap := hub.Snapshot()
			_ = len(snap.Agents)
		}()
	}

	wg.Wait()

	snap := hub.Snapshot()
	if len(snap.Agents) != n {
		t.Errorf("Agents = %d, want %d", len(snap.Agents), n)
	}
}

func TestHub_SlowConsumerDropsEvents(t *testing.T) {
	hub := NewHub()
	sub := hub.Subscribe(nil)
	defer hub.Unsubscribe(sub)

	// Overflow the 64-event buffer — should not block
	for i := 0; i < 200; i++ {
		hub.Update(EventLogsUpdated, "", func(s *AppState) {
			s.Logs = append(s.Logs, LogEntry{Message: "log"})
		})
	}

	// Drain what we can
	count := 0
	for {
		select {
		case <-sub.C:
			count++
		default:
			goto done
		}
	}
done:
	if count > 64 {
		t.Errorf("received %d events, expected at most 64 (buffer size)", count)
	}
}

func TestCopySlice(t *testing.T) {
	src := []Agent{{ID: "a"}, {ID: "b"}}
	dst := copySlice(src)
	if len(dst) != 2 {
		t.Fatalf("len = %d, want 2", len(dst))
	}

	// Mutate copy — original should be unaffected
	dst[0].ID = "x"
	if src[0].ID != "a" {
		t.Error("mutating copy affected original")
	}
}

func TestCopySlice_Nil(t *testing.T) {
	var src []Agent
	dst := copySlice(src)
	if dst != nil {
		t.Error("copy of nil slice should be nil")
	}
}

func TestCopyMap(t *testing.T) {
	src := map[string][]ChatMessage{
		"s1": {{ID: "m1"}},
	}
	dst := copyMap(src)
	dst["s1"][0].ID = "modified"
	if src["s1"][0].ID != "m1" {
		t.Error("mutating copy affected original map")
	}
}
