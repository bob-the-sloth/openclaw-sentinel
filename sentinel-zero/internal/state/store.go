package state

import (
	"sync"
)

// EventType identifies what changed.
type EventType string

const (
	EventAgentsUpdated    EventType = "agents"
	EventMissionsUpdated  EventType = "missions"
	EventSkillsUpdated    EventType = "skills"
	EventSessionsUpdated  EventType = "sessions"
	EventNodesUpdated     EventType = "nodes"
	EventApprovalsUpdated EventType = "approvals"
	EventChatUpdated      EventType = "chat"
	EventLogsUpdated      EventType = "logs"
	EventSystemUpdated    EventType = "system"
	EventConnectionChange EventType = "connection"
	EventFullRefresh      EventType = "refresh"
)

// StateEvent carries a change notification to subscribers.
type StateEvent struct {
	Type EventType
	// Key provides context: session key for chat, agent ID for agent, etc.
	Key string
}

// Subscriber receives state events on a channel.
type Subscriber struct {
	C      <-chan StateEvent
	ch     chan StateEvent
	filter func(EventType) bool
}

// Hub is the central state broker. It holds an immutable AppState snapshot
// and fans out change events to subscribers (TUI, Web, JSON stream).
type Hub struct {
	mu          sync.RWMutex
	state       *AppState
	subscribers []*Subscriber
}

// NewHub creates a Hub with a fresh empty state.
func NewHub() *Hub {
	return &Hub{
		state: NewAppState(),
	}
}

// Snapshot returns the current immutable state. Safe for concurrent reads.
func (h *Hub) Snapshot() *AppState {
	h.mu.RLock()
	defer h.mu.RUnlock()
	return h.state
}

// Update applies a mutation function, swaps the state pointer, and publishes events.
// The mutator receives a mutable copy of the current state. After it returns,
// the copy becomes the new immutable snapshot.
func (h *Hub) Update(eventType EventType, key string, mutate func(s *AppState)) {
	h.mu.Lock()
	// Copy-on-write: shallow copy the state
	next := *h.state
	// Deep-copy slices/maps to avoid aliasing
	next.Agents = copySlice(h.state.Agents)
	next.Missions = copySlice(h.state.Missions)
	next.Skills = copySlice(h.state.Skills)
	next.Sessions = copySlice(h.state.Sessions)
	next.Nodes = copySlice(h.state.Nodes)
	next.Approvals = copySlice(h.state.Approvals)
	next.Logs = copySlice(h.state.Logs)
	next.Chat = copyMap(h.state.Chat)
	next.Scopes = copySlice(h.state.Scopes)

	mutate(&next)
	h.state = &next
	subs := make([]*Subscriber, len(h.subscribers))
	copy(subs, h.subscribers)
	h.mu.Unlock()

	// Non-blocking publish to all subscribers
	ev := StateEvent{Type: eventType, Key: key}
	for _, sub := range subs {
		if sub.filter != nil && !sub.filter(eventType) {
			continue
		}
		select {
		case sub.ch <- ev:
		default:
			// Slow consumer — drop event
		}
	}
}

// Subscribe creates a new subscriber. filter may be nil to receive all events.
// The returned channel is buffered (64 events) to absorb bursts.
func (h *Hub) Subscribe(filter func(EventType) bool) *Subscriber {
	ch := make(chan StateEvent, 64)
	sub := &Subscriber{C: ch, ch: ch, filter: filter}
	h.mu.Lock()
	h.subscribers = append(h.subscribers, sub)
	h.mu.Unlock()
	return sub
}

// Unsubscribe removes a subscriber and closes its channel.
func (h *Hub) Unsubscribe(sub *Subscriber) {
	h.mu.Lock()
	for i, s := range h.subscribers {
		if s == sub {
			h.subscribers = append(h.subscribers[:i], h.subscribers[i+1:]...)
			break
		}
	}
	h.mu.Unlock()
	close(sub.ch)
}

// copySlice makes a shallow copy of a slice.
func copySlice[T any](src []T) []T {
	if src == nil {
		return nil
	}
	dst := make([]T, len(src))
	copy(dst, src)
	return dst
}

// copyMap makes a shallow copy of a map with slice values.
func copyMap[K comparable, V any](src map[K][]V) map[K][]V {
	if src == nil {
		return make(map[K][]V)
	}
	dst := make(map[K][]V, len(src))
	for k, v := range src {
		dst[k] = copySlice(v)
	}
	return dst
}
