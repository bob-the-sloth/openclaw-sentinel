# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What This Is

OpenClaw Sentinel is a real-time monitoring dashboard for the OpenClaw multi-agent AI system. It connects to an OpenClaw gateway via WebSocket (Protocol v3) and provides mission control, agent monitoring, live chat, skills management, session tracking, node management, and execution approvals.

## Commands

```bash
npm run dev          # Dev server at http://localhost:8080
npm run build        # Production build to dist/
npm run lint         # ESLint
npm test             # Vitest unit tests (single run)
npm run test:watch   # Vitest watch mode
npm run test:e2e     # Playwright E2E tests (auto-starts dev server)
npm run test:e2e:ui  # Playwright with interactive UI
npm run test:all     # Unit + E2E
```

Run a single unit test file:

```bash
npx vitest run src/openclaw/store.test.ts
```

Run a single E2E test:

```bash
npx playwright test e2e/smoke.spec.ts
```

## Architecture

### Data Flow

```
WebSocket (Gateway)  →  OpenClawClient  →  mapping.ts  →  OpenClawStore  →  React Components
                     ←  client.call()   ←  user actions  ←────────────────←
```

### Core Layer (`src/openclaw/`)

| File                   | Role                                                                                          |
| ---------------------- | --------------------------------------------------------------------------------------------- |
| `protocol.ts`          | Protocol v3 frame types + Zod schemas (`GatewayRequest`, `GatewayResponse`, `GatewayEvent`)   |
| `client.ts`            | WebSocket client — connects, signs challenges with Ed25519, sends RPC, dispatches events      |
| `store.ts`             | Global state via `useSyncExternalStore` — not Redux/Zustand. Use `useOpenClawStore(selector)` |
| `mapping.ts`           | Transforms gateway payloads into UI types (`Agent`, `Task`, `Skill`, etc.)                    |
| `device.ts`            | Device identity (Ed25519 keypair) — persisted in localStorage                                 |
| `OpenClawProvider.tsx` | React context providing `useOpenClawActions()` for RPC calls                                  |

### State Management

Custom external store pattern — **not** Redux, Zustand, or any library:

- `OpenClawStore` class with `setState()` and listener pattern
- Components subscribe via `useOpenClawStore(selector)` with shallow equality
- Actions dispatched through `useOpenClawActions()` from `OpenClawProvider`

### Gateway Connection

- **Protocol**: WebSocket with JSON frames (req/res/event)
- **Auth**: Ed25519 device signatures + token-based auth
- **Config**: `VITE_GATEWAY_URL` and `VITE_GATEWAY_TOKEN` env vars (see `.env.example`)
- **Default URL**: `ws://127.0.0.1:18789` (fallback when no env var set)
- **Remote**: `wss://clawbob.tail7248b9.ts.net` via Tailscale
- **Bootstrap**: Query params `?gatewayUrl=...&token=...` override env vars on load
- **Control UI Origins**: Allow both `http://localhost:8080` and `http://127.0.0.1:8080` in `gateway.controlUi.allowedOrigins`
- **Scopes**: Device must be approved with `operator.read`, `operator.write`, `operator.approvals`
- **Reconnection**: Exponential backoff (1s → 30s cap, 5 max attempts)

### Agent Discovery

Sentinel uses `agents.list` (not `system-presence`) to populate the agent sidebar. `agents.list` returns **configured AI agents** from gateway config, while `system-presence` returns connected WebSocket clients (operators, nodes). Presence events only update agents already known from `agents.list`.

### Demo Mode vs Live Mode

App starts with mock data (`src/data/mockData.ts`). On first successful gateway connection, `clearDemoDataForRealConnection()` replaces mock data with real data from `refreshAll()`. This switch is automatic.

### Routing

React Router DOM with three routes:

- `/` — Dashboard (main view with tab navigation via `?tab=` query param)
- `/agent/:agentId` — Agent detail page
- `*` — 404

### Responsive Layout

Three-tier responsive system via `useBreakpoint()` hook (`src/hooks/useBreakpoint.ts`):

