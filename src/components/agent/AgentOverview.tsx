import { motion } from "framer-motion";
import { formatDistanceToNow, format } from "date-fns";
import { Calendar, Clock, Cpu, Zap } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import {
  HoverCard,
  HoverCardTrigger,
  HoverCardContent,
} from "@/components/ui/hover-card";
import { AnimatedCounter } from "@/components/motion/AnimatedCounter";
import { AgentTasks } from "./AgentTasks";
import { AgentSkills } from "./AgentSkills";
import { AgentActivity } from "./AgentActivity";
import { AgentCollaborators } from "./AgentCollaborators";
import { DelegationsPanel } from "./DelegationsPanel";
import type { Agent, Task, Skill, ActivityEvent } from "@/types/openclaw";

interface AgentOverviewProps {
  agent: Agent;
  agents: Agent[];
  tasks: Task[];
  skills: Skill[];
  activities: ActivityEvent[];
}

interface StatCardProps {
  icon: typeof Calendar;
  label: string;
  value: string | number;
  isCounter?: boolean;
  delay?: number;
  hoverDetail?: string;
}

function StatCard({
  icon: Icon,
  label,
  value,
  isCounter = false,
  delay = 0,
  hoverDetail,
}: StatCardProps) {
  const cardContent = (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
    >
      <Card className="transition-colors hover:bg-accent/5">
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Icon className="h-4 w-4 text-primary" />
            </div>
            <div>
              {isCounter && typeof value === "number" ? (
                <AnimatedCounter
                  value={value}
                  className="text-xl font-semibold"
                />
              ) : (
                <p className="text-xl font-semibold">{value}</p>
              )}
              <p className="text-xs text-muted-foreground">{label}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );

  if (!hoverDetail) return cardContent;

  return (
    <HoverCard openDelay={300}>
      <HoverCardTrigger asChild>{cardContent}</HoverCardTrigger>
      <HoverCardContent className="w-56 text-sm">
        <div className="flex items-center gap-2 mb-1">
          <Icon className="h-4 w-4 text-primary" />
          <span className="font-medium">{label}</span>
        </div>
        <p className="text-xs text-muted-foreground">{hoverDetail}</p>
      </HoverCardContent>
    </HoverCard>
  );
}

export function AgentOverview({
  agent,
  agents,
  tasks,
  skills,
  activities,
}: AgentOverviewProps) {
  const formattedCreatedAt = format(new Date(agent.createdAt), "MMM d, yyyy");
  const lastActiveAgo = formatDistanceToNow(new Date(agent.lastActive), {
    addSuffix: true,
  });
  const formattedTokens =
    agent.totalTokens >= 1000000
      ? `${(agent.totalTokens / 1000000).toFixed(1)}M`
      : agent.totalTokens >= 1000
        ? `${(agent.totalTokens / 1000).toFixed(0)}K`
        : agent.totalTokens.toString();

  const isLead = agent.role === "LEAD";

  return (
    <div className="space-y-6">
      {/* Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={Calendar}
          label="Created"
          value={formattedCreatedAt}
          delay={0}
          hoverDetail={`Agent registered on ${format(new Date(agent.createdAt), "EEEE, MMMM d, yyyy 'at' h:mm a")}`}
        />
        <StatCard
          icon={Clock}
          label="Last Active"
          value={lastActiveAgo}
          delay={0.05}
          hoverDetail={`Last activity: ${format(new Date(agent.lastActive), "MMM d, yyyy h:mm a")}`}
        />
        <StatCard
          icon={Zap}
          label="Active Sessions"
          value={agent.activeSessions}
          isCounter
          delay={0.1}
          hoverDetail={`${agent.activeSessions} session${agent.activeSessions !== 1 ? "s" : ""} currently connected and processing`}
        />
        <StatCard
          icon={Cpu}
          label="Tokens Used"
          value={formattedTokens}
          delay={0.15}
          hoverDetail={`Exact total: ${agent.totalTokens.toLocaleString()} tokens consumed across all sessions`}
        />
      </div>

      {/* Two Column Layout */}
      <div className="grid md:grid-cols-2 gap-6">
        <AgentTasks tasks={tasks} />
        <AgentSkills skills={skills} />
      </div>

      {/* Collaboration Section */}
      <div
        className={`grid gap-6 ${isLead ? "md:grid-cols-2" : "md:grid-cols-1"}`}
      >
        <AgentCollaborators
          currentAgent={agent}
          agents={agents}
          activities={activities}
        />
        {isLead && (
          <DelegationsPanel
            currentAgent={agent}
            agents={agents}
            tasks={tasks}
          />
        )}
      </div>

      {/* Activity Section */}
      <AgentActivity activities={activities} />
    </div>
  );
}
