import { motion, Reorder, AnimatePresence } from 'framer-motion';
import { formatDistanceToNow } from 'date-fns';
import { GripVertical, Clock, Tag, User } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import type { Task, Agent, TaskStatus } from '@/types/openclaw';
import { cn } from '@/lib/utils';

interface MissionQueueProps {
  tasks: Task[];
  agents: Agent[];
  onUpdateTaskStatus: (taskId: string, status: TaskStatus) => void;
}

const statusColumns: { id: TaskStatus; label: string; color: string }[] = [
  { id: 'INBOX', label: 'Inbox', color: 'bg-muted' },
  { id: 'ASSIGNED', label: 'Assigned', color: 'bg-role-lead/10' },
  { id: 'IN_PROGRESS', label: 'In Progress', color: 'bg-accent/10' },
  { id: 'REVIEW', label: 'Review', color: 'bg-role-specialist/10' },
  { id: 'DONE', label: 'Done', color: 'bg-status-working/10' },
];

const priorityColors = {
  low: 'bg-muted text-muted-foreground',
  medium: 'bg-secondary text-secondary-foreground',
  high: 'bg-accent/20 text-accent',
  urgent: 'bg-destructive/20 text-destructive',
};

export function MissionQueue({ tasks, agents, onUpdateTaskStatus }: MissionQueueProps) {
  const getAgent = (agentId?: string) => agents.find(a => a.id === agentId);

  const tasksByStatus = statusColumns.reduce((acc, col) => {
    acc[col.id] = tasks.filter(t => t.status === col.id);
    return acc;
  }, {} as Record<TaskStatus, Task[]>);

  return (
    <motion.div
      className="flex-1 overflow-x-auto p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4, delay: 0.1 }}
    >
      <div className="flex gap-4 min-w-max h-full">
        {statusColumns.map((column, columnIndex) => (
          <motion.div
            key={column.id}
            className={cn(
              'flex flex-col w-72 rounded-xl p-3',
              column.color
            )}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: columnIndex * 0.05 }}
          >
            {/* Column Header */}
            <div className="flex items-center justify-between mb-3 px-1">
              <h3 className="font-semibold text-sm">{column.label}</h3>
              <Badge variant="secondary" className="text-xs">
                {tasksByStatus[column.id].length}
              </Badge>
            </div>

            {/* Task Cards */}
            <div className="flex-1 space-y-2 overflow-y-auto scrollbar-thin">
              <AnimatePresence mode="popLayout">
                {tasksByStatus[column.id].map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    agent={getAgent(task.assignedAgentId)}
                  />
                ))}
              </AnimatePresence>
              
              {tasksByStatus[column.id].length === 0 && (
                <motion.div
                  className="flex items-center justify-center h-24 rounded-lg border-2 border-dashed border-border/50 text-muted-foreground text-sm"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                >
                  No tasks
                </motion.div>
              )}
            </div>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}

interface TaskCardProps {
  task: Task;
  agent?: Agent;
}

function TaskCard({ task, agent }: TaskCardProps) {
  const [isDragging, setIsDragging] = useState(false);

  return (
    <motion.div
      className={cn(
        'group relative bg-card rounded-lg p-3 shadow-soft cursor-grab active:cursor-grabbing',
        'border border-border/50 hover:border-border hover:shadow-soft-lg',
        'transition-shadow duration-200',
        isDragging && 'shadow-glow scale-[1.02]'
      )}
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
      onDragStart={() => setIsDragging(true)}
      onDragEnd={() => setIsDragging(false)}
    >
      {/* Drag Handle */}
      <div className="absolute left-1 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-50 transition-opacity">
        <GripVertical className="h-4 w-4 text-muted-foreground" />
      </div>

      {/* Priority Badge */}
      <div className="flex items-start justify-between mb-2">
        <Badge className={cn('text-[10px] px-1.5', priorityColors[task.priority])}>
          {task.priority}
        </Badge>
      </div>

      {/* Title */}
      <h4 className="font-medium text-sm mb-1 line-clamp-2">
        {task.title}
      </h4>

      {/* Description */}
      <p className="text-xs text-muted-foreground line-clamp-2 mb-3">
        {task.description}
      </p>

      {/* Tags */}
      {task.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-3">
          {task.tags.slice(0, 3).map((tag) => (
            <Badge key={tag} variant="outline" className="text-[10px] px-1.5 py-0">
              <Tag className="h-2.5 w-2.5 mr-1" />
              {tag}
            </Badge>
          ))}
          {task.tags.length > 3 && (
            <Badge variant="outline" className="text-[10px] px-1.5 py-0">
              +{task.tags.length - 3}
            </Badge>
          )}
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between pt-2 border-t border-border/50">
        {/* Assigned Agent */}
        {agent ? (
          <div className="flex items-center gap-1.5">
            <Avatar className="h-5 w-5">
              <AvatarFallback className="text-[10px] bg-secondary">
                {agent.identity.emoji}
              </AvatarFallback>
            </Avatar>
            <span className="text-xs text-muted-foreground truncate max-w-[80px]">
              {agent.identity.name}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-1 text-muted-foreground">
            <User className="h-3 w-3" />
            <span className="text-xs">Unassigned</span>
          </div>
        )}

        {/* Time */}
        <div className="flex items-center gap-1 text-muted-foreground">
          <Clock className="h-3 w-3" />
          <span className="text-[10px]">
            {formatDistanceToNow(task.createdAt, { addSuffix: false })}
          </span>
        </div>
      </div>
    </motion.div>
  );
}
