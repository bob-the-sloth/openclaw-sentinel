
# Agent Detail Page Implementation Plan

Create a rich, animated Agent Detail page that displays the agent's SOUL.md content, memory timeline with daily logs, and session transcripts - all with bleeding-edge Motion animations.

---

## Overview

When a user clicks on an agent in the sidebar, they will be taken to a dedicated detail page (or slide-over panel) that provides a deep dive into that agent's personality, memory, and activity history.

---

## Architecture Decision: Page vs Panel

I recommend implementing this as a **dedicated route** (`/agent/:agentId`) rather than an inline panel because:
- Provides more screen real estate for rich content
- Cleaner URL structure for deep linking
- Better separation of concerns
- Allows for page-level animations

The sidebar will remain visible, with the selected agent highlighted.

---

## Components to Create

### 1. Agent Detail Page (`src/pages/AgentDetail.tsx`)
The main page container that fetches agent data and orchestrates the layout:
- Back navigation to dashboard
- Agent header with identity, status, and quick stats
- Tabbed content sections (Soul, Memory, Sessions)

### 2. Soul Viewer (`src/components/agent/SoulViewer.tsx`)
Displays the agent's SOUL.md content with beautiful typography:
- **Persona Section** - The agent's core personality description
- **Boundaries List** - Animated list of operational boundaries
- **Tone Badge** - Visual indicator of communication style
- **Context Card** - Agent's operational context

### 3. Memory Timeline (`src/components/agent/MemoryTimeline.tsx`)
A vertical timeline showing daily memory logs:
- **Memory Summary** - High-level agent expertise summary
- **Daily Log Cards** - Each day's activities with highlights
- **Highlight Pills** - Key accomplishments as animated badges
- **Last Updated** - Relative timestamp with live updates

### 4. Session Transcript Viewer (`src/components/agent/SessionTranscripts.tsx`)
Interactive viewer for session history:
- **Session List** - All sessions with origin badges (CLI, API, Web, MCP)
- **Session Card** - Expandable cards showing transcript preview
- **Full Transcript View** - Click to expand with message bubbles
- **Tool Call Visualization** - Show tool executions with status indicators

### 5. Agent Header (`src/components/agent/AgentHeader.tsx`)
The hero section at the top of the detail page:
- Large avatar with emoji and status pulse
- Agent name, role badge, and vibe tagline
- Quick stats row (tokens, sessions, skills count)
- Workspace path breadcrumb

---

## Data Enhancements

### Mock Sessions Data
Extend the existing mock data to include session transcripts:

```text
mockSessions: Session[]
- Each session linked to an agentId
- Contains transcript messages with roles
- Includes tool calls with status
- Shows origin (cli/api/web/mcp)
```

### Enhanced Memory Logs
Add more detailed daily logs to agents:

```text
Each agent will have 5-7 days of memory logs
- Date, content summary, highlight array
- Memory summary for agent expertise
```

---

## Animation Strategy

### Page Transitions
- Slide in from right when navigating to agent detail
- Fade out main dashboard content
- Maintain sidebar visible for navigation

### Content Animations
- Soul sections fade in with stagger (0.1s delay each)
- Memory timeline entries slide up sequentially
- Session cards use layout animations for expand/collapse
- Tabs switch with crossfade effect

### Micro-interactions
- Highlight pills scale on hover
- Tool call status icons pulse when running
- Session cards lift with shadow on hover
- Back button arrow slides left on hover

---

## File Structure

```text
src/
  pages/
    AgentDetail.tsx          # New page component
  components/
    agent/
      AgentHeader.tsx        # Hero section
      SoulViewer.tsx         # SOUL.md display
      MemoryTimeline.tsx     # Memory logs timeline
      SessionTranscripts.tsx # Session history viewer
      SessionCard.tsx        # Individual session card
      TranscriptMessage.tsx  # Message bubble component
  data/
    mockData.ts              # Add mockSessions array
  types/
    openclaw.ts              # Already has Session types
```

---

## Routing Updates

Update `App.tsx` to add the new route:

```text
<Route path="/agent/:agentId" element={<AgentDetail />} />
```

Update `AgentSidebar.tsx` to navigate on click:

```text
onClick={() => navigate(`/agent/${agent.id}`)}
```

---

## UI Design Details

### Soul Viewer Layout
```text
+------------------------------------------+
|  PERSONA                                 |
|  "A meticulous lead agent focused on..." |
+------------------------------------------+
|  BOUNDARIES          |  TONE             |
|  - No harmful...     |  Professional     |
|  - Respect privacy   |  Clear            |
|  - Stay on task      |  Supportive       |
+------------------------------------------+
|  CONTEXT                                 |
|  Primary orchestrator for OpenClaw...    |
+------------------------------------------+
```

### Memory Timeline Layout
```text
+------------------------------------------+
|  MEMORY SUMMARY                          |
|  Experienced lead agent with expertise   |
|  in task orchestration...                |
+------------------------------------------+
|  TIMELINE                                |
|  o--- Feb 2, 2025 ----------------------+|
|  |   Processed 47 tasks. Coordinated... |
|  |   [Completed API] [Optimized query]  |
|  o--- Feb 1, 2025 ----------------------+|
|  |   Reviewed PRs. Updated memory...    |
|  |   [Fixed auth bug] [New endpoint]    |
+------------------------------------------+
```

### Sessions Layout
```text
+------------------------------------------+
|  ACTIVE SESSIONS (3)                     |
+------------------------------------------+
|  +--------------------------------------+|
|  | [CLI] session-abc123                 ||
|  | Started 2h ago - 1.2k tokens         ||
|  | "Help me debug this auth flow..."    ||
|  +--------------------------------------+|
|  | [WEB] session-xyz789                 ||
|  | Started 4h ago - 892 tokens          ||
|  | "Research competitor pricing..."     ||
|  +--------------------------------------+|
```

---

## Technical Implementation

### Step 1: Extend Mock Data
Add `mockSessions` array with realistic session data linked to agents.

### Step 2: Create Agent Components
Build the four main components with Motion animations:
- AgentHeader, SoulViewer, MemoryTimeline, SessionTranscripts

### Step 3: Create Agent Detail Page
Wire up routing and compose the components with tabs.

### Step 4: Update Navigation
Modify sidebar to use react-router navigation.

### Step 5: Add Page Transitions
Implement AnimatePresence for smooth route transitions.

---

## Dependencies

No new dependencies needed - using existing:
- framer-motion (Motion)
- react-router-dom (already installed)
- lucide-react (icons)
- Existing UI components (Card, Badge, Tabs, Avatar)
