import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Clock, PanelRightOpen, PanelRightClose } from "lucide-react";
import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  StaggerContainer,
  StaggerItem,
} from "@/components/motion/AnimatedContainers";
import { VirtualList } from "@/components/ui/virtual-list";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ActivityEvent, Agent } from "@/types/openclaw";
import { ActivityCard } from "./ActivityCard";

interface ActivityFeedProps {
  activities: ActivityEvent[];
  agents: Agent[];
  isOpen?: boolean;
  onToggle?: () => void;
}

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

  const filteredActivities = useMemo(() =>
    filter === "all"
      ? activities
      : activities.filter((a) => filterMap[filter].includes(a.type)),
    [activities, filter]
  );

  // Dynamic stagger delay based on list size
  const staggerDelay = useMemo(() => {
    if (reduceMotion) return 0;
    return Math.max(0.01, 0.05 - (filteredActivities.length * 0.0005));
  }, [filteredActivities.length, reduceMotion]);

  const recentCount = activities.length;

  // Collapsed state — thin toggle strip
  if (!isOpen) {
    return (
      <aside 
        className="flex flex-col items-center border-l border-border bg-card w-10 h-full"
        aria-label="Activity feed (collapsed)"
      >
        <Button
          variant="ghost"
          size="icon"
          className="mt-3 h-8 w-8 relative min-h-[44px] min-w-[44px]"
          onClick={onToggle}
          aria-label="Open activity feed"
          aria-expanded="false"
        >
          <PanelRightOpen className="h-4 w-4" />
          {recentCount > 0 && (
            <Badge
              variant="secondary"
              className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 text-xs"
              aria-label={`${recentCount} activities`}
            >
              {recentCount > 99 ? "99+" : recentCount}
            </Badge>
          )}
        </Button>
      </aside>
    );
  }

  return (
    <motion.aside
      className="flex flex-col h-full border-l border-border bg-card"
      style={{ width: "var(--activity-width, 360px)" }}
      initial={{ x: 20, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.4, ease: [0.25, 0.1, 0.25, 1] }}
      aria-label="Activity feed"
    >
      {/* Header */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-sm" id="activity-feed-title">Activity Feed</h2>
          <div className="flex items-center gap-2">
            <motion.div
              className="flex items-center gap-1 text-xs text-muted-foreground"
              animate={{ opacity: isPaused ? 1 : 0.5 }}
              aria-live="polite"
            >
              <Clock className="h-3 w-3" aria-hidden="true" />
              <span>{isPaused ? "Paused" : "Live"}</span>
            </motion.div>
            {onToggle && (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 min-h-[44px] min-w-[44px] -m-2"
                onClick={onToggle}
                aria-label="Close activity feed"
                aria-expanded="true"
              >
                <PanelRightClose className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        <Tabs 
          value={filter} 
          onValueChange={(v) => setFilter(v as FilterTab)}
          aria-label="Filter activities"
        >
          <TabsList className="grid w-full grid-cols-5 h-8">
            <TabsTrigger value="all" className="text-xs" aria-label="Show all activities">
              All
            </TabsTrigger>
            <TabsTrigger value="tasks" className="text-xs" aria-label="Show task activities">
              Tasks
            </TabsTrigger>
            <TabsTrigger value="collaboration" className="text-xs" aria-label="Show collaboration activities">
              Collab
            </TabsTrigger>
            <TabsTrigger value="decisions" className="text-xs" aria-label="Show decision activities">
              Decisions
            </TabsTrigger>
            <TabsTrigger value="status" className="text-xs" aria-label="Show status activities">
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
        role="feed"
        aria-labelledby="activity-feed-title"
        aria-busy={!isPaused}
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
              staggerDelay={staggerDelay}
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
      
      {/* Live region for screen reader announcements */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {filteredActivities.length} activities
      </div>
    </motion.aside>
  );
}
