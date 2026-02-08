import { motion } from "framer-motion";
import { formatDistanceToNow } from "date-fns";
import { memo } from "react";
import {
  MessageSquare,
  CheckCircle2,
  PlayCircle,
  AlertCircle,
  Zap,
  Brain,
  FileText,
  AtSign,
  ThumbsUp,
  AlertTriangle,
  GitPullRequest,
  Hand,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import type { ActivityEvent, Agent } from "@/types/openclaw";
import { cn } from "@/lib/utils";

const activityIcons = {
  task_created: AlertCircle,
  task_updated: PlayCircle,
  task_completed: CheckCircle2,
  agent_status_changed: Zap,
  session_started: PlayCircle,
  session_ended: CheckCircle2,
  skill_enabled: Zap,
  skill_disabled: AlertCircle,
  comment_added: MessageSquare,
  decision_made: Brain,
  memory_updated: FileText,
  agent_mentioned: AtSign,
  agent_review: GitPullRequest,
  agent_approved: ThumbsUp,
  agent_challenged: AlertTriangle,
  agent_delegated: GitPullRequest,
  agent_claimed: Hand,
};

const activityColors = {
  task_created: "text-accent",
  task_updated: "text-role-lead",
  task_completed: "text-status-working",
  agent_status_changed: "text-role-specialist",
  session_started: "text-role-lead",
  session_ended: "text-muted-foreground",
  skill_enabled: "text-status-working",
  skill_disabled: "text-status-offline",
  comment_added: "text-foreground",
  decision_made: "text-role-specialist",
  memory_updated: "text-role-integrator",
  agent_mentioned: "text-accent",
  agent_review: "text-role-specialist",
  agent_approved: "text-status-working",
  agent_challenged: "text-destructive",
  agent_delegated: "text-role-lead",
  agent_claimed: "text-role-integrator",
};

interface ActivityCardProps {
  activity: ActivityEvent;
  agent?: Agent;
}

export const ActivityCard = memo(function ActivityCard({ activity, agent }: ActivityCardProps) {
  const Icon = activityIcons[activity.type];
  const colorClass = activityColors[activity.type];

  return (
    <motion.article
      className="group relative flex gap-3 rounded-lg p-3 bg-secondary/30 hover:bg-secondary/60 transition-colors h-[76px]"
      layout
      initial={{ opacity: 0, y: -10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.98 }}
      transition={{ type: "spring", stiffness: 400, damping: 30 }}
      aria-label={`${activity.type.replace(/_/g, ' ')}: ${activity.description}`}
    >
      {/* Icon */}
      <div className={cn("shrink-0 mt-0.5", colorClass)} aria-hidden="true">
        <Icon className="h-4 w-4" />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm leading-relaxed">{activity.description}</p>
        </div>

        <div className="flex items-center gap-2 mt-2">
          {agent && (
            <div className="flex items-center gap-1.5">
              <Avatar className="h-5 w-5">
                <AvatarFallback className="text-[10px] bg-secondary">
                  {agent.identity.emoji}
                </AvatarFallback>
              </Avatar>
              <span className="text-xs text-muted-foreground">
                {agent.identity.name}
              </span>
            </div>
          )}
          <time 
            className="text-xs text-muted-foreground"
            dateTime={activity.timestamp.toISOString()}
            title={activity.timestamp.toLocaleString()}
          >
            {formatDistanceToNow(activity.timestamp, { addSuffix: true })}
          </time>
        </div>
      </div>
    </motion.article>
  );
});
