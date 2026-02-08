import { useState, useMemo, useCallback, useEffect } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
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
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { SortableTaskCard } from "./SortableTaskCard";
import { TaskCard } from "./TaskCard";
import { QuickAddTask } from "./QuickAddTask";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Task, Agent, TaskStatus } from "@/types/openclaw";

interface MobileKanbanViewProps {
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
  { id: "INBOX", label: "Inbox", color: "bg-muted" },
  { id: "ASSIGNED", label: "Assigned", color: "bg-role-lead/20" },
  { id: "IN_PROGRESS", label: "In Progress", color: "bg-accent/20" },
  { id: "REVIEW", label: "Review", color: "bg-role-specialist/20" },
  { id: "DONE", label: "Done", color: "bg-status-working/20" },
];

export function MobileKanbanView({
  tasks,
  agents,
  onUpdateTaskStatus,
  onReorderTasks,
  onAddTask,
  onDeleteTask,
  highlightTaskId,
  onHighlightComplete,
}: MobileKanbanViewProps) {
  const [activeColumnIndex, setActiveColumnIndex] = useState(0);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [dragStartX, setDragStartX] = useState(0);
  const reduceMotion = useReducedMotion();

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const activeColumn = statusColumns[activeColumnIndex];

  const tasksByStatus = useMemo(() => {
    return statusColumns.reduce((acc, col) => {
      acc[col.id] = tasks
        .filter((t) => t.status === col.id)
        .sort((a, b) => a.order - b.order);
      return acc;
    }, {} as Record<TaskStatus, Task[]>);
  }, [tasks]);

  const activeTask = useMemo(() => {
    if (!activeId) return null;
    return tasks.find((t) => t.id === activeId);
  }, [activeId, tasks]);

  const activeAgent = useMemo(() => {
    if (!activeTask?.assignedAgentId) return undefined;
    return agents.find((a) => a.id === activeTask.assignedAgentId);
  }, [activeTask, agents]);

  const columnTasks = tasksByStatus[activeColumn.id];
  const taskIds = columnTasks.map((t) => t.id);

  // Navigate columns
  const navigateColumn = useCallback(
    (direction: number) => {
      setActiveColumnIndex((prev) => {
        const next = prev + direction;
        if (next < 0) return 0;
        if (next >= statusColumns.length) return statusColumns.length - 1;
        return next;
      });
    },
    []
  );

  // Swipe gesture handling
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    setDragStartX(e.touches[0].clientX);
  }, []);

  const handleTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      const endX = e.changedTouches[0].clientX;
      const diff = endX - dragStartX;
      const threshold = 80;

      if (Math.abs(diff) > threshold) {
        if (diff > 0) {
          navigateColumn(-1);
        } else {
          navigateColumn(1);
        }
      }
    },
    [dragStartX, navigateColumn]
  );

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        navigateColumn(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        navigateColumn(1);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [navigateColumn]);

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);

    if (!over) return;

    const activeTaskId = active.id as string;
    const overId = over.id as string;

    if (activeTaskId !== overId) {
      onReorderTasks(activeTaskId, overId, activeColumn.id);
    }
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Column Tabs */}
      <div
        className="flex border-b border-border bg-background/80 backdrop-blur-sm sticky top-0 z-10"
        role="tablist"
        aria-label="Kanban columns"
      >
        {statusColumns.map((column, index) => {
          const count = tasksByStatus[column.id].length;
          const isActive = index === activeColumnIndex;

          return (
            <button
              key={column.id}
              role="tab"
              aria-selected={isActive}
              aria-controls={`column-${column.id}`}
              onClick={() => setActiveColumnIndex(index)}
              className={cn(
                "flex-1 py-3 px-2 text-xs font-medium transition-colors touch-target",
                "flex items-center justify-center gap-1.5",
                "border-b-2",
                isActive
                  ? "border-accent text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              <span className="truncate">{column.label}</span>
              {count > 0 && (
                <Badge
                  variant="secondary"
                  className={cn(
                    "h-5 min-w-5 px-1.5 text-xs",
                    isActive && column.color
                  )}
                >
                  {count}
                </Badge>
              )}
            </button>
          );
        })}
      </div>

      {/* Swipeable Column Content */}
      <div
        className="flex-1 overflow-hidden relative"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeColumn.id}
            id={`column-${activeColumn.id}`}
            role="tabpanel"
            aria-labelledby={activeColumn.id}
            className="absolute inset-0 flex flex-col overflow-y-auto p-4"
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduceMotion ? { opacity: 1 } : { opacity: 0, x: -50 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          >
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragStart={handleDragStart}
              onDragEnd={handleDragEnd}
            >
              <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
                <div className="space-y-3">
                  {columnTasks.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                      <p className="text-sm">No tasks in {activeColumn.label}</p>
                      <p className="text-xs mt-1">
                        {activeColumn.id === "INBOX"
                          ? "Add a task below"
                          : "Drag tasks here or swipe to navigate"}
                      </p>
                    </div>
                  ) : (
                    columnTasks.map((task) => (
                      <SortableTaskCard
                        key={task.id}
                        task={task}
                        agent={agents.find((a) => a.id === task.assignedAgentId)}
                        onDelete={onDeleteTask}
                        isHighlighted={task.id === highlightTaskId}
                        onHighlightComplete={onHighlightComplete}
                      />
                    ))
                  )}
                </div>
              </SortableContext>

              <DragOverlay>
                {activeTask && (
                  <TaskCard task={activeTask} agent={activeAgent} isOverlay />
                )}
              </DragOverlay>
            </DndContext>

            {/* Quick Add for current column */}
            <div className="mt-4 pt-4 border-t border-border/50">
              <QuickAddTask
                status={activeColumn.id}
                onAddTask={onAddTask}
              />
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Swipe Hint */}
      <div className="flex items-center justify-center py-2 text-xs text-muted-foreground bg-background/50 border-t border-border/50">
        <span>← Swipe to navigate →</span>
      </div>
    </div>
  );
}
