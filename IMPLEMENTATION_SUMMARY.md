# OpenClaw Gateway Connection - Implementation Summary

## Overview

Successfully implemented remote gateway connectivity from the web UI to OpenClaw gateway running on minimac via Tailscale. The implementation ensures clean state management by clearing demo data on first connect and providing actionable error messages.

## Changes Made

### 1. Enhanced Query Parameter Bootstrap

**File**: `src/contexts/GatewaySettingsContext.tsx`

- Extended URL parameter support to include:
  - `gatewayUrl` - WebSocket URL (existing)
  - `token` - Auth token (existing)
  - `deviceToken` - Device pairing token (new)
  - `scopes` - Comma-separated permission scopes (new)

**Impact**: Enables fully configurable bootstrap via a single URL, no manual settings entry needed.

### 2. Demo Data Clearing on First Connect

**Files**:

- `src/openclaw/store.ts` - Added `clearDemoDataForRealConnection()` helper
- `src/hooks/useOpenClawClient.ts` - Implemented first-connect detection and clearing

**Changes**:

- Added `hasHydratedFromGatewayRef` to track if we've done initial hydration
- On first transition to `connected` status, clear all mock/demo arrays before calling `refreshAll()`
- Prevents mixing of mock data with real gateway data

**Cleared State**:

- `agents` → []
- `missions` → []
- `skills` → []
- `activities` → []
- `sessions` → []
- `chatBySession` → {}
- `nodes` → []
- `approvals` → []
- `selectedSessionKey` → undefined
- Metric counters → 0

### 3. Improved Error Handling

**File**: `src/hooks/useOpenClawClient.ts`

Enhanced `refreshAll()` catch block to:

- Parse error messages for specific issues
- Set descriptive `lastError` in connection info
- Show toast with actionable guidance

**Error Categories**:
| Error Pattern | User Message | Actionable Hint |
|--------------|--------------|-----------------|
| `unauthorized`, `token` | Authentication failed | Check your gateway token in Settings |
| `pairing` | Device pairing required | Run: openclaw devices list && openclaw devices approve |
| `timeout`, `timed out` | Gateway connection timeout | Check if gateway is running and reachable |
| `not connected` | Gateway not connected | Verify gateway URL and network connectivity |
| Other | Unable to fetch data | (generic fallback) |

### 4. Documentation

Created three comprehensive guides:

1. **GATEWAY_CONNECT.md**
   - Quick connect URL with pre-filled minimac gateway settings
   - Parameter reference table
   - Connection flow diagram
   - Troubleshooting section
   - Related files reference

2. **VALIDATION_GUIDE.md**
   - Step-by-step validation procedures
   - Prerequisites checklist
   - Expected results for each step
   - Browser DevTools inspection guide
   - Common issues and solutions
   - Success criteria checklist

3. **IMPLEMENTATION_SUMMARY.md** (this file)
   - Overview of all changes
   - Technical details
   - Testing instructions

## Bootstrap URL

```
http://localhost:8080/?gatewayUrl=wss%3A%2F%2Fminimac.tail7248b9.ts.net&token=540737c58554b691ff63197499a2f9ba4fd5e194d7c560ae
```

## Technical Details

### Protocol Flow

```
1. User opens bootstrap URL
   ↓
2. Query params parsed → settings saved to localStorage
   ↓
3. OpenClawClient initialized with settings
   ↓
4. WebSocket connects to wss://minimac.tail7248b9.ts.net
   ↓
5. Protocol v3 handshake:
   - Client sends connect request with device identity + signature
   - Gateway responds with hello-ok (or challenge for re-auth)
   ↓
6. Status transitions to 'connected'
   ↓
7. First connect: clearDemoDataForRealConnection() clears mock state
   ↓
8. refreshAll() fetches real data via RPC:
   - health → System status
   - system-presence → Active agents
   - sessions.list → All sessions
   - skills.list → Available skills
   - node.list → Connected nodes
   - exec.approvals.list → Pending approvals
   ↓
9. Subscribe to realtime events:
   - hello-ok, tick, health, presence
   - agent, chat, exec.approval.requested
   ↓
10. UI hydrated with real gateway state
```

