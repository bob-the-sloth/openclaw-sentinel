

# Quick-Add Task Input for Kanban Board

Add the ability to create new tasks directly from each Kanban column with a quick-add input field that expands on click, allowing fast task creation without leaving the board.

---

## Overview

Each Kanban column will have a "+" button at the bottom that expands into an inline input form. Users can quickly type a task title and press Enter to create the task directly in that column. The form will collapse after creation or on blur, keeping the interface clean.

---

## User Experience

### Interaction Flow

1. User sees a subtle "+ Add task" button at the bottom of each column
2. Clicking expands an inline input field with placeholder "Task title..."
3. User types task title and presses Enter (or clicks a submit button)
4. Task is created in that column with default values
5. Input clears and stays open for rapid multi-task entry
6. Clicking outside or pressing Escape collapses the input

### Visual Design

- Collapsed: Ghost button with Plus icon, matches column style
- Expanded: Compact input with subtle border, auto-focused
- Submit via Enter key or small button
- Cancel via Escape or clicking outside
- Success: Brief animation as new task appears at bottom of column

---

## Technical Implementation

### 1. Create `addTask` Function in Data Hook

Add a new function to `useOpenClawData.ts` that creates a task:

```text
const addTask = useCallback((title: string, status: TaskStatus) => {
  const newTask: Task = {
    id: `task-${Date.now()}`,
    title: title.trim(),
    description: '',
    status,
    priority: 'medium',
    tags: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    order: calculateMaxOrder(status) + 1,
  };
  
  setState(prev => ({
    ...prev,
    tasks: [...prev.tasks, newTask],
    activities: [createActivity, ...prev.activities],
    systemStatus: { ...prev.systemStatus, tasksInQueue: ... },
  }));
}, []);
```

### 2. Create `QuickAddTask` Component

New component for the inline task creation form:

```text
src/components/dashboard/QuickAddTask.tsx

Props:
- status: TaskStatus (which column to add to)
- onAddTask: (title: string, status: TaskStatus) => void

State:
- isExpanded: boolean (show input or button)
- title: string (input value)

Features:
- Collapsible input field
- Auto-focus when expanded
- Enter to submit, Escape to cancel
- Click-outside to collapse
- Input validation (non-empty title)
- Animated expand/collapse with framer-motion
```

### 3. Update `KanbanColumn` Component

Add the QuickAddTask component at the bottom of each column:

```text
<div className="flex-1 space-y-2 overflow-y-auto ...">
  <SortableContext ...>
    {tasks.map(...)}
  </SortableContext>
  
  {/* Empty state if no tasks */}
  
  {/* Quick add input */}
  <QuickAddTask status={status} onAddTask={onAddTask} />
</div>
```

### 4. Wire Props Through Components

Pass the new `addTask` function through the component tree:

```text
Dashboard
  └─ MissionQueue (onAddTask prop)
       └─ KanbanColumn (onAddTask prop)
            └─ QuickAddTask (calls onAddTask)
```

---

## Component Design: QuickAddTask

### Collapsed State (Button)

```text
┌─────────────────────────────────────┐
│  + Add task                         │
└─────────────────────────────────────┘
```

- Ghost button with subtle dashed border
- Plus icon + "Add task" text
- Matches the "No tasks" empty state styling

### Expanded State (Input)

```text
┌─────────────────────────────────────┐
│ [Enter task title...              ] │
└─────────────────────────────────────┘
```

- Input with placeholder
- Auto-focused on expand
- Submits on Enter
- Optional small submit icon button

### Animation

- AnimatePresence for smooth expand/collapse
- Height animation from 0 to full
- Opacity fade for content
- Focus ring on input

---

## File Changes

### New Files

| File | Description |
|------|-------------|
| `src/components/dashboard/QuickAddTask.tsx` | Collapsible quick-add input component |

### Modified Files

| File | Changes |
|------|---------|
| `src/hooks/useOpenClawData.ts` | Add `addTask` function |
| `src/components/dashboard/Dashboard.tsx` | Pass `addTask` to MissionQueue |
| `src/components/dashboard/MissionQueue.tsx` | Accept `onAddTask` prop, pass to columns |
| `src/components/dashboard/KanbanColumn.tsx` | Accept `onAddTask` prop, render QuickAddTask |

---

## Input Validation

Following security best practices:

- Trim whitespace from input
- Require non-empty title (minimum 1 character after trim)
- Maximum title length: 200 characters
- Sanitize input (no HTML allowed in title)
- Display inline error for empty submission attempts

---

## Activity Feed Integration

When a task is created, add an activity event:

```text
{
  type: 'task_created',
  title: 'New task created',
  description: '"Task title" added to Inbox'
}
```

---

## Keyboard Shortcuts

- **Enter**: Submit task (if title is non-empty)
- **Escape**: Cancel and collapse input
- **Tab**: Move focus (natural browser behavior)

---

## Implementation Steps

1. Add `addTask` function to `useOpenClawData` hook with validation
2. Create `QuickAddTask` component with collapsible input
3. Update `KanbanColumn` to include QuickAddTask at bottom
4. Wire props through MissionQueue and Dashboard
5. Add animations for expand/collapse
6. Test keyboard navigation and edge cases

