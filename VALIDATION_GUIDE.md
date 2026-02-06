# OpenClaw Gateway Connection - Validation Guide

## Prerequisites

1. **Gateway Running**: Ensure OpenClaw gateway is running on clawbob

   ```bash
   # On clawbob (or via SSH/VNC)
   openclaw gateway status
   # Should show: Running
   ```

2. **Tailscale Connected**: Verify Tailscale connection from bigmac

   ```bash
   tailscale status | grep clawbob
   ping clawbob.tail7248b9.ts.net
   ```

3. **Dev Server Running**: Start the web UI dev server

   ```bash
   cd ~/projects/personal/openclaw-sentinel
   npm run dev
   # Should be at http://localhost:8080
   ```

4. **Gateway Allowed Origins**: Include both browser origins in `gateway.controlUi.allowedOrigins`
   - `http://localhost:8080`
   - `http://127.0.0.1:8080`

## Step-by-Step Validation

### 1. Bootstrap Connection Settings

Open this URL to configure gateway settings via query params:

```
http://localhost:8080/?gatewayUrl=wss%3A%2F%2Fclawbob.tail7248b9.ts.net&token=57d7c9637bb667c84dd86eb309d79e9c6241d27ab7ab7c43
```

**Expected Result**:

- Settings saved to localStorage (`openclaw.control.settings.v1`, migrates from `openclaw-gateway-settings`)
- UI loads (may show demo data initially)

### 2. Test Handshake

1. Click the **Settings gear icon** (top right, next to theme toggle)
2. In the dialog, verify:
   - Gateway URL: `wss://clawbob.tail7248b9.ts.net`
   - Auth Token: `57d7c963...` (visible)
3. Click **Test** button

**Expected Result**:

- Button shows spinning loader
- After 2-5 seconds: Green checkmark ✓
- Toast notification: "Handshake successful - Connected and authenticated to wss://clawbob.tail7248b9.ts.net"
- Test status shows green text

**If it fails**:

- Red X appears
- Error message shows specific issue:
  - "Connection failed" → Check Tailscale/network
  - "Handshake timeout" → Gateway may not be responding
  - "Pairing required" → Need to approve device on clawbob
  - "Authentication failed" → Token mismatch

### 3. Verify Real-Time Connection

After successful handshake, the UI should automatically connect.

**Check MetricsHeader** (top bar):

- Connection indicator should show: **"Online"** with green dot
- Agent count should reflect actual agents (not demo data "3")
- Task count should reflect actual tasks from gateway

**Hover over connection status**:

- Tooltip shows gateway URL
- "Pairing: Paired" (if device approved)
- "Last connected: X seconds ago"
- "Messages received: N" (increments over time)

### 4. Validate Data Hydration

Click through each tab and verify panels populate from gateway:

#### Skills Tab

- Should show actual skills from `skills.status` RPC (or fallback `skills.list`)
- Enable/disable toggle should work
- Categories should match gateway skills
- **Not demo data**: Look for OpenClaw-specific skills

#### Chat Tab

- Sessions list on left should populate from `sessions.list`
- Click a session → chat history loads via `chat.history`
- Send a message → appears in transcript
- Real-time messages arrive via `chat` events

#### Sessions Tab

- Shows all active/idle/closed sessions
- Origin (cli/api/web) displayed
- Token count, timestamps accurate
- Click session → loads transcript

#### Nodes Tab

- Shows connected nodes from `node.list`
- Node ID, name, pairing status visible
- Caps/capabilities displayed

#### Approvals Tab

- Shows pending execution approvals from `exec.approvals.list` (or fallback `exec.approvals.get` when available)
- Approve/Deny buttons functional
- Resolving approval removes it from list
- If list methods are unavailable, UI shows: "Pending approvals list unsupported by this gateway version; showing event-driven approvals only."

#### Activity Feed (right sidebar)

- Real-time events appear as they occur
- Chat messages logged
- Agent status changes logged
- System events timestamped

### 5. Verify Event Subscriptions

Open **Browser DevTools** → **Network** → **WS** tab:

1. Find WebSocket connection to `clawbob.tail7248b9.ts.net`
2. Click it → **Messages** tab
3. Should see:
   - **Outgoing**: `{"type":"req","id":"...","method":"connect",...}`
   - **Incoming**: `{"type":"event","event":"hello-ok",...}`
   - **Ongoing**: Regular `tick`, `health`, `presence` events
   - **Real-time**: `agent`, `chat` events as they occur

### 6. Test Reconnection Logic

**Disconnect and reconnect**:

1. On clawbob: `openclaw gateway stop`
2. Watch UI connection status → "Reconnecting (1/5)"
3. Wait ~2-5 seconds (exponential backoff)
4. On clawbob: `openclaw gateway start`
5. UI should reconnect automatically
6. Connection status → "Online" again
7. Data should re-hydrate via `refreshAll()`

**Expected Behavior**:

- No duplicate data from mock state
- Only real gateway data shown
- Toast: "Gateway Reconnected"

## Common Issues & Solutions

### Issue: "Demo Mode Active" Toast

**Cause**: Can't reach gateway
**Solution**:

- Verify URL and token in Settings
- Check Tailscale connectivity
- Ensure gateway is running on clawbob

### Issue: "Pairing required" Error

**Cause**: Device not approved on gateway
**Solution**:

```bash
# On clawbob
openclaw devices list
# Find the requestId for bigmac device
openclaw devices approve <requestId>
```

### Issue: Mixed Demo + Real Data

**Cause**: Hydration happened before clearing demo data
**Solution**: This should be fixed by the implementation. If you still see it:

- Clear localStorage: `localStorage.clear()` in browser console
- Refresh page
- Reconnect with bootstrap URL

### Issue: WebSocket Connection Closed Immediately

**Cause**: Token mismatch between bigmac and clawbob
**Solution**:

```bash
# Verify tokens match
# On bigmac:
cat ~/.openclaw/openclaw.json | grep "gateway.remote.token"
# On clawbob:
cat ~/.openclaw/openclaw.json | grep "gateway.auth.token"
# They should be identical
```

## Success Criteria

✅ All checks passed when:

- [ ] Bootstrap URL loads without errors
- [ ] Handshake test shows green checkmark
- [ ] Connection status shows "Online"
- [ ] Agent/Task counts reflect real gateway data (not demo "3/12")
- [ ] Skills panel shows actual skills from gateway
- [ ] Sessions panel populates and loads chat history
- [ ] Nodes panel shows connected devices
- [ ] Activity feed shows real-time events
- [ ] WebSocket Messages tab shows bidirectional traffic
- [ ] Reconnection works after gateway restart
- [ ] No linter errors in DevTools console

## Debugging Commands

```bash
# Check gateway logs (clawbob)
tail -f ~/.openclaw/logs/gateway.log

# Test gateway reachability (bigmac)
openclaw gateway probe

# Full status check (bigmac)
openclaw status

# End-to-end test via CLI (bigmac)
openclaw agent -m "Test from bigmac" --session-id validation-test
```

## Next Steps After Validation

If validation passes:

1. Consider removing or reducing mock data in `mockData.ts`
2. Update README with bootstrap URL workflow
3. Add environment variables for default gateway URL (optional)
4. Deploy to production/staging environment
