

# Navigate to Task from Agent Details

Add the ability to click on a task in the agent's task list to navigate to the main dashboard and highlight that specific task in the Kanban board.

---

## Overview

When viewing an agent's details, clicking on a task in the "Assigned Tasks" panel will:
1. Navigate back to the main dashboard (Mission Queue)
2. Scroll the highlighted task into view
3. Apply a temporary visual highlight effect to make it easy to find

---

## Technical Approach

### Strategy: URL-based Task Highlighting

Use URL query parameters to pass the task ID, allowing the highlight to work even on page refresh:

```text
/dashboard → / (with query param ?highlightTask=task-123)
```

The MissionQueue will read this parameter and:
1. Scroll the task card into view
2. Apply a pulse/glow animation
3. Clear the highlight after a few seconds or clear the URL param

---

## Implementation Details

### 1. Update AgentTasks Component

Make task items clickable with navigation:

```text
// Add useNavigate hook
import { useNavigate } from 'react-router-dom';

// In AgentTasks component
const navigate = useNavigate();

const handleTaskClick = (taskId: string) => {
  navigate(`/?highlightTask=${taskId}`);
};

// Update the motion.div to be clickable
<motion.div
  ...
  onClick={() => handleTaskClick(task.id)}
  className="... cursor-pointer"
>
```

### 2. Read Query Parameter in Dashboard

Extract the highlight task ID from URL:

```text
// In Dashboard.tsx
import { useSearchParams } from 'react-router-dom';

const [searchParams, setSearchParams] = useSearchParams();
const highlightTaskId = searchParams.get('highlightTask');

// Clear the param after highlighting is done
const clearHighlight = useCallback(() => {
  setSearchParams((prev) => {
    prev.delete('highlightTask');
    return prev;
  });
}, [setSearchParams]);
```

### 3. Pass Highlight State to MissionQueue

Add highlightTaskId prop to MissionQueue:

```text
<MissionQueue
  ...
  highlightTaskId={highlightTaskId}
  onHighlightComplete={clearHighlight}
/>
```

### 4. Update MissionQueue to Handle Highlighting

Forward the highlight prop to the correct column and card:

```text
interface MissionQueueProps {
  ...
  highlightTaskId?: string | null;
  onHighlightComplete?: () => void;
}

// Pass to KanbanColumn
<KanbanColumn
  ...
  highlightTaskId={highlightTaskId}
  onHighlightComplete={onHighlightComplete}
/>
```

### 5. Update KanbanColumn

Pass highlight state to the correct task card:

```text
interface KanbanColumnProps {
  ...
  highlightTaskId?: string | null;
  onHighlightComplete?: () => void;
}

// In SortableTaskCard
<SortableTaskCard
  ...
  isHighlighted={task.id === highlightTaskId}
  onHighlightComplete={
    task.id === highlightTaskId ? onHighlightComplete : undefined
  }
/>
```

### 6. Update SortableTaskCard and TaskCard

Add highlight animation and scroll-into-view:

```text
interface SortableTaskCardProps {
  ...
  isHighlighted?: boolean;
  onHighlightComplete?: () => void;
}

// In SortableTaskCard - add ref for scrolling
const cardRef = useRef<HTMLDivElement>(null);

useEffect(() => {
  if (isHighlighted && cardRef.current) {
    cardRef.current.scrollIntoView({ 
      behavior: 'smooth', 
      block: 'center' 
    });
    // Clear highlight after animation
    const timer = setTimeout(() => {
      onHighlightComplete?.();
    }, 3000);
    return () => clearTimeout(timer);
  }
}, [isHighlighted, onHighlightComplete]);

// Pass to TaskCard
<TaskCard
  ...
  isHighlighted={isHighlighted}
/>
```

### 7. Add Highlight Styling to TaskCard

Apply visual highlight effect:

```text
interface TaskCardProps {
  ...
  isHighlighted?: boolean;
}

// In TaskCard className
<motion.div
  className={cn(
    ...
    isHighlighted && 'ring-2 ring-primary ring-offset-2 animate-pulse'
  )}
  ...
>
```

---

## File Changes

### Modified Files

| File | Changes |
|------|---------|
| `src/components/agent/AgentTasks.tsx` | Add click handler with navigation using query param |
| `src/components/dashboard/Dashboard.tsx` | Read highlightTask from URL params, pass to MissionQueue, clear after done |
| `src/components/dashboard/MissionQueue.tsx` | Accept highlightTaskId prop, pass to KanbanColumn |
| `src/components/dashboard/KanbanColumn.tsx` | Accept highlightTaskId, pass to matching SortableTaskCard |
| `src/components/dashboard/SortableTaskCard.tsx` | Add scroll-into-view effect, pass highlight to TaskCard |
| `src/components/dashboard/TaskCard.tsx` | Add isHighlighted prop with ring/pulse styling |

---

## Visual Effect

When a task is highlighted:

1. **Scroll**: Card smoothly scrolls into center of viewport
2. **Ring**: Primary-colored ring appears around the card
3. **Pulse**: Subtle pulse animation draws attention
4. **Duration**: Effect lasts 3 seconds then clears
5. **URL Cleanup**: Query param is removed after highlight completes

---

## User Experience

### Flow

1. User is viewing Agent Detail page → Overview tab → Assigned Tasks
2. User clicks on a task in the list
3. Browser navigates to `/` with `?highlightTask=task-123`
4. Dashboard loads with Mission Queue tab active
5. The target task card scrolls into view
6. A glowing ring animation highlights the card for 3 seconds
7. Highlight fades, URL param is cleared

### Edge Cases

- **Task Not Found**: If task was deleted, no highlight applied
- **Different Column**: Works regardless of which Kanban column the task is in
- **Direct URL Access**: Highlighting works even when loading page directly with query param

---

## Implementation Steps

1. Update `TaskCard.tsx` to accept `isHighlighted` prop with ring styling
2. Update `SortableTaskCard.tsx` to handle scroll-into-view and highlight timeout
3. Update `KanbanColumn.tsx` to pass highlight props to correct task
4. Update `MissionQueue.tsx` to accept and forward highlight props
5. Update `Dashboard.tsx` to read URL query param and manage highlight state
6. Update `AgentTasks.tsx` to navigate with query param on task click
7. Test end-to-end: click task in agent view → navigates and highlights in dashboard

