import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { AnimatedCounter } from "@/components/motion/AnimatedCounter";
import { SortableTaskCard } from "./SortableTaskCard";
import { QuickAddTask } from "./QuickAddTask";
import type { Task, Agent, TaskStatus } from "@/types/openclaw";
import { cn } from "@/lib/utils";

const emptyMessages: Record<TaskStatus, string> = {
  INBOX: "New missions land here",
  ASSIGNED: "Drag tasks here to assign",
  IN_PROGRESS: "Agents will pick up work",
  REVIEW: "Completed work awaiting review",
  DONE: "Nothing finished yet",
};

interface KanbanColumnProps {
  status: TaskStatus;
  label: string;
  colorClass: string;
  tasks: Task[];
  agents: Agent[];
  onAddTask: (title: string, status: TaskStatus) => void;
  onDeleteTask: (taskId: string) => void;
  highlightTaskId?: string | null;
  onHighlightComplete?: () => void;
}

export function KanbanColumn({
  status,
  label,
  colorClass,
  tasks,
  agents,
  onAddTask,
  onDeleteTask,
  highlightTaskId,
  onHighlightComplete,
}: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const taskIds = tasks.map((t) => t.id);

  const getAgent = (agentId?: string) => agents.find((a) => a.id === agentId);

  return (
    <motion.div
      ref={setNodeRef}
      className={cn(
        "flex flex-col w-72 rounded-xl p-3 transition-all duration-200",
        colorClass,
        isOver && "ring-2 ring-primary/50 bg-primary/5",
      )}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      data-testid={`kanban-${status}`}
    >
      {/* Column Header */}
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-sm">{label}</h3>
          <Badge
            variant="secondary"
            className="text-xs tabular-nums"
            data-testid={`kanban-count-${status}`}
          >
            <AnimatedCounter value={tasks.length} className="text-xs" />
          </Badge>
        </div>
        {/* Priority distribution bar */}
        {tasks.length > 0 && (
          <div className="flex gap-0.5 h-1.5">
            {(["urgent", "high", "medium", "low"] as const).map((p) => {
              const count = tasks.filter((t) => t.priority === p).length;
              if (count === 0) return null;
              return (
                <div
                  key={p}
                  className={cn(
                    "rounded-full",
                    p === "urgent" && "bg-destructive",
                    p === "high" && "bg-accent",
                    p === "medium" && "bg-secondary-foreground/40",
                    p === "low" && "bg-muted-foreground/30",
                  )}
                  style={{ width: `${Math.max(count * 6, 4)}px` }}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Task Cards */}
      <div className="flex-1 space-y-2 overflow-y-auto scrollbar-thin min-h-[100px]">
        <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => (
            <SortableTaskCard
              key={task.id}
              task={task}
              agent={getAgent(task.assignedAgentId)}
              agents={agents}
              onDelete={onDeleteTask}
              isHighlighted={task.id === highlightTaskId}
              onHighlightComplete={
                task.id === highlightTaskId ? onHighlightComplete : undefined
              }
            />
          ))}
        </SortableContext>

        {tasks.length === 0 && (
          <motion.div
            className={cn(
              "flex flex-col items-center justify-center h-24 rounded-lg border-2 border-dashed",
              isOver ? "border-primary/50 bg-primary/10" : "border-border/50",
            )}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            {isOver ? (
              <span className="text-sm text-primary font-medium">
                Drop here
              </span>
            ) : (
              <span className="text-xs text-muted-foreground">
                {emptyMessages[status]}
              </span>
            )}
          </motion.div>
        )}

        {/* Quick add task input */}
        <QuickAddTask status={status} onAddTask={onAddTask} />
      </div>
    </motion.div>
  );
}
