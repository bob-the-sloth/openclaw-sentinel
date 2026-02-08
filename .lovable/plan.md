

# Phase 2: Mobile Experience Improvements ✅ COMPLETED

This plan implemented three major mobile experience enhancements: a mobile navigation drawer for agents, a tab overflow menu for the 13 navigation tabs, and a mobile-first Kanban view with swipeable columns.

---

## Implementation Status: COMPLETE

| Component | Status | Files Changed |
|-----------|--------|---------------|
| Agent Sidebar → Mobile Drawer | ✅ Done | `MobileAgentDrawer.tsx`, `Dashboard.tsx` |
| Tab Navigation with Overflow | ✅ Done | `TabNavigation.tsx`, `Dashboard.tsx` |
| Mobile Kanban with Swipe | ✅ Done | `MobileKanbanView.tsx`, `MissionQueue.tsx` |
| Touch Target Utilities | ✅ Done | `index.css` |
| Breakpoint Hook Update | ✅ Done | `useBreakpoint.ts` |

---

## Implementation Details

### 1. Update Breakpoint Hook

**File**: `src/hooks/useBreakpoint.ts`

Add "mobile" breakpoint for screens under 768px to work alongside the existing `useIsMobile` hook:

```typescript
type Breakpoint = "desktop" | "laptop" | "tablet" | "mobile";

function getBreakpoint(): Breakpoint {
  const w = window.innerWidth;
  if (w >= 1280) return "desktop";
  if (w >= 1024) return "laptop";
  if (w >= 768) return "tablet";
  return "mobile";
}
```

---

### 2. Mobile Navigation Drawer

**New File**: `src/components/dashboard/MobileAgentDrawer.tsx`

Create a slide-out drawer using the existing Sheet component that contains the agent sidebar content:

- Hamburger menu button in MetricsHeader (visible only on tablet/mobile)
- Left-side Sheet containing AgentSidebar content
- Shows agent status groups with search functionality
- Closes on agent selection

```text
+---------------------------+
| [=] OpenClaw    (status)  |  <- Hamburger menu on left
+---------------------------+
|                           |
| +---------------------+   |
| | Agent Drawer        |   |
| | [Search...]         |   |
| | WORKING             |   |
| |   Agent 1           |   |
| |   Agent 2           |   |
| | IDLE                |   |
| |   Agent 3           |   |
| +---------------------+   |
```

**Changes to MetricsHeader**: Add hamburger button that opens the drawer, only visible on tablet/mobile breakpoints.

---

### 3. Tab Overflow Menu

**File**: `src/components/dashboard/Dashboard.tsx`

Restructure the 13 tabs into logical groups with a "More" overflow dropdown:

| Primary Tabs (Always Visible) | Overflow Menu |
|------------------------------|---------------|
| Overview, Chat, Missions, Approvals | Sessions, Channels, Cron, Skills, Nodes, Config, Debug, Logs, Update |

**Mobile Behavior**:
- Show only 4 primary tabs as icons
- "More" button opens dropdown with remaining tabs
- Current tab highlighted even if in overflow

**Desktop Behavior**:
- Show all tabs normally (existing behavior)

```text
Mobile/Tablet View:
+-------+-------+-------+-------+-------+
| Home  | Chat  | Tasks | Alert | More  |
+-------+-------+-------+-------+-------+
                              \
                               +------------------+
                               | Sessions      5  |
                               | Channels         |
                               | Cron             |
                               | Skills           |
                               | Nodes            |
                               | Config           |
                               | Debug            |
                               | Logs             |
                               | Update           |
                               +------------------+
```

**New File**: `src/components/dashboard/TabNavigation.tsx`

Extract tab navigation logic into its own component with responsive behavior:

```typescript
interface TabNavigationProps {
  currentTab: MainTab;
  onTabChange: (tab: MainTab) => void;
  badges: Record<string, number>; // For pending counts
  breakpoint: Breakpoint;
}
```

---

