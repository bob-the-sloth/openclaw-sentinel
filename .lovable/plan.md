

# Drag-and-Drop Mission Queue Implementation

Add full Kanban-style drag-and-drop functionality to the Mission Queue, allowing tasks to be dragged between status columns with smooth animations and visual feedback.

---

## Overview

Transform the Mission Queue into a fully interactive Kanban board where tasks can be dragged between columns (INBOX, ASSIGNED, IN_PROGRESS, REVIEW, DONE). The implementation will use `@dnd-kit` - the industry-standard React drag-and-drop library - combined with framer-motion for enhanced animations.

---

## Why @dnd-kit Over Pure Framer-Motion

Framer-motion's `Reorder` component is designed for single-list reordering. For cross-container drag-and-drop (Kanban), `@dnd-kit` provides:

- Purpose-built API for multi-container scenarios
- Collision detection algorithms (rectIntersection, closestCenter)
- Accessibility built-in (keyboard navigation, screen readers)
- Touch device support
- DragOverlay for smooth visual feedback
- Better performance with many items

---

## Implementation Approach

### New Dependencies

```text
@dnd-kit/core       - Core drag and drop primitives
@dnd-kit/sortable   - Sortable preset for lists
@dnd-kit/utilities  - CSS transform utilities
```

### Component Architecture

```text
MissionQueue (DndContext provider)
├── KanbanColumn (useDroppable) × 5
│   ├── SortableContext (for within-column reorder)
│   └── SortableTaskCard (useSortable) × n
└── DragOverlay (floating preview during drag)
```

---

## Detailed Changes

### 1. Install Dependencies

Add `@dnd-kit/core`, `@dnd-kit/sortable`, and `@dnd-kit/utilities` to package.json.

### 2. Refactor MissionQueue Component

Wrap the entire board in `DndContext` to manage drag state:

```text
<DndContext
  sensors={sensors}
  collisionDetection={closestCenter}
  onDragStart={handleDragStart}
  onDragOver={handleDragOver}
  onDragEnd={handleDragEnd}
>
  {columns...}
  <DragOverlay>
    {activeTask && <TaskCard task={activeTask} />}
  </DragOverlay>
</DndContext>
```

### 3. Create KanbanColumn Component

Each column becomes a droppable container:

```text
function KanbanColumn({ status, tasks, ... }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  
  return (
    <div ref={setNodeRef} className={isOver ? 'ring-2 ring-primary' : ''}>
      <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
        {tasks.map(task => <SortableTaskCard key={task.id} task={task} />)}
      </SortableContext>
    </div>
  );
}
```

### 4. Create SortableTaskCard Component

Wrap TaskCard with sortable behavior:

```text
function SortableTaskCard({ task, agent }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = 
    useSortable({ id: task.id });
  
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };
  
  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      <TaskCard task={task} agent={agent} />
    </div>
  );
}
```

### 5. Implement Drag Handlers

Handle the three key events:

**onDragStart**: Track which task is being dragged for overlay

```text
const handleDragStart = (event) => {
  setActiveId(event.active.id);
};
```

**onDragOver**: Handle cross-column movement

```text
const handleDragOver = (event) => {
  const { active, over } = event;
  if (!over) return;
  
  const activeColumn = findColumn(active.id);
  const overColumn = findColumn(over.id) || over.id; // over.id might be column ID
  
  if (activeColumn !== overColumn) {
    // Move task to new column
    onUpdateTaskStatus(active.id, overColumn);
  }
};
```

**onDragEnd**: Finalize the move and clean up

```text
const handleDragEnd = (event) => {
  setActiveId(null);
  const { active, over } = event;
  
  if (!over) return;
  
  // Final status update if needed
  const targetColumn = findColumn(over.id) || over.id;
  onUpdateTaskStatus(active.id, targetColumn);
};
```

### 6. Configure Sensors

Use pointer and keyboard sensors for accessibility:

```text
const sensors = useSensors(
  useSensor(PointerSensor, {
    activationConstraint: { distance: 8 } // Prevent accidental drags
  }),
  useSensor(KeyboardSensor, {
    coordinateGetter: sortableKeyboardCoordinates
  })
);
```

---

## Visual Feedback

### While Dragging

- **Source card**: Semi-transparent (opacity: 0.5)
- **Drag overlay**: Card follows cursor with shadow-glow effect
- **Drop target column**: Subtle highlight ring (ring-2 ring-primary/30)
- **Drop indicator**: Gap appears where card will land

### Animations

Combine @dnd-kit with framer-motion:

```text
- Smooth transform transitions during drag
- Spring physics when card snaps into place
- Layout animations for sibling cards shifting
- Scale effect on drag overlay for "lift" feel
```

---

## File Changes

### New Files

```text
src/components/dashboard/KanbanColumn.tsx    - Droppable column wrapper
src/components/dashboard/SortableTaskCard.tsx - Sortable task card wrapper
```

### Modified Files

```text
package.json                                  - Add @dnd-kit dependencies
src/components/dashboard/MissionQueue.tsx     - Add DndContext, handlers
src/components/dashboard/TaskCard.tsx         - Extract to separate file (optional)
```

---

## Accessibility Features

@dnd-kit provides built-in accessibility:

- **Keyboard navigation**: Space/Enter to pick up, arrow keys to move, Escape to cancel
- **Screen reader announcements**: "Picked up task X", "Dropped in column Y"
- **Focus management**: Proper focus handling during drag operations

---

## Technical Details

### Collision Detection

Using `closestCenter` algorithm - finds the droppable whose center is closest to the dragged item. This works well for Kanban columns.

### State Management

The existing `useOpenClawData` hook's `updateTaskStatus` function already handles status changes. We just need to call it when a task is dropped in a new column.

### Performance Considerations

- DragOverlay renders outside the normal flow for smooth 60fps dragging
- useSortable memoization prevents unnecessary re-renders
- Layout animations are hardware-accelerated via CSS transforms

---

## Implementation Steps

1. **Install @dnd-kit packages** - Add core, sortable, and utilities
2. **Create KanbanColumn component** - Droppable wrapper with visual feedback
3. **Create SortableTaskCard component** - Drag handle and sortable behavior
4. **Refactor MissionQueue** - Add DndContext, sensors, and handlers
5. **Add visual feedback styles** - Dragging states, drop indicators
6. **Test cross-column moves** - Ensure status updates correctly
7. **Add keyboard accessibility** - Test with keyboard navigation

