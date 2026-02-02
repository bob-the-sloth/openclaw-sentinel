

# Real-time WebSocket Connection to OpenClaw Gateway

Add a robust WebSocket connection to the OpenClaw Gateway (ws://127.0.0.1:18789) for live agent collaboration updates, replacing the current mock interval-based simulation.

---

## Overview

The current implementation uses `setInterval` to simulate real-time updates. This plan introduces:

1. **WebSocket Connection Manager** - A dedicated hook for managing the gateway connection lifecycle
2. **Automatic Reconnection** - Exponential backoff with configurable retry limits
3. **Live Event Processing** - Handle all RealtimeEvent types (agent, task, session, activity, system)
4. **Connection Status UI** - Real-time connection status in the header with visual feedback
5. **Fallback to Mock Data** - Graceful degradation when gateway is unavailable

---

## Architecture

```text
                                   ┌─────────────────────┐
                                   │   OpenClaw Gateway  │
                                   │ ws://127.0.0.1:18789│
                                   └──────────┬──────────┘
                                              │
                                    WebSocket Connection
                                              │
                                              ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        useGatewayConnection                         │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐                 │
│  │  Connect    │  │  Reconnect  │  │   Message   │                 │
│  │  Manager    │  │   Logic     │  │   Handler   │                 │
│  └─────────────┘  └─────────────┘  └─────────────┘                 │
│                              │                                      │
│                     Dispatch events to                              │
│                              ▼                                      │
│                    useOpenClawData                                  │
└─────────────────────────────────────────────────────────────────────┘
                              │
              ┌───────────────┼───────────────┐
              ▼               ▼               ▼
        ┌──────────┐   ┌──────────┐   ┌──────────┐
        │  Agents  │   │  Tasks   │   │ Activity │
        │  Update  │   │  Update  │   │  Update  │
        └──────────┘   └──────────┘   └──────────┘
```

---

## Implementation Details

### 1. New Hook: useGatewayConnection

A dedicated hook for WebSocket lifecycle management:

```text
src/hooks/useGatewayConnection.ts

State:
- socket: WebSocket | null
- connectionStatus: 'connecting' | 'connected' | 'disconnected' | 'reconnecting'
- reconnectAttempts: number
- lastError: string | null

Config:
- gatewayUrl: string (default: 'ws://127.0.0.1:18789')
- maxReconnectAttempts: number (default: 5)
- baseReconnectDelay: number (default: 1000ms)
- maxReconnectDelay: number (default: 30000ms)

Methods:
- connect(): void
- disconnect(): void
- send(message: object): void

Events exposed via callbacks:
- onAgentUpdate(agent: Agent): void
- onTaskUpdate(task: Task): void
- onSessionUpdate(session: Session): void
- onActivityEvent(activity: ActivityEvent): void
- onSystemStatus(status: SystemStatus): void
- onConnectionChange(status): void
```

### 2. WebSocket Message Protocol

Based on the existing RealtimeEvent type:

```text
Incoming message format:
{
  "type": "agent_update" | "task_update" | "session_update" | "activity" | "system_status",
  "payload": { ... },
  "timestamp": "2025-02-02T12:00:00Z"
}

Outgoing message format (for future bidirectional communication):
{
  "action": "subscribe" | "unsubscribe" | "ping",
  "channel": "agents" | "tasks" | "sessions" | "activities" | "system",
  "data": { ... }
}
```

### 3. Update useOpenClawData Hook

Integrate WebSocket events with existing state management:

```text
Changes to useOpenClawData.ts:

1. Accept optional gateway event handlers or use internal dispatch
2. Add methods for processing incoming real-time events:
   - handleAgentUpdate(agent): merge or update agent in state
   - handleTaskUpdate(task): merge or update task in state
   - handleActivityEvent(activity): prepend to activities array
   - handleSystemStatusUpdate(status): update systemStatus

3. Keep mock simulation as fallback when gateway is disconnected
4. Expose connection status for UI consumption
```

### 4. Connection Status UI Enhancement

Update MetricsHeader to show detailed connection status:

```text
Connection States Visual:
- Connecting:   🔄 Spinner + "Connecting..."  (yellow)
- Connected:    ✓ Wifi icon + "Online"       (green)
- Reconnecting: 🔄 Spinner + "Reconnecting (2/5)" (orange)
- Disconnected: ✗ WifiOff + "Offline"        (red)

Add tooltip with additional details:
- Gateway URL
- Last successful connection
- Reconnect attempt count
```

### 5. Connection Configuration

Add a configuration context or constants:

```text
src/config/gateway.ts

export const GATEWAY_CONFIG = {
  url: 'ws://127.0.0.1:18789',
  reconnect: {
    maxAttempts: 5,
    baseDelay: 1000,
    maxDelay: 30000,
    backoffMultiplier: 2,
  },
  heartbeat: {
    interval: 30000,
    timeout: 5000,
  },
};
```

---

## File Changes Summary

### New Files

| File | Description |
|------|-------------|
| `src/hooks/useGatewayConnection.ts` | WebSocket connection lifecycle hook |
| `src/config/gateway.ts` | Gateway configuration constants |

### Modified Files

| File | Changes |
|------|---------|
| `src/hooks/useOpenClawData.ts` | Integrate WebSocket events, add event handlers |
| `src/components/dashboard/MetricsHeader.tsx` | Enhanced connection status with tooltip |
| `src/types/openclaw.ts` | Add WebSocket message types if needed |

---

## Technical Implementation

### useGatewayConnection Hook

```text
Key Logic:

1. Connection Lifecycle:
   - Create WebSocket on mount or manual connect()
   - Set up event listeners (open, close, error, message)
   - Parse JSON messages and validate against RealtimeEvent type
   - Route to appropriate callback based on event type

2. Reconnection Strategy:
   - On close/error: calculate delay using exponential backoff
   - delay = min(baseDelay * 2^attempts, maxDelay)
   - Track attempts, reset on successful connection
   - Stop after maxAttempts, set status to disconnected

3. Heartbeat/Keep-alive:
   - Send ping every 30 seconds
   - Expect pong within 5 seconds
   - Close and reconnect on timeout

4. Cleanup:
   - Cancel pending reconnect timers
   - Close socket on unmount
```

### Event Processing in useOpenClawData

```text
Integration Pattern:

const { connectionStatus, ... } = useGatewayConnection({
  onAgentUpdate: (agent) => {
    setState(prev => ({
      ...prev,
      agents: prev.agents.map(a => 
        a.id === agent.id ? { ...a, ...agent } : a
      ),
    }));
  },
  onTaskUpdate: (task) => {
    setState(prev => ({
      ...prev,
      tasks: prev.tasks.map(t =>
        t.id === task.id ? { ...t, ...task } : t
      ),
    }));
  },
  onActivityEvent: (activity) => {
    setState(prev => ({
      ...prev,
      activities: [activity, ...prev.activities].slice(0, 50),
    }));
  },
  // ... other handlers
});
```

---

## Fallback Behavior

When the gateway is unavailable:

1. **Initial Load**: Use mock data from `mockData.ts`
2. **Simulation Mode**: Keep existing interval-based simulation active when disconnected
3. **Visual Indicator**: Show "Offline (Demo Mode)" in header
4. **Automatic Retry**: Continue attempting reconnection in background

---

## Connection Status Component

```text
┌─────────────────────────────────────────────────┐
│  [Status Indicator]                             │
│  ┌─────────────────────────────────────────┐    │
│  │ ● Connecting...                         │    │
│  │   Gateway: ws://127.0.0.1:18789         │    │
│  └─────────────────────────────────────────┘    │
│                                                 │
│  [On Hover Tooltip]                             │
│  ┌─────────────────────────────────────────┐    │
│  │ OpenClaw Gateway                        │    │
│  │ Status: Connected                       │    │
│  │ URL: ws://127.0.0.1:18789               │    │
│  │ Connected: 2 minutes ago                │    │
│  │ Messages received: 47                   │    │
│  └─────────────────────────────────────────┘    │
└─────────────────────────────────────────────────┘
```

---

## Implementation Steps

1. **Create gateway configuration file** with URL and reconnection settings
2. **Build useGatewayConnection hook** with full lifecycle management
3. **Add WebSocket message types** to openclaw.ts for outgoing messages
4. **Integrate hook into useOpenClawData** with event dispatch to state
5. **Update MetricsHeader** with enhanced connection status and tooltip
6. **Add demo mode indicator** when gateway is unavailable
7. **Test reconnection scenarios** (disconnect, reconnect, max attempts)
8. **Verify event processing** for all RealtimeEvent types

---

## Error Handling

| Scenario | Behavior |
|----------|----------|
| Connection refused | Start reconnection with backoff |
| Invalid message format | Log warning, ignore message |
| Parse error | Log error, continue listening |
| Max reconnects reached | Stay disconnected, show "Demo Mode" |
| Network offline | Detect via navigator.onLine, pause reconnects |

---

## Future Enhancements

- **Bidirectional Communication**: Send task updates back to gateway
- **Channel Subscriptions**: Subscribe to specific agents/tasks
- **Optimistic Updates**: Local state update + server confirmation
- **Message Queuing**: Queue outgoing messages when disconnected
- **Multiple Gateways**: Support for failover to backup gateways

