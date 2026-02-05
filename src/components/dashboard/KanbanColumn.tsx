import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { SortableTaskCard } from "./SortableTaskCard";
import { QuickAddTask } from "./QuickAddTask";
import type { Task, Agent, TaskStatus } from "@/types/openclaw";
import { cn } from "@/lib/utils";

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
        <h3 className="font-semibold text-sm">{label}</h3>
        <Badge
          variant="secondary"
          className="text-xs"
          data-testid={`kanban-count-${status}`}
        >
          {tasks.length}
        </Badge>
      </div>

      {/* Task Cards */}
      <div className="flex-1 space-y-2 overflow-y-auto scrollbar-thin min-h-[100px]">
        <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => (
            <SortableTaskCard
              key={task.id}
              task={task}
              agent={getAgent(task.assignedAgentId)}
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
              "flex items-center justify-center h-24 rounded-lg border-2 border-dashed text-muted-foreground text-sm",
              isOver ? "border-primary/50 bg-primary/10" : "border-border/50",
            )}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            {isOver ? "Drop here" : "No tasks"}
          </motion.div>
        )}

        {/* Quick add task input */}
        <QuickAddTask status={status} onAddTask={onAddTask} />
      </div>
    </motion.div>
  );
}
