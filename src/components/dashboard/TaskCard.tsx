import { motion } from 'framer-motion';
import { formatDistanceToNow } from 'date-fns';
import { GripVertical, Clock, Tag, User, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import type { Task, Agent } from '@/types/openclaw';
import { cn } from '@/lib/utils';

const priorityColors = {
  low: 'bg-muted text-muted-foreground',
  medium: 'bg-secondary text-secondary-foreground',
  high: 'bg-accent/20 text-accent',
  urgent: 'bg-destructive/20 text-destructive',
};

interface TaskCardProps {
  task: Task;
  agent?: Agent;
  isDragging?: boolean;
  isOverlay?: boolean;
  isHighlighted?: boolean;
  onDelete?: (taskId: string) => void;
}

export function TaskCard({ task, agent, isDragging = false, isOverlay = false, isHighlighted = false, onDelete }: TaskCardProps) {
  return (
    <motion.div
      className={cn(
        'group relative bg-card rounded-lg p-3 shadow-soft cursor-grab active:cursor-grabbing',
        'border border-border/50 hover:border-border hover:shadow-soft-lg',
        'transition-shadow duration-200',
        isDragging && 'opacity-50',
        isOverlay && 'shadow-glow scale-105 rotate-2',
        isHighlighted && 'ring-2 ring-primary ring-offset-2 ring-offset-background animate-pulse'
      )}
      layout={!isOverlay}
      initial={false}
      whileHover={!isDragging && !isOverlay ? { y: -2 } : undefined}
      whileTap={!isOverlay ? { scale: 0.98 } : undefined}
    >
      {/* Delete Button */}
      {onDelete && !isOverlay && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete(task.id);
          }}
          className="absolute top-2 right-2 z-10 opacity-0 group-hover:opacity-100 
                     p-1 rounded-full bg-destructive/10 hover:bg-destructive/20 
                     text-destructive transition-all duration-200 hover:scale-110"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}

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
