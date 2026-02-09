// Package stream provides a JSON-lines writer for piping state events to stdout.
package stream

import (
	"context"
	"encoding/json"
	"io"
	"time"

	"github.com/openclaw/sentinel-zero/internal/state"
)

// Run subscribes to the hub and writes JSON lines to w for each state change.
// It blocks until ctx is cancelled.
func Run(ctx context.Context, hub *state.Hub, w io.Writer) error {
	sub := hub.Subscribe(nil) // receive all events
	defer hub.Unsubscribe(sub)

	enc := json.NewEncoder(w)

	// Emit initial snapshot
	snap := hub.Snapshot()
	enc.Encode(snapshotEnvelope("snapshot", snap))

	for {
		select {
		case ev, ok := <-sub.C:
			if !ok {
				return nil
			}
			snap := hub.Snapshot()
			enc.Encode(eventEnvelope(ev, snap))
		case <-ctx.Done():
			return ctx.Err()
		}
	}
}

type envelope struct {
	Time  string          `json:"time"`
	Event string          `json:"event"`
	Key   string          `json:"key,omitempty"`
	State *state.AppState `json:"state"`
}

func snapshotEnvelope(event string, snap *state.AppState) envelope {
	return envelope{
		Time:  time.Now().UTC().Format(time.RFC3339),
		Event: event,
		State: snap,
	}
}

func eventEnvelope(ev state.StateEvent, snap *state.AppState) envelope {
	return envelope{
		Time:  time.Now().UTC().Format(time.RFC3339),
		Event: string(ev.Type),
		Key:   ev.Key,
		State: snap,
	}
}
