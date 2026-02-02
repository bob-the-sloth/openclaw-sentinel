

# Delete Tasks from Kanban Board

Add a delete button that appears on hover for each task card, allowing users to quickly remove tasks from the Kanban board.

---

## Overview

Each task card will display a subtle trash/delete icon button in the top-right corner when hovered. Clicking the button will remove the task from the board with a smooth exit animation. A confirmation is not required for quick deletion flow, but the action will be logged to the activity feed.

---

## User Experience

### Interaction Flow

1. User hovers over a task card
2. A delete button (X or trash icon) fades in at the top-right corner
3. Clicking the button immediately removes the task
4. Task fades out with a brief animation
5. Activity feed shows "Task deleted" event

### Visual Design

- **Button Position**: Top-right corner, overlapping the card edge slightly
- **Icon**: X icon (simple and clear) or Trash2 icon
- **Style**: Small, circular button with destructive hover state
- **Animation**: Fade in on card hover, scale on button hover

---

## Technical Implementation

### 1. Add `deleteTask` Function to Data Hook

Create a new function in `useOpenClawData.ts`:

```text
const deleteTask = useCallback((taskId: string) => {
  setState(prev => {
    const task = prev.tasks.find(t => t.id === taskId);
    if (!task) return prev;

    const newActivity: ActivityEvent = {
      id: `activity-${Date.now()}`,
      type: 'task_updated',
      title: 'Task deleted',
      description: `"${task.title}" was removed`,
      timestamp: new Date(),
    };

    return {
      ...prev,
      tasks: prev.tasks.filter(t => t.id !== taskId),
      activities: [newActivity, ...prev.activities].slice(0, 50),
      systemStatus: {
        ...prev.systemStatus,
        tasksInQueue: prev.tasks.filter(t => 
          t.id !== taskId && t.status !== 'DONE'
        ).length,
      },
    };
  });
}, []);
```

### 2. Update TaskCard Component

Add a delete button that appears on hover:

```text
// Add to TaskCard props
onDelete?: (taskId: string) => void;

// Add button in top-right corner (inside the card)
{onDelete && (
  <button
    onClick={(e) => {
      e.stopPropagation(); // Prevent drag activation
      onDelete(task.id);
    }}
    className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 
               p-1 rounded-full bg-destructive/10 hover:bg-destructive/20 
               text-destructive transition-all duration-200"
  >
    <X className="h-3.5 w-3.5" />
  </button>
)}
```

Key considerations:
- Use `e.stopPropagation()` to prevent the click from triggering drag
- Only render when `onDelete` is provided (not in DragOverlay)
- Position absolute in top-right corner
- Fade in/out with opacity transition

### 3. Update SortableTaskCard Component

Pass the `onDelete` prop through to TaskCard:

```text
interface SortableTaskCardProps {
  task: Task;
  agent?: Agent;
  onDelete?: (taskId: string) => void;
}

// Pass to TaskCard
<TaskCard 
  task={task} 
  agent={agent} 
  isDragging={isDragging}
  onDelete={onDelete}
/>
```

### 4. Wire Props Through Component Tree

Update the prop flow:

```text
Dashboard
  └─ MissionQueue (onDeleteTask prop)
       └─ KanbanColumn (onDeleteTask prop)
            └─ SortableTaskCard (onDelete prop)
                 └─ TaskCard (onDelete prop)
```

---

## File Changes

### Modified Files

| File | Changes |
|------|---------|
| `src/hooks/useOpenClawData.ts` | Add `deleteTask` function |
| `src/components/dashboard/TaskCard.tsx` | Add delete button with hover visibility |
| `src/components/dashboard/SortableTaskCard.tsx` | Accept and pass `onDelete` prop |
| `src/components/dashboard/KanbanColumn.tsx` | Accept and pass `onDeleteTask` prop |
| `src/components/dashboard/MissionQueue.tsx` | Accept and pass `onDeleteTask` prop |
| `src/components/dashboard/Dashboard.tsx` | Pass `deleteTask` to MissionQueue |

---

## Preventing Drag Conflicts

The delete button must not interfere with drag-and-drop:

1. **`stopPropagation()`**: Prevents click from bubbling to drag listeners
2. **Pointer events**: Button has full pointer events while card is draggable
3. **Not in overlay**: Delete button is hidden in DragOverlay (isOverlay prop)

---

## Animation Details

### Delete Button

- **Enter**: `opacity-0 → opacity-100` over 150ms on group hover
- **Hover**: Scale up slightly, darker background

### Card Exit (optional enhancement)

Using framer-motion's AnimatePresence if desired:
- **Exit**: `opacity: 0, scale: 0.95, height: 0` over 200ms

For simplicity, initial implementation will use instant removal. Exit animation can be added as a future enhancement.

---

## Activity Feed Integration

When a task is deleted, log an activity event:

```text
{
  type: 'task_updated',
  title: 'Task deleted',
  description: '"Task title" was removed',
  timestamp: new Date()
}
```

Note: Using `task_updated` type since there's no dedicated `task_deleted` type in the current ActivityType union.

---

## Implementation Steps

1. Add `deleteTask` function to `useOpenClawData` hook
2. Update `TaskCard` with delete button and `onDelete` prop
3. Update `SortableTaskCard` to pass `onDelete` prop
4. Update `KanbanColumn` to accept and pass `onDeleteTask`
5. Update `MissionQueue` to accept and pass `onDeleteTask`
6. Wire `deleteTask` from Dashboard to MissionQueue
7. Test that delete works without triggering drag

