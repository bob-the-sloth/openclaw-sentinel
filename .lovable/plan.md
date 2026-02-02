

# Add Comprehensive Agent Details View

Enhance the Agent Detail page to display all relevant information about an agent, including assigned tasks, skills breakdown, agent-specific activity history, and detailed statistics.

---

## Overview

The current Agent Detail page shows Soul, Memory, and Sessions tabs. This enhancement adds an **Overview** tab as the default view that consolidates all key agent information in one place, plus improves the existing tabs with additional context.

---

## New Features

### 1. New "Overview" Tab (Default)

A comprehensive dashboard-style view showing all key agent information at a glance:

```text
+--------------------------------------------------+
|  Stats Cards Row                                  |
|  [Created]  [Last Active]  [Total Sessions]  [Uptime] |
+--------------------------------------------------+
|                                                  |
|  +-------------------+  +-------------------+    |
|  | Assigned Tasks    |  | Agent Skills      |    |
|  | - Task 1 (status) |  | - Skill 1 (icon)  |    |
|  | - Task 2 (status) |  | - Skill 2 (icon)  |    |
|  | + View all        |  | - Skill 3 (icon)  |    |
|  +-------------------+  +-------------------+    |
|                                                  |
|  +-------------------------------------------+  |
|  | Recent Activity                            |  |
|  | - Activity 1 (time ago)                    |  |
|  | - Activity 2 (time ago)                    |  |
|  +-------------------------------------------+  |
+--------------------------------------------------+
```

### 2. Assigned Tasks Panel

Shows tasks currently assigned to this agent:
- Task title with status badge
- Priority indicator
- Link to view task details
- Empty state if no tasks assigned

### 3. Agent Skills Display

Shows the skills this agent has access to:
- Skill name with icon/emoji
- Enabled/disabled status
- Category badge
- Links to skill requirements

### 4. Agent Activity Feed

Filtered activity showing only events related to this agent:
- Session starts/ends
- Task completions
- Status changes
- Decisions made

### 5. Enhanced Statistics

Detailed stats cards showing:
- Created date (formatted)
- Last active (relative time)
- Total sessions (from session data)
- Workspace path
- Total tokens used (formatted)

---

## Implementation Details

### New Component: `AgentOverview.tsx`

Main overview component combining all sections:

```text
src/components/agent/AgentOverview.tsx

Props:
- agent: Agent
- tasks: Task[]
- skills: Skill[]
- activities: ActivityEvent[]

Sections:
1. Stats row with animated counters
2. Two-column layout for tasks and skills
3. Recent activity list (last 10 agent-specific events)
```

### New Component: `AgentTasks.tsx`

Displays tasks assigned to the agent:

```text
src/components/agent/AgentTasks.tsx

Props:
- tasks: Task[]
- agentId: string

Features:
- Filter tasks by assignedAgentId
- Show status badges
- Priority indicators
- Empty state
```

### New Component: `AgentSkills.tsx`

Shows agent's available skills:

```text
src/components/agent/AgentSkills.tsx

Props:
- skillIds: string[]
- allSkills: Skill[]

Features:
- Match agent.skills array to full skill objects
- Display skill icon, name, category
- Show enabled/disabled state
- Tooltip with description
```

### New Component: `AgentActivity.tsx`

Agent-specific activity feed:

```text
src/components/agent/AgentActivity.tsx

Props:
- activities: ActivityEvent[]
- agentId: string

Features:
- Filter by agentId
- Show recent 10 events
- Relative timestamps
- Activity type icons
```

### Update: `AgentDetail.tsx`

Add Overview tab and pass additional data:

```text
Changes:
1. Add "Overview" tab as default (value="overview")
2. Import skills, tasks, activities from useOpenClawData
3. Pass filtered data to new components
4. Reorder tabs: Overview, Soul, Memory, Sessions
```

---

## Data Flow

```text
useOpenClawData
    ├── agents
    ├── tasks (filter by assignedAgentId)
    ├── skills (match by agent.skills array)
    └── activities (filter by agentId)
            │
            v
      AgentDetail.tsx
            │
            ├── AgentHeader (existing)
            ├── AgentOverview (new - default tab)
            │     ├── Stats cards
            │     ├── AgentTasks
            │     ├── AgentSkills
            │     └── AgentActivity
            ├── SoulViewer (existing)
            ├── MemoryTimeline (existing)
            └── SessionTranscripts (existing)
```

---

## File Changes

### New Files

| File | Description |
|------|-------------|
| `src/components/agent/AgentOverview.tsx` | Main overview dashboard component |
| `src/components/agent/AgentTasks.tsx` | Assigned tasks list component |
| `src/components/agent/AgentSkills.tsx` | Agent skills display component |
| `src/components/agent/AgentActivity.tsx` | Agent-specific activity feed |

### Modified Files

| File | Changes |
|------|---------|
| `src/pages/AgentDetail.tsx` | Add Overview tab, import additional data from hook, pass to new components |

---

## UI Design Details

### Stats Cards

Four horizontal cards with:
- Icon in colored background
- Main value (animated counter)
- Label below

Cards: Created, Last Active, Sessions, Tokens Used

### Tasks Panel

- Card with header "Assigned Tasks"
- List of task items with:
  - Status dot (color-coded)
  - Task title
  - Priority badge
- "No tasks assigned" empty state
- Max 5 tasks shown with "View all" link

### Skills Panel

- Card with header "Skills"
- Grid of skill badges with:
  - Emoji icon
  - Skill name
  - Category tag
- Tooltip on hover with description

### Activity Section

- Card with header "Recent Activity"
- Vertical list of events:
  - Activity type icon
  - Description text
  - Relative timestamp
- "No recent activity" empty state

---

## Animation

Using existing framer-motion patterns:
- StaggerContainer for list items
- Fade-in for cards
- AnimatedCounter for statistics
- Smooth tab transitions with AnimatePresence

---

## Implementation Steps

1. Create `AgentTasks.tsx` component for displaying assigned tasks
2. Create `AgentSkills.tsx` component for displaying agent skills
3. Create `AgentActivity.tsx` component for agent-specific activity
4. Create `AgentOverview.tsx` combining all sections
5. Update `AgentDetail.tsx` to add Overview tab and wire up data
6. Update tab order to make Overview the default view
7. Test all components with mock data

