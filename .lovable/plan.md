

# Undo Delete Task with Toast Notification

Add the ability to undo task deletion via a toast notification, ensuring that if undone quickly, the activity feed is not affected.

---

## Overview

When a user deletes a task, instead of immediately removing it permanently, the system will:
1. Remove the task from the visible list (appears deleted)
2. Show a toast notification with "Undo" button
3. If user clicks Undo quickly, restore the task without logging any activity
4. If the toast times out, the deletion becomes permanent and the activity is logged

This "soft delete" approach ensures a clean undo experience without polluting the activity feed.

---

## Technical Approach

### Strategy: Delayed Activity Logging

Rather than logging the deletion immediately and then logging a "restored" event on undo (which clutters the feed), we delay logging the deletion until the undo window closes:

1. **Delete**: Remove task from array, store in pending deletion state
2. **Show Toast**: Display toast with 5-second undo window
3. **Undo Path**: Restore task from pending state, clear pending, dismiss toast - no activity logged
4. **Timeout Path**: After toast closes without undo, log the deletion activity

---

## Implementation Details

### 1. Add Pending Deletion State to Hook

Track pending deletions in the hook state:

```text
interface PendingDeletion {
  task: Task;
  timeoutId: ReturnType<typeof setTimeout>;
}

// Add to state
pendingDeletions: Map<string, PendingDeletion>
```

### 2. Modify `deleteTask` to Support Undo

The `deleteTask` function will:
- Remove task from tasks array immediately
- Store task in pending deletions
- Return the task data for the toast to use
- NOT log activity yet

```text
const deleteTask = useCallback((taskId: string): Task | null => {
  let deletedTask: Task | null = null;
  
  setState(prev => {
    const task = prev.tasks.find(t => t.id === taskId);
    if (!task) return prev;
    
    deletedTask = task;
    
    // Remove from tasks but DON'T log activity yet
    return {
      ...prev,
      tasks: prev.tasks.filter(t => t.id !== taskId),
      systemStatus: {
        ...prev.systemStatus,
        tasksInQueue: prev.tasks.filter(t => 
          t.id !== taskId && t.status !== 'DONE'
        ).length,
      },
    };
  });
  
  return deletedTask;
});
```

### 3. Add `restoreTask` Function

New function to restore a deleted task:

```text
const restoreTask = useCallback((task: Task) => {
  setState(prev => ({
    ...prev,
    tasks: [...prev.tasks, task],
    systemStatus: {
      ...prev.systemStatus,
      tasksInQueue: prev.tasks.filter(t => t.status !== 'DONE').length + 
        (task.status !== 'DONE' ? 1 : 0),
    },
  }));
});
```

### 4. Add `confirmTaskDeletion` Function

Called when the undo window closes to log the activity:

```text
const confirmTaskDeletion = useCallback((task: Task) => {
  setState(prev => ({
    ...prev,
    activities: [{
      id: `activity-${Date.now()}`,
      type: 'task_updated',
      title: 'Task deleted',
      description: `"${task.title}" was removed`,
      timestamp: new Date(),
    }, ...prev.activities].slice(0, 50),
  }));
});
```

### 5. Update Delete Handler in Dashboard

Coordinate the delete flow with toast:

```text
const handleDeleteTask = useCallback((taskId: string) => {
  const deletedTask = deleteTask(taskId);
  if (!deletedTask) return;
  
  toast({
    title: "Task deleted",
    description: `"${deletedTask.title}" was removed`,
    action: (
      <ToastAction altText="Undo" onClick={() => {
        restoreTask(deletedTask);
      }}>
        Undo
      </ToastAction>
    ),
    onOpenChange: (open) => {
      // When toast closes (not by undo), confirm deletion
      if (!open) {
        confirmTaskDeletion(deletedTask);
      }
    },
  });
});
```

### 6. Handle Undo Click vs Toast Dismiss

The toast's `onOpenChange` fires when the toast closes. We need to track whether the undo was clicked:

```text
// Use a ref or flag to track if undo was clicked
let undoClicked = false;

action: (
  <ToastAction onClick={() => {
    undoClicked = true;
    restoreTask(deletedTask);
  }}>Undo</ToastAction>
),
onOpenChange: (open) => {
  if (!open && !undoClicked) {
    confirmTaskDeletion(deletedTask);
  }
}
```

---

## File Changes

### Modified Files

| File | Changes |
|------|---------|
| `src/hooks/useOpenClawData.ts` | Modify `deleteTask` to return task, add `restoreTask` and `confirmTaskDeletion` functions |
| `src/components/dashboard/Dashboard.tsx` | Create `handleDeleteTask` wrapper that shows toast with undo, pass to MissionQueue |

---

## Toast Configuration

Using the existing shadcn toast system:

- **Duration**: ~5 seconds (adjustable via toast hook)
- **Position**: Bottom-right (default)
- **Action Button**: "Undo" button using `ToastAction` component
- **Styling**: Default variant (not destructive) for recoverable action

---

## Edge Cases

### Multiple Quick Deletions

If user deletes multiple tasks rapidly:
- Each deletion triggers its own toast
- Each toast has independent undo functionality
- The toast stack handles display (shadcn limits to 1 toast by default, newest replaces)
- Consider increasing `TOAST_LIMIT` if needed for this feature

### Task Already Restored

If somehow restore is called twice:
- Check if task already exists before adding
- Prevent duplicate entries

---

## User Experience

### Flow A: User Undoes Deletion
1. User clicks delete button on task card
2. Task disappears from board
3. Toast appears: "Task deleted - [task title]" with Undo button
4. User clicks Undo within 5 seconds
5. Task reappears in its original column
6. Toast dismisses
7. Activity feed shows nothing (clean undo)

### Flow B: User Does Not Undo
1. User clicks delete button on task card  
2. Task disappears from board
3. Toast appears with Undo button
4. Toast auto-dismisses after 5 seconds
5. "Task deleted" activity event is logged to feed
6. Deletion is permanent

---

## Implementation Steps

1. Add `restoreTask` function to `useOpenClawData` hook
2. Add `confirmTaskDeletion` function to hook  
3. Modify `deleteTask` to return the deleted task and skip activity logging
4. Update Dashboard to create `handleDeleteTask` wrapper with toast logic
5. Import toast and ToastAction in Dashboard
6. Pass `handleDeleteTask` instead of `deleteTask` to MissionQueue
7. Test undo works without activity logging
8. Test non-undo path logs activity after timeout

