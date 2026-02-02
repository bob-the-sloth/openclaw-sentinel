
# Add Toast Notifications for Gateway Connection Status Changes

Notify users in real-time when the gateway connection status changes (connected, disconnected, reconnecting) using toast notifications.

---

## Overview

Add automatic toast notifications that fire when the gateway connection transitions between states:

- **Connected**: "Gateway Connected" (success)
- **Disconnected**: "Gateway Disconnected" (warning) 
- **Reconnecting**: "Gateway Reconnecting..." (info)
- **Demo Mode Activated**: When connection fails and falls back to demo mode

---

## Implementation Approach

Modify the `handleConnectionChange` callback in `useOpenClawData.ts` to:

1. Track the previous connection status using a ref
2. Detect meaningful state transitions
3. Show appropriate toast notifications with icons and colors

---

## State Transitions to Notify

| From | To | Toast Message | Type |
|------|----|---------------|------|
| Any | `connected` | "Gateway Connected" | Success (green) |
| `connected` | `disconnected` | "Gateway Disconnected" | Warning (orange) |
| `connected` | `reconnecting` | "Reconnecting to Gateway..." | Info (blue) |
| `reconnecting` | `connected` | "Gateway Reconnected" | Success (green) |
| Any | `disconnected` (max attempts) | "Demo Mode Activated" | Info |

---

## Technical Implementation

### Update useOpenClawData.ts

```text
Changes:
1. Import useToast hook
2. Add a ref to track previous connection status
3. Modify handleConnectionChange to:
   - Compare current vs previous status
   - Show appropriate toast based on transition
   - Update the previous status ref
4. Debounce/filter rapid state changes to avoid toast spam
```

### Toast Content Design

| State | Icon | Title | Description |
|-------|------|-------|-------------|
| Connected | Wifi | Gateway Connected | Connected to OpenClaw Gateway |
| Disconnected | WifiOff | Gateway Disconnected | Switching to demo mode |
| Reconnecting | RefreshCw | Reconnecting... | Attempting to reconnect (2/5) |
| Demo Mode | Info | Demo Mode Active | Using simulated data |

---

## File Changes

| File | Changes |
|------|---------|
| `src/hooks/useOpenClawData.ts` | Add toast notifications on connection status changes |

---

## Implementation Details

### State Tracking Logic

```text
// Track previous status to detect transitions
const prevStatusRef = useRef<ConnectionStatus>('disconnected');

// In handleConnectionChange:
const prevStatus = prevStatusRef.current;
const newStatus = info.status;

// Only show toast on meaningful transitions
if (prevStatus !== newStatus) {
  // Show appropriate toast based on transition
  if (newStatus === 'connected') {
    toast({ title: "Gateway Connected", ... });
  } else if (newStatus === 'disconnected' && info.isDemoMode) {
    toast({ title: "Demo Mode Active", ... });
  } else if (newStatus === 'reconnecting') {
    toast({ title: "Reconnecting...", ... });
  }
  
  prevStatusRef.current = newStatus;
}
```

### Avoid Toast Spam

- Skip showing "connecting" state (too brief)
- Don't re-show the same status toast
- Limit reconnecting toasts (only show on first attempt)
- Use toast.dismiss() to replace previous connection toasts if needed

---

## Visual Mockup

```text
┌────────────────────────────────────────────┐
│ ✓ Gateway Connected                        │
│   Connected to OpenClaw Gateway            │
│   ws://127.0.0.1:18789                     │
└────────────────────────────────────────────┘

┌────────────────────────────────────────────┐
│ ⚠ Gateway Disconnected                     │
│   Switching to demo mode with simulated    │
│   data                                     │
└────────────────────────────────────────────┘

┌────────────────────────────────────────────┐
│ ↻ Reconnecting to Gateway...               │
│   Attempt 2 of 5                           │
└────────────────────────────────────────────┘

┌────────────────────────────────────────────┐
│ ℹ Demo Mode Active                         │
│   Unable to connect to gateway. Using      │
│   simulated data.                          │
└────────────────────────────────────────────┘
```

---

## Edge Cases Handled

1. **Initial load**: Don't show toast on first render (status starts as disconnected)
2. **Rapid reconnects**: Only show one reconnecting toast per reconnection cycle
3. **Browser offline**: Show specific "Network offline" message
4. **Successful reconnect**: Celebrate with "Gateway Reconnected" 
5. **Settings change**: When user changes gateway URL, show appropriate connection status

---

## Implementation Steps

1. Import `useToast` hook into `useOpenClawData.ts`
2. Add `prevStatusRef` to track previous connection status
3. Add `isInitialMount` ref to skip first render notification
4. Update `handleConnectionChange` with toast logic
5. Add descriptive messages with gateway URL context
