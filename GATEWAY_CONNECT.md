# Gateway Connection Guide

## Quick Connect URL

Use this URL to connect the web UI to your remote gateway on clawbob:

```
http://localhost:8080/?gatewayUrl=wss%3A%2F%2Fclawbob.tail7248b9.ts.net&token=57d7c9637bb667c84dd86eb309d79e9c6241d27ab7ab7c43
```

## URL Parameters

The web UI supports the following query parameters for bootstrap configuration:

| Parameter     | Description                       | Example                                           |
| ------------- | --------------------------------- | ------------------------------------------------- |
| `gatewayUrl`  | WebSocket URL (URL-encoded)       | `wss%3A%2F%2Fclawbob.tail7248b9.ts.net`           |
| `token`       | Gateway auth token                | `57d7c963...`                                     |
| `deviceToken` | Device pairing token (optional)   | `abc123...`                                       |
| `scopes`      | Comma-separated scopes (optional) | `operator.read,operator.write,operator.approvals` |

## Connection Flow

1. **Bootstrap**: Open the URL with query params → Settings saved to localStorage
2. **Handshake**: Click Settings gear → Test → Protocol v3 handshake with device identity
3. **Hydration**: On first connect, UI clears demo data and fetches real state via RPC:
   - `health` → System status
   - `agents.list` → Configured agents
   - `sessions.list` → All sessions
   - `skills.status` (fallback `skills.list`) → Available skills
   - `node.list` → Connected nodes
   - `exec.approvals.list` (fallback `exec.approvals.get`) → Pending approvals when supported
4. **Realtime**: Subscribe to events (`hello-ok`, `agent`, `chat`, `presence`, `health`, `exec.approval.requested`)

## Browser Origin Allowlist

Ensure the gateway allows both common dev origins:

- `http://localhost:8080`
- `http://127.0.0.1:8080`

Gateway config key: `gateway.controlUi.allowedOrigins`.

## Testing Connection

After opening the bootstrap URL:

1. Open browser DevTools → Network → WS tab
2. Click the Settings gear icon (top right)
3. Click **Test** button
4. Look for:
   - Green checkmark = Handshake succeeded
   - Connection status in MetricsHeader shows "Online"
   - Agent/Task counts update from gateway
   - Skills/Sessions/Nodes panels populate

## Troubleshooting

### "Connection failed" / "Handshake timeout"

- Verify Tailscale is connected: `tailscale status | grep clawbob`
- Check gateway is running on clawbob: `openclaw gateway status`
- Ping the gateway: `ping clawbob.tail7248b9.ts.net`

### "Pairing required"

- Run on clawbob: `openclaw devices list`
- Approve device: `openclaw devices approve <requestId>`

### Token mismatch

- Token in URL must match `~/.openclaw/openclaw.json` → `gateway.remote.token` on bigmac
- And match `gateway.auth.token` on clawbob

## Protocol Reference

**Official Documentation**: https://docs.clawd.bot/gateway/protocol

**Key Constants** (from protocol v3):

- `client.id`: `"cli"` (for operator/UI clients)
- `client.mode`: `"operator"` (matches role)
- `minProtocol`/`maxProtocol`: `3`
- `role`: `"operator"`

## Related Files

- Config source: `~/.openclaw/openclaw.json` (client config)
- Web UI settings: Browser localStorage key `openclaw.control.settings.v1` (migrates from `openclaw-gateway-settings`)
- Context provider: `src/contexts/GatewaySettingsContext.tsx`
- Client implementation: `src/openclaw/client.ts`
- Protocol definitions: `src/openclaw/protocol.ts`
