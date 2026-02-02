

# Add Gateway Settings Panel

Create a settings panel to configure the gateway URL and connection parameters with real-time updates and persistence via localStorage.

---

## Overview

Add a settings dialog accessible from the header that allows users to:

1. **Configure Gateway URL** - Change the WebSocket endpoint
2. **Adjust Reconnection Settings** - Max attempts, delays, backoff multiplier
3. **Configure Heartbeat** - Interval and timeout settings
4. **Reset to Defaults** - One-click restore of default values
5. **Test Connection** - Validate the configured URL before saving

---

## Architecture

```text
┌─────────────────────────────────────────────────────────┐
│                     MetricsHeader                       │
│  ┌────────────┐  ┌────────────┐  ┌──────────────────┐  │
│  │   Theme    │  │  Settings  │  │ Connection Status│  │
│  │   Toggle   │  │   Button   │  │    Indicator     │  │
│  └────────────┘  └────────────┘  └──────────────────┘  │
└─────────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────┐
│                   SettingsDialog                        │
│  ┌─────────────────────────────────────────────────┐   │
│  │ Gateway URL: [ws://127.0.0.1:18789    ] [Test]  │   │
│  ├─────────────────────────────────────────────────┤   │
│  │ Reconnection Settings                           │   │
│  │   Max Attempts: [5]                             │   │
│  │   Base Delay:   [1000] ms                       │   │
│  │   Max Delay:    [30000] ms                      │   │
│  │   Backoff:      [2] x                           │   │
│  ├─────────────────────────────────────────────────┤   │
│  │ Heartbeat Settings                              │   │
│  │   Interval: [30000] ms                          │   │
│  │   Timeout:  [5000] ms                           │   │
│  ├─────────────────────────────────────────────────┤   │
│  │        [Reset Defaults]    [Cancel] [Save]      │   │
│  └─────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────┘
```

---

## Implementation Details

### 1. Gateway Settings Context & Hook

Create a React context to manage gateway configuration with localStorage persistence:

```text
src/contexts/GatewaySettingsContext.tsx

Interface GatewaySettings:
- url: string
- reconnect: { maxAttempts, baseDelay, maxDelay, backoffMultiplier }
- heartbeat: { interval, timeout }

Context provides:
- settings: GatewaySettings (current config)
- updateSettings: (partial) => void
- resetToDefaults: () => void
- isModified: boolean (differs from defaults)

Persistence:
- Load from localStorage on mount
- Save to localStorage on change
- Key: 'openclaw-gateway-settings'
```

### 2. Update Gateway Configuration

Modify the config to support dynamic settings:

```text
src/config/gateway.ts changes:

- Keep GATEWAY_CONFIG as the DEFAULT values
- Export a new GATEWAY_DEFAULTS constant for reset functionality
- The actual runtime config will come from context
```

### 3. Settings Dialog Component

Create a full-featured settings dialog:

```text
src/components/settings/GatewaySettingsDialog.tsx

Sections:
1. Gateway Connection
   - URL input with validation (must be ws:// or wss://)
   - "Test Connection" button with loading state

2. Reconnection Behavior
   - Max Attempts (1-10 range)
   - Base Delay (500-5000ms)
   - Max Delay (5000-60000ms)
   - Backoff Multiplier (1.5-3)

3. Heartbeat/Keep-alive
   - Interval (10000-120000ms)
   - Timeout (1000-30000ms)

4. Actions
   - Reset to Defaults button
   - Cancel button
   - Save button (disabled if validation fails)

Validation:
- URL must start with ws:// or wss://
- Numeric fields must be within valid ranges
- Show inline validation errors
```

### 4. Settings Button in Header

Add a settings gear icon button to MetricsHeader:

```text
Position: Between ThemeToggle and ConnectionStatusIndicator

Visual:
- Settings icon (gear/cog)
- Subtle hover effect
- Opens SettingsDialog on click
```

### 5. Dynamic Configuration in useGatewayConnection

Update the hook to accept dynamic configuration:

```text
Changes to useGatewayConnection.ts:

- Accept config parameter (optional, defaults to GATEWAY_CONFIG)
- Use provided config instead of static import
- Support reconnecting with new config when it changes

Usage:
const { connectionInfo, connect } = useGatewayConnection({
  config: gatewaySettings, // From context
  onAgentUpdate: ...
});
```

### 6. Connection Test Feature

Implement a quick connection test:

```text
Test flow:
1. User clicks "Test Connection"
2. Attempt WebSocket connection to configured URL
3. Wait for open event (or timeout after 5s)
4. Show success/failure toast
5. Close test connection

Visual feedback:
- Button shows loading spinner during test
- Success: green checkmark + "Connection successful"
- Failure: red X + error message
```

---

## File Changes Summary

### New Files

