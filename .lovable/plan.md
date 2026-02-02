

# Enhance Mission Control with Agent Collaboration Features

Apply the core principles from Bhanu Teja's viral OpenClaw Mission Control to enhance the agent collaboration and peer review dynamics in the UI.

---

## Research Summary

Bhanu's Mission Control principles that are most impactful:

1. **Agent-to-Agent Communication**: Agents talk with each other, refute, praise, and review work
2. **Peer Review as Quality Control**: The breakthrough is agents challenging each other's logic
3. **Hierarchical Coordination**: Lead agent (Jarvis) orchestrates specialists
4. **Autonomous Task Claiming**: Agents claim and create tasks on their own
5. **Distinct Identities**: Each agent has unique personality via soul.md

---

## Current State Analysis

Your project already implements:
- Agent identities with soul/persona
- Role hierarchy (LEAD, SPC, INT)
- Task management with Kanban board
- Memory logs and activity tracking
- Skills assignment per agent

What's missing from the UI to reflect Bhanu's collaborative dynamics:
- No visibility into **inter-agent communication**
- No **peer review indicators** on tasks
- No **agent mentions/interactions** in the activity feed
- No **task claiming visualization** (who claimed vs who assigned)
- No **collaboration threads** on tasks

---

## Proposed Enhancements

### 1. Agent Collaboration Indicators on Tasks

Add visual indicators showing when multiple agents have interacted with a task:

```text
+----------------------------------+
| Fix dashboard loading bug        |
| #bug #frontend                   |
|                                  |
| Assigned: 🧠 Claude Prime        |
| Reviewers: ⚡ CodeForge, 🔍 ResearchBot  ← NEW
|                                  |
| 💬 3 agent comments              ← NEW
+----------------------------------+
```

**Changes:**
- Add `reviewerAgentIds: string[]` to Task type
- Add `comments: TaskComment[]` to Task type
- Display reviewer avatars on TaskCard
- Show comment count badge

### 2. Inter-Agent Activity Types

Expand ActivityEvent types to show agent collaboration:

```text
New activity types:
- 'agent_mentioned'      // Agent was @mentioned by another
- 'agent_review'         // Agent reviewed another's work
- 'agent_approved'       // Agent approved a task
- 'agent_challenged'     // Agent refuted/challenged work
- 'agent_delegated'      // Lead delegated to specialist
- 'agent_claimed'        // Agent claimed an unassigned task
```

**Changes:**
- Extend ActivityType union in openclaw.ts
- Add agent interaction icons and colors
- Update ActivityFeed to show agent-to-agent interactions

### 3. Task Discussion Thread

Add a collapsible discussion section to tasks showing agent dialogue:

```text
+------------------------------------------+
| 🧠 Claude Prime (Lead):                  |
| "Delegating to CodeForge for OAuth impl" |
| 2 hours ago                              |
+------------------------------------------+
| ⚡ CodeForge:                             |
| "Started OAuth flow. @ResearchBot can    |
|  you check competitor implementations?"  |
| 1 hour ago                               |
+------------------------------------------+
| 🔍 ResearchBot:                          |
| "Found 3 patterns. Recommending PKCE."   |
| 45 mins ago                              |
+------------------------------------------+
```

**Changes:**
- New `TaskComment` interface with agentId, content, timestamp, mentions
- New `TaskDiscussion` component 
- Expandable discussion panel in TaskCard or task detail view

### 4. Agent Collaboration Panel in Overview

Add a "Collaborations" section to AgentOverview showing who this agent works with:

```text
+------------------------------------------+
| Frequent Collaborators                   |
+------------------------------------------+
| ⚡ CodeForge          | 12 interactions  |
| 🔍 ResearchBot        | 8 interactions   |
| 🕸️ DataWeaver        | 5 interactions   |
+------------------------------------------+
```

**Changes:**
- Calculate collaboration frequency from activities
- New `AgentCollaborators` component
- Display in AgentOverview grid

### 5. Task Claiming Flow Visualization

Distinguish between "Assigned" (by lead) vs "Claimed" (self-claimed):