### State Management

**Before Implementation**:

```typescript
// Store initialized with mock data
initialState = {
  agents: mockAgents, // 3 demo agents
  missions: mockTasks, // 12 demo tasks
  skills: mockSkills, // demo skills
  // ...
};

// refreshAll() merges with existing state
// Result: mock + real data mixed
```

**After Implementation**:

```typescript
// On first connect:
clearDemoDataForRealConnection(); // All arrays → []

// Then refreshAll() populates clean state
// Result: Only real gateway data
```

### Reconnection Behavior

**Exponential Backoff** (existing, unchanged):

- Base delay: 1000ms
- Max delay: 30000ms
- Multiplier: 2x
- Max attempts: 5

**State Preservation**:

- Demo data clearing only happens on **first** connect
- Reconnections preserve existing state
- `refreshAll()` refreshes data on each reconnect

## Files Modified

1. `src/contexts/GatewaySettingsContext.tsx`
   - Added deviceToken and scopes URL param support

2. `src/openclaw/store.ts`
   - Added `clearDemoDataForRealConnection()` function

3. `src/hooks/useOpenClawClient.ts`
   - Added `hasHydratedFromGatewayRef` for first-connect detection
   - Implemented demo data clearing before first `refreshAll()`
   - Enhanced error handling with actionable messages

## Files Created

1. `GATEWAY_CONNECT.md` - Connection guide
2. `VALIDATION_GUIDE.md` - Testing procedures
3. `IMPLEMENTATION_SUMMARY.md` - This document

## Testing Status

### Compilation ✅

- No TypeScript errors
- No linter errors
- Dev server starts successfully (208ms)

### Runtime Testing 🧪

User should follow `VALIDATION_GUIDE.md` to verify:

- [ ] Bootstrap URL loads and saves settings
- [ ] Handshake test passes
- [ ] Connection status shows "Online"
- [ ] Real data replaces demo data
- [ ] All panels populate (Skills, Sessions, Nodes, Approvals)
- [ ] Realtime events work
- [ ] Reconnection preserves state

## Known Limitations

1. **Token in URL**: Bootstrap URL includes token in plain text, which:
   - Appears in browser history
   - May appear in logs/analytics
   - Consider this acceptable for local dev workflow
   - For production, implement server-side auth or OAuth flow

2. **No Offline Queue**: Messages sent while disconnected are dropped
   - Could add message queuing in future enhancement

3. **No State Persistence**: Browser refresh resets to demo mode
   - localStorage only stores settings, not state
   - User must use bootstrap URL again or manually configure

## Future Enhancements

1. **Auto-connect on Load**
   - If settings exist in localStorage, auto-connect without demo mode
   - Add UI toggle: "Always connect on startup"

2. **Connection History**
   - Store recent gateway URLs for quick switching
   - "Remember me" checkbox for token persistence

3. **Offline Queue**
   - Queue outgoing messages while disconnected
   - Flush on reconnect with deduplication

4. **Health Monitoring Dashboard**
   - Latency metrics
   - Message rate graphs
   - Connection uptime stats

## Deployment Notes

### For Local Development (bigmac)

1. Use provided bootstrap URL
2. Follow VALIDATION_GUIDE.md

### For Production/Shared Environments

1. Create environment-specific bootstrap URLs
2. Consider OAuth/SSO instead of token-in-URL
3. Update GATEWAY_DEFAULTS in `config/gateway.ts` to production gateway
4. Add rate limiting for reconnection attempts

## Support

For issues:

1. Check `VALIDATION_GUIDE.md` troubleshooting section
2. Review browser console for errors
3. Check gateway logs: `~/.openclaw/logs/gateway.log` on minimac
4. Verify Tailscale connectivity: `tailscale status | grep minimac`
5. Test CLI connection: `openclaw agent -m "test"`
