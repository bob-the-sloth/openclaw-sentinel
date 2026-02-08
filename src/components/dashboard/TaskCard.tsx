import { motion } from "framer-motion";
import { formatDistanceToNow } from "date-fns";
import { memo } from "react";
import {
  GripVertical,
  Clock,
  Tag,
  User,
  X,
  MessageSquare,
  Hand,
  GitPullRequest,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "@/components/ui/tooltip";
import type { Task, Agent } from "@/types/openclaw";
import { cn } from "@/lib/utils";
import { TaskDiscussion } from "./TaskDiscussion";

const priorityColors = {
  low: "bg-muted text-muted-foreground",
  medium: "bg-secondary text-secondary-foreground",
  high: "bg-accent/20 text-accent",
  urgent: "bg-destructive/20 text-destructive",
};

interface TaskCardProps {
  task: Task;
  agent?: Agent;
  agents?: Agent[];
  isDragging?: boolean;
  isOverlay?: boolean;
  isHighlighted?: boolean;
  onDelete?: (taskId: string) => void;
}

export const TaskCard = memo(function TaskCard({
  task,
  agent,
  agents = [],
  isDragging = false,
  isOverlay = false,
  isHighlighted = false,
  onDelete,
}: TaskCardProps) {
  const reviewerAgents = task.reviewerAgentIds
    ?.map((id) => agents.find((a) => a.id === id))
    .filter(Boolean) as Agent[] | undefined;

  const assignedByAgent = task.assignedByAgentId
    ? agents.find((a) => a.id === task.assignedByAgentId)
    : undefined;

  const commentCount = task.comments?.length || 0;

  return (
    <TooltipProvider>
      <motion.div
        className={cn(
          "group relative bg-card rounded-lg p-3 shadow-soft cursor-grab active:cursor-grabbing",
          "border border-border/50 hover:border-border hover:shadow-soft-lg",
          "transition-shadow duration-200",
          isDragging && "opacity-50",
          isOverlay && "shadow-glow scale-105 rotate-2",
          isHighlighted &&
            "ring-2 ring-primary ring-offset-2 ring-offset-background animate-pulse",
        )}
        layout={!isOverlay}
        initial={false}
        whileHover={!isDragging && !isOverlay ? { y: -2 } : undefined}
        whileTap={!isOverlay ? { scale: 0.98 } : undefined}
        data-testid={`task-card-${task.id}`}
        role="article"
        aria-label={`Task: ${task.title}, Priority: ${task.priority}`}
      >
        {/* Delete Button */}
        {onDelete && !isOverlay && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete(task.id);
            }}
            className="absolute top-2 right-2 z-10 opacity-30 group-hover:opacity-100
                       p-1 rounded-full bg-destructive/10 hover:bg-destructive/20
                       text-destructive transition-all duration-200 hover:scale-110
                       min-h-[44px] min-w-[44px] flex items-center justify-center -m-2"
            data-testid={`task-delete-${task.id}`}
            aria-label={`Delete task: ${task.title}`}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}

        {/* Drag Handle */}
        <div 
          className="absolute left-1 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-50 transition-opacity"
          aria-hidden="true"
        >
          <GripVertical className="h-4 w-4 text-muted-foreground" />
        </div>

        {/* Priority Badge & Assignment Type */}
        <div className="flex items-center justify-between mb-2 gap-2">
          <Badge
            className={cn("text-xs px-1.5", priorityColors[task.priority])}
          >
            {task.priority}
          </Badge>
          {task.assignmentType && task.assignmentType !== "created" && (
            <Tooltip>
              <TooltipTrigger asChild>
                <div
                  className={cn(
                    "flex items-center gap-1 text-xs",
                    task.assignmentType === "claimed"
                      ? "text-role-integrator"
                      : "text-role-lead",
                  )}
                >
                  {task.assignmentType === "claimed" ? (
                    <Hand className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <GitPullRequest className="h-3 w-3" aria-hidden="true" />
                  )}
                </div>
              </TooltipTrigger>
              <TooltipContent>
                {task.assignmentType === "claimed"
                  ? "Self-claimed task"
                  : assignedByAgent
                    ? `Assigned by ${assignedByAgent.identity.name}`
                    : "Assigned task"}
              </TooltipContent>
            </Tooltip>
          )}
        </div>

        {/* Title */}
        <h4 className="font-medium text-sm mb-1 line-clamp-2">{task.title}</h4>

        {/* Description */}
        <p className="text-xs text-muted-foreground line-clamp-2 mb-3">
          {task.description}
        </p>

        {/* Tags */}
        {task.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-3" role="list" aria-label="Task tags">
            {task.tags.slice(0, 3).map((tag) => (
              <Badge
                key={tag}
                variant="outline"
                className="text-xs px-1.5 py-0"
                role="listitem"
              >
                <Tag className="h-2.5 w-2.5 mr-1" aria-hidden="true" />
                {tag}
              </Badge>
            ))}
            {task.tags.length > 3 && (
              <Badge variant="outline" className="text-xs px-1.5 py-0">
                +{task.tags.length - 3}
              </Badge>
            )}
          </div>
        )}

        {/* Reviewers & Comments */}
        {(reviewerAgents?.length || commentCount > 0) && (
          <div className="flex items-center gap-3 mb-3">
            {reviewerAgents && reviewerAgents.length > 0 && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-muted-foreground">
                      Reviewers:
                    </span>
                    <div className="flex -space-x-1">
                      {reviewerAgents.slice(0, 3).map((reviewer) => (
                        <Avatar
                          key={reviewer.id}
                          className="h-4 w-4 border border-background"
                        >
                          <AvatarFallback className="text-[10px] bg-secondary">
                            {reviewer.identity.emoji}
                          </AvatarFallback>
                        </Avatar>
                      ))}
                      {reviewerAgents.length > 3 && (
                        <div className="h-4 w-4 rounded-full bg-muted flex items-center justify-center text-[10px] border border-background">
                          +{reviewerAgents.length - 3}
                        </div>
                      )}
                    </div>
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  {reviewerAgents.map((r) => r.identity.name).join(", ")}
                </TooltipContent>
              </Tooltip>
            )}
            {commentCount > 0 && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center gap-1 text-muted-foreground">
                    <MessageSquare className="h-3 w-3" aria-hidden="true" />
                    <span className="text-xs">{commentCount}</span>
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  {commentCount} agent comment{commentCount !== 1 ? "s" : ""}
                </TooltipContent>
              </Tooltip>
            )}
          </div>
        )}

        {task.comments && task.comments.length > 0 && (
          <div className="mb-3">
            <TaskDiscussion comments={task.comments} agents={agents} />
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between pt-2 border-t border-border/50">
          {/* Assigned Agent */}
          {agent ? (
            <div className="flex items-center gap-1.5">
              <Avatar className="h-5 w-5">
                <AvatarFallback className="text-xs bg-secondary">
                  {agent.identity.emoji}
                </AvatarFallback>
              </Avatar>
              <span className="text-xs text-muted-foreground truncate max-w-[80px]">
                {agent.identity.name}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1 text-muted-foreground">
              <User className="h-3 w-3" aria-hidden="true" />
              <span className="text-xs">Unassigned</span>
            </div>
          )}

          {/* Time */}
          <div className="flex items-center gap-1 text-muted-foreground">
            <Clock className="h-3 w-3" aria-hidden="true" />
            <time 
              className="text-xs" 
              dateTime={task.createdAt.toISOString()}
              title={task.createdAt.toLocaleString()}
            >
              {formatDistanceToNow(task.createdAt, { addSuffix: false })}
            </time>
          </div>
        </div>
      </motion.div>
    </TooltipProvider>
  );
});