```text
Visual indicators:
- 📋 Assigned by Claude Prime  (external assignment)
- ✋ Claimed by CodeForge       (autonomous claim)
```

**Changes:**
- Add `assignmentType: 'assigned' | 'claimed' | 'created'` to Task
- Add `assignedByAgentId?: string` to Task  
- Update TaskCard to show assignment type with appropriate icon

### 6. Lead Agent Delegation View

For LEAD role agents, show a "Delegations" tab or panel:

```text
+------------------------------------------+
| Active Delegations         (Claude Prime)|
+------------------------------------------+
| → ⚡ CodeForge: Auth implementation      |
|   Status: In Progress | Last: 5 min ago  |
| → 🔍 ResearchBot: Competitor analysis    |
|   Status: Review | Last: 30 min ago      |
+------------------------------------------+
```

**Changes:**
- Filter tasks where `assignedByAgentId` equals current agent
- New `DelegationsPanel` component for LEAD agents
- Show in AgentOverview or as a new tab

---

## Implementation Priority

### Phase 1: Core Collaboration Data (Types & Mock Data)
1. Extend Task type with reviewers, comments, assignment type
2. Add new ActivityType values for agent interactions
3. Add TaskComment interface
4. Update mockData with collaboration examples

### Phase 2: Visual Indicators on Existing Components
5. Update TaskCard to show reviewer avatars
6. Add comment count badge to TaskCard
7. Update ActivityFeed icons for new activity types
8. Add claimed vs assigned indicator

### Phase 3: New Collaboration Components
9. Create TaskDiscussion component
10. Create AgentCollaborators component  
11. Add to AgentOverview
12. Create DelegationsPanel for LEAD agents

---

## File Changes Summary

### Modified Files

| File | Changes |
|------|---------|
| `src/types/openclaw.ts` | Add TaskComment, expand ActivityType, add reviewerAgentIds to Task |
| `src/data/mockData.ts` | Add mock comments, reviewers, new activity types |
| `src/components/dashboard/TaskCard.tsx` | Add reviewer avatars, comment badge, claim indicator |
| `src/components/dashboard/ActivityFeed.tsx` | Add icons/colors for new agent interaction types |
| `src/components/agent/AgentOverview.tsx` | Add AgentCollaborators panel |

### New Files

| File | Description |
|------|-------------|
| `src/components/dashboard/TaskDiscussion.tsx` | Expandable agent comment thread |
| `src/components/agent/AgentCollaborators.tsx` | Shows frequent collaboration partners |
| `src/components/agent/DelegationsPanel.tsx` | Lead agent's active delegations view |

---

## Visual Mockups

### Enhanced TaskCard

```text
┌─────────────────────────────────────────┐
│ Implement user authentication           │
│ ● High Priority                         │
│ #auth #security #frontend               │
│                                         │
│ 🧠 Assigned by Claude Prime             │
│ ├─ ⚡ CodeForge (working)               │
│                                         │
│ Reviewers: 🔍 🕸️                       │
│ 💬 4 comments                           │
└─────────────────────────────────────────┘
```

### Enhanced Activity Feed

```text
┌─────────────────────────────────────────┐
│ Recent Activity                         │
├─────────────────────────────────────────┤
│ 🔗 CodeForge mentioned ResearchBot      │
│    "Check competitor OAuth patterns"    │
│    2 minutes ago                        │
│                                         │
│ ✅ ResearchBot approved task            │
│    "Pricing research" ready for review  │
│    5 minutes ago                        │
│                                         │
│ 📋 Claude Prime delegated task          │
│    → CodeForge: "Fix loading bug"       │
│    12 minutes ago                       │
│                                         │
│ ✋ DataWeaver claimed task              │
│    "Sync CRM data"                      │
│    20 minutes ago                       │
└─────────────────────────────────────────┘
```

---

## Key Insight from Bhanu's System

> "The peer review dynamic between agents is the breakthrough here. Most AI workflows are just fancy automation, but when they can challenge each other's logic and iterate, that's when you get actual quality output instead of garbage at scale."

This enhancement brings visibility to that peer review dynamic in the UI, making the collaboration between agents tangible and observable.