### 4. Mobile Kanban View

**File**: `src/components/dashboard/MissionQueue.tsx`

Add mobile-first view with single column display and swipe navigation:

**Key Changes**:
1. Detect mobile breakpoint
2. Show only one column at a time on mobile
3. Add column navigation tabs at top
4. Implement touch swipe gestures for column switching
5. Keep full Kanban layout for tablet and above

**New File**: `src/components/dashboard/MobileKanbanView.tsx`

Dedicated mobile component with:
- Tab bar showing all 5 column labels
- Active column indicator
- Swipe gesture support using framer-motion's drag
- Full-width column cards

```text
Mobile Kanban View:
+-----------------------------------+
| Inbox | Assigned | In Prog | ...  |  <- Column tabs
+-----------------------------------+
| +-------------------------------+ |
| |  Task Card 1                  | |
| +-------------------------------+ |
| |  Task Card 2                  | |
| +-------------------------------+ |
| |  Task Card 3                  | |
| +-------------------------------+ |
| +-------------------------------+ |
| |  + Add new task...            | |
| +-------------------------------+ |
+-----------------------------------+
     <- Swipe ->  (gesture hints)
```

---

### 5. Touch Target Improvements

**File**: `src/index.css`

Add utility class for minimum touch targets:

```css
.touch-target {
  min-height: 44px;
  min-width: 44px;
}

@media (pointer: coarse) {
  button, [role="button"], a {
    min-height: 44px;
  }
}
```

**Apply to**:
- All TabsTrigger elements
- QuickAddTask input
- TaskCard action buttons
- Navigation elements

---

### 6. MetricsHeader Mobile Optimization

**File**: `src/components/dashboard/MetricsHeader.tsx`

Simplify header on mobile:
- Hide metric pills on mobile (already partially implemented)
- Show only logo, connection status, and essential controls
- Add hamburger menu for agent drawer
- Reduce padding and logo size

---

## File Summary

| File | Action | Description |
|------|--------|-------------|
| `src/hooks/useBreakpoint.ts` | Modify | Add "mobile" breakpoint |
| `src/components/dashboard/MobileAgentDrawer.tsx` | Create | Agent drawer using Sheet |
| `src/components/dashboard/TabNavigation.tsx` | Create | Responsive tab navigation |
| `src/components/dashboard/MobileKanbanView.tsx` | Create | Mobile-first Kanban |
| `src/components/dashboard/MissionQueue.tsx` | Modify | Render mobile or desktop view |
| `src/components/dashboard/MetricsHeader.tsx` | Modify | Add hamburger, mobile optimization |
| `src/components/dashboard/Dashboard.tsx` | Modify | Use new TabNavigation, integrate drawer |
| `src/index.css` | Modify | Touch target utilities |

---

## Technical Considerations

### Swipe Gesture Implementation

Using Framer Motion's drag gesture:

```typescript
<motion.div
  drag="x"
  dragConstraints={{ left: 0, right: 0 }}
  dragElastic={0.2}
  onDragEnd={(_, info) => {
    if (info.offset.x > 100) navigateColumn(-1);
    else if (info.offset.x < -100) navigateColumn(1);
  }}
>
  {/* Column content */}
</motion.div>
```

### Drag-and-Drop on Mobile

The existing @dnd-kit implementation works with touch events. The `PointerSensor` with `activationConstraint: { distance: 8 }` handles both mouse and touch. No changes needed for drag functionality.

### State Persistence

- Current column selection stored in component state
- Tab selection synced with URL params (existing behavior)
- Drawer open state managed locally

---

## Testing Checklist

After implementation, verify:
1. Hamburger menu appears on tablet/mobile and opens agent drawer
2. Tab overflow menu shows on mobile with correct grouping
3. Kanban columns swipe smoothly on touch devices
4. Touch targets meet 44px minimum
5. All existing keyboard navigation still works
6. Animations respect prefers-reduced-motion
7. Screen reader announces drawer open/close

