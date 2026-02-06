import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { formatDistanceToNow } from "date-fns";
import {
  MessageSquare,
  CheckCircle2,
  PlayCircle,
  AlertCircle,
  Zap,
  Brain,
  FileText,
  Clock,
  AtSign,
  ThumbsUp,
  AlertTriangle,
  GitPullRequest,
  Hand,
  PanelRightOpen,
  PanelRightClose,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  StaggerContainer,
  StaggerItem,
} from "@/components/motion/AnimatedContainers";
import { VirtualList } from "@/components/ui/virtual-list";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import type { ActivityEvent, Agent } from "@/types/openclaw";
import { cn } from "@/lib/utils";

interface ActivityFeedProps {
  activities: ActivityEvent[];
  agents: Agent[];
  isOpen?: boolean;
  onToggle?: () => void;
}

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
  // Agent collaboration types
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
  // Agent collaboration types
  agent_mentioned: "text-accent",
  agent_review: "text-role-specialist",
  agent_approved: "text-status-working",
  agent_challenged: "text-destructive",
  agent_delegated: "text-role-lead",
  agent_claimed: "text-role-integrator",
};

type FilterTab = "all" | "tasks" | "collaboration" | "decisions" | "status";

const filterMap: Record<FilterTab, ActivityEvent["type"][]> = {
  all: [],
  tasks: ["task_created", "task_updated", "task_completed"],
  collaboration: [
    "comment_added",
    "agent_mentioned",
    "agent_review",
    "agent_approved",
    "agent_challenged",
    "agent_delegated",
    "agent_claimed",
  ],
  decisions: ["decision_made"],
  status: [
    "agent_status_changed",
    "skill_enabled",
    "skill_disabled",
    "session_started",
    "session_ended",
  ],
};

export function ActivityFeed({
  activities,
  agents,
  isOpen = true,
  onToggle,
}: ActivityFeedProps) {
  const [filter, setFilter] = useState<FilterTab>("all");
  const [isPaused, setIsPaused] = useState(false);
  const reduceMotion = useReducedMotion();

  const getAgent = (agentId?: string) => agents.find((a) => a.id === agentId);

  const filteredActivities =
    filter === "all"
      ? activities
      : activities.filter((a) => filterMap[filter].includes(a.type));

  const recentCount = activities.length;

  // Collapsed state — thin toggle strip
  if (!isOpen) {
    return (
      <div className="flex flex-col items-center border-l border-border bg-card w-10 h-full">
        <Button
          variant="ghost"
          size="icon"
          className="mt-3 h-8 w-8 relative"
          onClick={onToggle}
          aria-label="Open activity feed"
        >
          <PanelRightOpen className="h-4 w-4" />
          {recentCount > 0 && (
            <Badge
              variant="secondary"
              className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 text-xs"
            >
              {recentCount > 99 ? "99+" : recentCount}
            </Badge>
          )}
        </Button>
      </div>
    );
  }

  return (
    <motion.div
      className="flex flex-col h-full border-l border-border bg-card"
      style={{ width: "var(--activity-width, 360px)" }}
      initial={{ x: 20, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.4, ease: [0.25, 0.1, 0.25, 1] }}
    >
      {/* Header */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-sm">Activity Feed</h2>
          <div className="flex items-center gap-2">
            <motion.div
              className="flex items-center gap-1 text-xs text-muted-foreground"
              animate={{ opacity: isPaused ? 1 : 0.5 }}
            >
              <Clock className="h-3 w-3" />
              <span>{isPaused ? "Paused" : "Live"}</span>
            </motion.div>
            {onToggle && (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={onToggle}
                aria-label="Close activity feed"
              >
                <PanelRightClose className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        <Tabs value={filter} onValueChange={(v) => setFilter(v as FilterTab)}>
          <TabsList className="grid w-full grid-cols-5 h-8">
            <TabsTrigger value="all" className="text-xs">
              All
            </TabsTrigger>
            <TabsTrigger value="tasks" className="text-xs">
              Tasks
            </TabsTrigger>
            <TabsTrigger value="collaboration" className="text-xs">
              Collab
            </TabsTrigger>
            <TabsTrigger value="decisions" className="text-xs">
              Decisions
            </TabsTrigger>
            <TabsTrigger value="status" className="text-xs">
              Status
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Activity List */}
      <div
        className="flex-1 overflow-hidden"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        {filteredActivities.length > 60 ? (
          <VirtualList
            items={filteredActivities}
            itemHeight={84}
            className="h-full scrollbar-thin"
            getKey={(activity) => activity.id}
            renderItem={(activity) => (
              <div className="px-3 py-1">
                <ActivityCard
                  activity={activity}
                  agent={getAgent(activity.agentId)}
                />
              </div>
            )}
          />
        ) : (
          <div className="flex-1 overflow-y-auto scrollbar-thin">
            <StaggerContainer
              className="p-3 space-y-2"
              staggerDelay={reduceMotion ? 0 : 0.03}
            >
              <AnimatePresence mode={reduceMotion ? "sync" : "popLayout"}>
                {filteredActivities.map((activity) => (
                  <StaggerItem key={activity.id}>
                    <ActivityCard
                      activity={activity}
                      agent={getAgent(activity.agentId)}
                    />
                  </StaggerItem>
                ))}
              </AnimatePresence>
            </StaggerContainer>
          </div>
        )}
      </div>
    </motion.div>
  );
}

interface ActivityCardProps {
  activity: ActivityEvent;
  agent?: Agent;
}

function ActivityCard({ activity, agent }: ActivityCardProps) {
  const Icon = activityIcons[activity.type];
  const colorClass = activityColors[activity.type];

  return (
    <motion.div
      className="group relative flex gap-3 rounded-lg p-3 bg-secondary/30 hover:bg-secondary/60 transition-colors h-[76px]"
      layout
      initial={{ opacity: 0, y: -10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.98 }}
      transition={{ type: "spring", stiffness: 400, damping: 30 }}
    >
      {/* Icon */}
      <div className={cn("shrink-0 mt-0.5", colorClass)}>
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
          <span className="text-xs text-muted-foreground">
            {formatDistanceToNow(activity.timestamp, { addSuffix: true })}
          </span>
        </div>
      </div>
    </motion.div>
  );
}
