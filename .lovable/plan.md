

# Within-Column Task Reordering

Add the ability to drag and reorder tasks within the same status column, so users can prioritize and organize their work in a custom order.

---

## Overview

Currently, tasks can be moved between columns (changing status), but the order within each column is determined by the original array order. This feature will allow users to drag tasks up and down within the same column to set custom priority ordering.

---

## Technical Approach

### Option: Add `order` Field to Tasks

Add a numeric `order` field to each task that determines sort position within its column. When tasks are reordered, update the order values to reflect the new positions.

Benefits:
- Persists with task data
- Simple to sort and filter
- Clear mental model

---

## Implementation Details

### 1. Update Task Type

Add an `order` field to track position within column:

```text
interface Task {
  id: string;
  title: string;
  // ... existing fields
  order: number;  // NEW: Position within status column
}
```

### 2. Update Mock Data

Assign initial order values to all mock tasks based on their position in the array. Tasks will be sorted by `order` within each column.

### 3. Add `reorderTasks` Function to Hook

Create a new function in `useOpenClawData` that handles within-column reordering:

```text
const reorderTasks = useCallback((
  activeId: string, 
  overId: string, 
  status: TaskStatus
) => {
  // Get tasks in this column, sorted by order
  // Find indices of active and over tasks
  // Use arrayMove to get new order
  // Update order values for affected tasks
});
```

### 4. Update MissionQueue Component

Modify the drag handlers to detect within-column moves:

```text
handleDragEnd:
- If activeColumn === overColumn:
  - Call reorderTasks(activeId, overId, column)
- Else:
  - Call updateTaskStatus (existing behavior)
```

Import `arrayMove` from `@dnd-kit/sortable` to handle array reordering.

### 5. Update `tasksByStatus` Memoization

Sort tasks by their `order` field when grouping by status:

```text
acc[col.id] = tasks
  .filter(t => t.status === col.id)
  .sort((a, b) => a.order - b.order);
```

---

## Drag Detection Logic

```text
onDragEnd(active, over):
  1. Get activeColumn = findColumn(active.id)
  2. Get overColumn = findColumn(over.id) OR over.id if it's a column ID
  
  3. If activeColumn === overColumn AND over.id is a task (not column):
     → Within-column reorder: reorderTasks()
  
  4. Else if activeColumn !== overColumn:
     → Cross-column move: updateTaskStatus()
```

---

## Order Value Strategy

When reordering tasks within a column:

1. Get all tasks in the column sorted by current order
2. Find the old index (where task was) and new index (where it should go)
3. Use `arrayMove` to get the new array order
4. Reassign sequential order values (0, 1, 2, ...) to each task

This ensures order values stay clean integers without gaps or decimals.

---

## File Changes

### Modified Files

| File | Changes |
|------|---------|
| `src/types/openclaw.ts` | Add `order: number` to `Task` interface |
| `src/data/mockData.ts` | Add `order` values to all mock tasks |
| `src/hooks/useOpenClawData.ts` | Add `reorderTasks` function |
| `src/components/dashboard/MissionQueue.tsx` | Update `handleDragEnd` to detect and handle reordering, add `arrayMove` import |
| `src/components/dashboard/Dashboard.tsx` | Pass `reorderTasks` to `MissionQueue` |

---

## Animation Behavior

The existing `@dnd-kit` setup already handles the visual reordering:

- `SortableContext` with `verticalListSortingStrategy` animates gaps
- Sibling cards shift smoothly as you drag
- `useSortable` applies transform during drag
- Layout animations show final positions

No additional animation work needed - it's already configured.

---

## Activity Feed Integration

When tasks are reordered, add an activity event:

```text
{
  type: 'task_updated',
  title: 'Task reordered',
  description: '"Task name" moved in Review column'
}
```

---

## Implementation Steps

1. Add `order` field to `Task` type
2. Update mock tasks with sequential order values
3. Add `reorderTasks` function to `useOpenClawData` hook
4. Update `MissionQueue` to sort by order and handle reorder events
5. Update props flow from Dashboard to MissionQueue
6. Test reordering within columns
7. Verify cross-column moves still work

