import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  DndContext,
  DragOverlay,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragEndEvent,
  type DragOverEvent,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { KanbanColumn } from './KanbanColumn';
import { TaskCard } from './TaskCard';
import { MobileKanbanView } from './MobileKanbanView';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import type { Task, Agent, TaskStatus } from '@/types/openclaw';

interface MissionQueueProps {
  tasks: Task[];
  agents: Agent[];
  onUpdateTaskStatus: (taskId: string, status: TaskStatus) => void;
  onReorderTasks: (activeId: string, overId: string, status: TaskStatus) => void;
  onAddTask: (title: string, status?: TaskStatus) => void;
  onDeleteTask: (taskId: string) => void;
  highlightTaskId?: string | null;
  onHighlightComplete?: () => void;
}

const statusColumns: { id: TaskStatus; label: string; color: string }[] = [
  { id: 'INBOX', label: 'Inbox', color: 'bg-muted' },
  { id: 'ASSIGNED', label: 'Assigned', color: 'bg-role-lead/10' },
  { id: 'IN_PROGRESS', label: 'In Progress', color: 'bg-accent/10' },
  { id: 'REVIEW', label: 'Review', color: 'bg-role-specialist/10' },
  { id: 'DONE', label: 'Done', color: 'bg-status-working/10' },
];

export function MissionQueue({ tasks, agents, onUpdateTaskStatus, onReorderTasks, onAddTask, onDeleteTask, highlightTaskId, onHighlightComplete }: MissionQueueProps) {
  const breakpoint = useBreakpoint();
  const isMobile = breakpoint === "mobile";
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const tasksByStatus = useMemo(() => {
    return statusColumns.reduce((acc, col) => {
      acc[col.id] = tasks
        .filter(t => t.status === col.id)
        .sort((a, b) => a.order - b.order);
      return acc;
    }, {} as Record<TaskStatus, Task[]>);
  }, [tasks]);

  const activeTask = useMemo(() => {
    if (!activeId) return null;
    return tasks.find(t => t.id === activeId);
  }, [activeId, tasks]);

  const activeAgent = useMemo(() => {
    if (!activeTask?.assignedAgentId) return undefined;
    return agents.find(a => a.id === activeTask.assignedAgentId);
  }, [activeTask, agents]);

  // Find which column a task belongs to
  const findColumn = (taskId: string): TaskStatus | null => {
    const task = tasks.find(t => t.id === taskId);
    return task?.status || null;
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeTaskId = active.id as string;
    const overId = over.id as string;

    // Determine target column
    const activeColumn = findColumn(activeTaskId);
    
    // Check if we're over a column directly or over a task in a column
    const isOverColumn = statusColumns.some(col => col.id === overId);
    const overColumn = isOverColumn ? overId as TaskStatus : findColumn(overId);

    if (activeColumn && overColumn && activeColumn !== overColumn) {
      onUpdateTaskStatus(activeTaskId, overColumn);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);

    if (!over) return;

    const activeTaskId = active.id as string;
    const overId = over.id as string;

    // Determine columns
    const activeColumn = findColumn(activeTaskId);
    const isOverColumn = statusColumns.some(col => col.id === overId);
    const targetColumn = isOverColumn ? overId as TaskStatus : findColumn(overId);

    if (!activeColumn || !targetColumn) return;

    // Within-column reorder
    if (activeColumn === targetColumn && !isOverColumn && activeTaskId !== overId) {
      onReorderTasks(activeTaskId, overId, activeColumn);
    }
    // Cross-column move (already handled in onDragOver, but ensure final state)
    else if (activeColumn !== targetColumn) {
      onUpdateTaskStatus(activeTaskId, targetColumn);
    }
  };

  // Mobile: use dedicated mobile view with swipe gestures
  if (isMobile) {
    return (
      <MobileKanbanView
        tasks={tasks}
        agents={agents}
        onUpdateTaskStatus={onUpdateTaskStatus}
        onReorderTasks={onReorderTasks}
        onAddTask={onAddTask}
        onDeleteTask={onDeleteTask}
        highlightTaskId={highlightTaskId}
        onHighlightComplete={onHighlightComplete}
      />
    );
  }

  return (
    <motion.div
      className="flex-1 overflow-x-auto p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4, delay: 0.1 }}
    >
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <div className="flex gap-4 min-w-max h-full">
          {statusColumns.map((column) => (
            <KanbanColumn
              key={column.id}
              status={column.id}
              label={column.label}
              colorClass={column.color}
              tasks={tasksByStatus[column.id]}
              agents={agents}
              onAddTask={onAddTask}
              onDeleteTask={onDeleteTask}
              highlightTaskId={highlightTaskId}
              onHighlightComplete={onHighlightComplete}
            />
          ))}
        </div>

        <DragOverlay>
          {activeTask && (
            <TaskCard
              task={activeTask}
              agent={activeAgent}
              isOverlay
            />
          )}
        </DragOverlay>
      </DndContext>
    </motion.div>
  );
}