| File | Description |
|------|-------------|
| `src/contexts/GatewaySettingsContext.tsx` | Settings context with localStorage persistence |
| `src/components/settings/GatewaySettingsDialog.tsx` | Main settings dialog component |
| `src/hooks/useGatewaySettings.ts` | Hook for accessing/updating settings |

### Modified Files

| File | Changes |
|------|---------|
| `src/config/gateway.ts` | Export GATEWAY_DEFAULTS, add type for settings |
| `src/hooks/useGatewayConnection.ts` | Accept dynamic config, reconnect on config change |
| `src/hooks/useOpenClawData.ts` | Use settings from context |
| `src/components/dashboard/MetricsHeader.tsx` | Add settings button, pass settings to tooltip |
| `src/components/dashboard/Dashboard.tsx` | Wrap with GatewaySettingsProvider |
| `src/App.tsx` | Add GatewaySettingsProvider at root level |

---

## Visual Design

### Settings Button

```text
┌──────────────────────────────────────────────────────────┐
│  ... │ 🌙 │ ⚙️ │ ● Demo Mode │                          │
│      │    │    │             │                          │
│      │    └────│─────────────│──── Settings button      │
│      │         │             │                          │
└──────────────────────────────────────────────────────────┘
```

### Settings Dialog Layout

```text
┌──────────────────────────────────────────────────────────┐
│  Gateway Settings                                    ✕   │
│  Configure your OpenClaw Gateway connection              │
├──────────────────────────────────────────────────────────┤
│                                                          │
│  CONNECTION                                              │
│  ┌────────────────────────────────────────────────────┐  │
│  │ Gateway URL                                        │  │
│  │ ┌──────────────────────────────┐ ┌──────────────┐ │  │
│  │ │ ws://127.0.0.1:18789         │ │ Test         │ │  │
│  │ └──────────────────────────────┘ └──────────────┘ │  │
│  │ WebSocket URL for the OpenClaw gateway server      │  │
│  └────────────────────────────────────────────────────┘  │
│                                                          │
│  RECONNECTION                                            │
│  ┌────────────────────────────────────────────────────┐  │
│  │ Max Attempts    Base Delay    Max Delay   Backoff  │  │
│  │ ┌────────┐     ┌────────┐   ┌────────┐  ┌──────┐ │  │
│  │ │   5    │     │ 1000   │   │ 30000  │  │  2   │ │  │
│  │ └────────┘     └────────┘   └────────┘  └──────┘ │  │
│  └────────────────────────────────────────────────────┘  │
│                                                          │
│  HEARTBEAT                                               │
│  ┌────────────────────────────────────────────────────┐  │
│  │ Ping Interval              Timeout                 │  │
│  │ ┌──────────────────┐      ┌──────────────────┐    │  │
│  │ │ 30000 ms         │      │ 5000 ms          │    │  │
│  │ └──────────────────┘      └──────────────────┘    │  │
│  └────────────────────────────────────────────────────┘  │
│                                                          │
├──────────────────────────────────────────────────────────┤
│  ↺ Reset to Defaults              [Cancel]  [Save]       │
└──────────────────────────────────────────────────────────┘
```

---

## Technical Details

### localStorage Schema

```text
Key: 'openclaw-gateway-settings'
Value (JSON):
{
  "url": "ws://127.0.0.1:18789",
  "reconnect": {
    "maxAttempts": 5,
    "baseDelay": 1000,
    "maxDelay": 30000,
    "backoffMultiplier": 2
  },
  "heartbeat": {
    "interval": 30000,
    "timeout": 5000
  }
}
```

### Validation Rules

| Field | Validation |
|-------|------------|
| URL | Must match `^wss?://` pattern |
| Max Attempts | Integer, 1-10 |
| Base Delay | Integer, 500-5000ms |
| Max Delay | Integer, 5000-60000ms |
| Backoff Multiplier | Number, 1.5-3 |
| Heartbeat Interval | Integer, 10000-120000ms |
| Heartbeat Timeout | Integer, 1000-30000ms |

### Config Change Behavior

When settings are saved:
1. Update context state
2. Persist to localStorage
3. Disconnect current WebSocket
4. Reconnect with new configuration
5. Show toast confirmation

---

## Implementation Steps

1. **Create GatewaySettings types and defaults** in `src/config/gateway.ts`
2. **Create GatewaySettingsContext** with localStorage persistence
3. **Create useGatewaySettings hook** for easy access
4. **Build GatewaySettingsDialog component** with all form fields
5. **Update useGatewayConnection** to accept dynamic config
6. **Add settings button to MetricsHeader**
7. **Update useOpenClawData** to use settings context
8. **Wrap app with GatewaySettingsProvider** in App.tsx
9. **Implement connection test feature**
10. **Add toast notifications** for save/reset actions

---

## Form Validation UX

- Real-time validation as user types
- Red border and error message for invalid fields
- Save button disabled when form has errors
- Show "unsaved changes" indicator in dialog title
- Confirm dialog when closing with unsaved changes