| Breakpoint | Width     | Sidebar   | Activity Feed |
| ---------- | --------- | --------- | ------------- |
| Desktop    | 1280px+   | Expanded  | Collapsible   |
| Laptop     | 1024-1279 | Collapsed | Hidden        |
| Tablet     | <1024     | Hidden    | Hidden        |

CSS layout variables in `src/index.css`:

- `--header-height: 64px`
- `--sidebar-width: 280px`
- `--sidebar-collapsed: 64px`
- `--activity-width: 360px`

### UI Stack

- **Components**: shadcn/ui (50+ components in `src/components/ui/`)
- **Styling**: Tailwind CSS with custom status/role colors, CSS variables, and animations
- **Animation**: Framer Motion (`AnimatePresence`, spring transitions, `useReducedMotion`)
- **Theming**: next-themes (dark/light)

### Key UI Components

| Component         | File                            | Notes                                    |
| ----------------- | ------------------------------- | ---------------------------------------- |
| `MetricsHeader`   | `dashboard/MetricsHeader.tsx`   | Clickable metric pills, connection pulse |
| `ConnectionPulse` | `dashboard/ConnectionPulse.tsx` | Concentric ring animation for status     |
| `AgentSidebar`    | `dashboard/AgentSidebar.tsx`    | Grouped by status, collapsible on laptop |
| `ActivityFeed`    | `dashboard/ActivityFeed.tsx`    | Collapsible right panel, VirtualList >60 |
| `AnimatedCounter` | `motion/AnimatedCounter.tsx`    | Spring-animated numbers, `tabular-nums`  |
| `EmptyState`      | `shared/EmptyState.tsx`         | Reusable empty state with icon/CTA       |
| `PanelSkeleton`   | `shared/PanelSkeleton.tsx`      | Shimmer loading skeletons                |

### UI Patterns

- **`tabular-nums`**: Built into `AnimatedCounter`; use on any animated numbers to prevent layout shift
- **`useDeferredValue`**: Used for search inputs filtering expensive lists (e.g., transcript content search)
- **`Set<string>` state**: For multi-select/expand patterns with immutable toggle
- **`HoverCard`**: For truncated content and stat detail popups
- **No `text-[10px]`**: Minimum 12px text except in decorative avatar fallbacks (h-4/h-5/h-6 avatars)

## Testing

### Unit Tests (Vitest + jsdom)

- Config: `vitest.config.ts`, setup in `src/test/setup.ts`
- Pattern: `src/**/*.{test,spec}.{ts,tsx}`
- Key test files: `store.test.ts`, `client.test.ts`, `mapping.test.ts`, `useOpenClawClient.test.tsx`

### E2E Tests (Playwright)

- Config: `playwright.config.ts`, tests in `e2e/`
- Browser: Chromium only
- Mock gateway: `e2e/fixtures/mockGateway.ts` — injects WebSocket mocks via `installMockGateway(page)`
- Auto-starts dev server on `127.0.0.1:8080`
- `playwright.config.ts` overrides `VITE_GATEWAY_URL` to isolate E2E tests from `.env` credentials
- **Important**: Mock gateway provides 2 agents (not 5 from demo mode). E2E assertions must match mock gateway state, not `mockData.ts`

## Key RPC Methods

| Method                                       | Purpose                               |
| -------------------------------------------- | ------------------------------------- |
| `connect`                                    | Handshake with signed device identity |
| `agents.list`                                | Fetch configured AI agents            |
| `system-presence`                            | Fetch connected WebSocket clients     |
| `sessions.list` / `sessions.patch`           | Session management                    |
| `skills.status` / `skills.update`            | Skills management (current)           |
| `skills.list` / `skills.toggle`              | Skills management (legacy fallback)   |
| `node.list` / `node.describe`                | Node management                       |
| `exec.approvals.list` / `exec.approvals.get` | Pending approvals listing             |
| `exec.approval.resolve`                      | Resolve approvals                     |
| `chat.history` / `chat.send`                 | Chat messages                         |

## TypeScript Config

Relaxed strictness: `strictNullChecks: false`, `noImplicitAny: false`. Don't add unnecessary null guards for internal code.

## Import Alias

`@/` maps to `./src/` — use `@/openclaw/store` not `../../openclaw/store`.
