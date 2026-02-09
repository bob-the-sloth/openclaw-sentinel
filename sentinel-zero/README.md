# Sentinel Zero

Single-binary OpenClaw monitoring dashboard. Replaces the TypeScript web app (~20k lines) and Rust TUI (~4k lines) with ~3k lines of Go.

One binary. Three output modes. Zero runtime dependencies.

## Features

| Feature     | Description                                                 |
| ----------- | ----------------------------------------------------------- |
| **TUI**     | Terminal dashboard with 9 tabs, keyboard navigation         |
| **Web**     | Browser dashboard via HTMX + server-rendered HTML fragments |
| **JSON**    | Newline-delimited JSON stream for Unix pipelines            |
| **Fan-out** | Single gateway connection feeds all modes simultaneously    |
| **Demo**    | Preview UI with mock data, no gateway needed                |

## Quick Start

```bash
# Build
go build -o sentinel-zero .

# Demo mode (no gateway required)
./sentinel-zero --demo                    # TUI with mock data
./sentinel-zero --demo --web              # Web dashboard at :8080
./sentinel-zero --demo --json | jq .      # JSON stream

# Live mode
./sentinel-zero --url ws://127.0.0.1:18789 --token $TOKEN
./sentinel-zero --web --url ws://127.0.0.1:18789 --token $TOKEN
./sentinel-zero --web --tui              # Both modes simultaneously
```

## Usage

```
sentinel-zero [flags]

Flags:
  --tui           Terminal UI (default if no mode specified)
  --web           Web dashboard
  --json          JSON event stream to stdout
  --demo          Run with mock data (no gateway needed)
  --url string    Gateway WebSocket URL (default ws://127.0.0.1:18789)
  --token string  Gateway auth token
  --addr string   Web server listen address (default :8080)
  --version       Print version and exit
```

Environment variables: `SENTINEL_GATEWAY_URL`, `SENTINEL_GATEWAY_TOKEN`, `SENTINEL_WEB_ADDR`.

## TUI Keyboard Shortcuts

| Key               | Action                       |
| ----------------- | ---------------------------- |
| `1`-`9`           | Switch tabs                  |
| `Tab`/`Shift+Tab` | Cycle tabs                   |
| `j`/`k` or arrows | Scroll                       |
| `r`               | Refresh all data             |
| `Space`           | Toggle skill (Skills tab)    |
| `a`/`d`           | Approve/deny (Approvals tab) |
| `i`               | Chat input (Chat tab)        |
| `q`               | Quit                         |

## Architecture

```
Gateway (WebSocket v3)
        |
   Gateway Client
   (auth + RPC + events)
        |
   Hub (fan-out broker)
   /       |        \
 TUI    Web Server   JSON Stream
```

The Hub is the core: a copy-on-write state store that fans out change events to N subscribers via non-blocking channels. One gateway connection feeds every output mode simultaneously.

### Web Dashboard

Server-rendered HTML fragments pushed via WebSocket. No React, no virtual DOM, no JS framework. HTMX's `hx-swap-oob` swaps fragments into the DOM by element ID. Total client-side JS: ~16KB (HTMX + WS extension).

### JSON Stream

Newline-delimited JSON events on stdout. Each line is `{"time":"...","event":"...","state":{...}}` or `{"time":"...","event":"...","key":"..."}`. Pipe to `jq`, alerting scripts, or log aggregators.

## Dependencies

| Package                   | Purpose                   |
| ------------------------- | ------------------------- |
| `nhooyr.io/websocket`     | WebSocket client + server |
| `charmbracelet/bubbletea` | TUI framework             |
| `charmbracelet/lipgloss`  | TUI styling               |

Everything else is Go stdlib: `crypto/ed25519`, `html/template`, `net/http`, `embed`, `encoding/json`.

## Build

```bash
# Development
go run . --demo --web

# Production (static, no CGo)
CGO_ENABLED=0 go build -ldflags="-s -w" -o sentinel-zero .

# Cross-compile
GOOS=linux GOARCH=amd64 go build -ldflags="-s -w" -o sentinel-zero-linux
GOOS=darwin GOARCH=arm64 go build -ldflags="-s -w" -o sentinel-zero-darwin
```

## Tests

```bash
go test ./... -race -v
```

## Project Structure

```
sentinel-zero/
  main.go                        Entry point + CLI flags + mode dispatch
  internal/
    protocol/protocol.go         Wire format, method/event constants
    device/device.go             Ed25519 identity, challenge signing
    client/
      client.go                  WebSocket connection, RPC, reconnection
      capabilities.go            Method negotiation, fallback aliases
    state/
      types.go                   Domain structs (Agent, Task, Skill...)
      store.go                   Hub: copy-on-write state + fan-out
      mapping.go                 Gateway JSON -> domain types
    tui/
      app.go                     Bubble Tea model
      tabs.go                    9 tab renderers
      styles.go                  Terminal color palette
    web/
      server.go                  HTTP server + template engine
      handlers.go                Route handlers + fragment rendering
      ws.go                      WebSocket bridge (Hub -> browser)
    stream/json.go               JSON-lines stdout writer
    demo/demo.go                 Mock data + simulated activity
  web/
    templates/                   HTML templates (layout + 9 partials)
    static/                      HTMX, WS extension, CSS (~16KB total)
```
