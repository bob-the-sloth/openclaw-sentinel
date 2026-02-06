import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, Users, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { StatusIndicator } from "@/components/motion/StatusIndicator";
import {
  StaggerContainer,
  StaggerItem,
} from "@/components/motion/AnimatedContainers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { Agent, AgentStatus } from "@/types/openclaw";
import { cn } from "@/lib/utils";

interface AgentSidebarProps {
  agents: Agent[];
  selectedAgentId?: string;
  onSelectAgent?: (agentId: string) => void;
  defaultCollapsed?: boolean;
}

const roleColors = {
  LEAD: "bg-role-lead text-white",
  SPC: "bg-role-specialist text-white",
  INT: "bg-role-integrator text-white",
};

const roleLabels = {
  LEAD: "Lead",
  SPC: "Specialist",
  INT: "Integrator",
};

const statusOrder: Record<AgentStatus, number> = {
  WORKING: 0,
  IDLE: 1,
  OFFLINE: 2,
};

const statusGroupLabels: Record<AgentStatus, string> = {
  WORKING: "Working",
  IDLE: "Idle",
  OFFLINE: "Offline",
};

export function AgentSidebar({
  agents,
  selectedAgentId,
  onSelectAgent,
  defaultCollapsed = false,
}: AgentSidebarProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [searchQuery, setSearchQuery] = useState("");
  const navigate = useNavigate();
  const location = useLocation();

  const handleSelectAgent = (agentId: string) => {
    navigate(`/agent/${agentId}`);
    onSelectAgent?.(agentId);
  };

  const isAgentDetailPage = location.pathname.startsWith("/agent/");

  // Filter agents by search
  const filteredAgents = useMemo(() => {
    if (!searchQuery.trim()) return agents;
    const q = searchQuery.toLowerCase();
    return agents.filter(
      (a) =>
        a.identity.name.toLowerCase().includes(q) ||
        roleLabels[a.role].toLowerCase().includes(q),
    );
  }, [agents, searchQuery]);

  // Group agents by status
  const groupedAgents = useMemo(() => {
    const groups: Record<AgentStatus, Agent[]> = {
      WORKING: [],
      IDLE: [],
      OFFLINE: [],
    };
    for (const agent of filteredAgents) {
      groups[agent.status].push(agent);
    }
    return groups;
  }, [filteredAgents]);

  const statusGroups = (
    Object.entries(groupedAgents) as [AgentStatus, Agent[]][]
  ).sort(([a], [b]) => statusOrder[a] - statusOrder[b]);

  return (
    <motion.aside
      className={cn(
        "relative flex flex-col border-r border-border bg-sidebar h-full",
        "transition-all duration-300 ease-out",
      )}
      animate={{ width: collapsed ? 64 : 280 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
    >
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b border-sidebar-border">
        <AnimatePresence mode="wait">
          {!collapsed && (
            <motion.div
              className="flex items-center gap-2"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.2 }}
            >
              <Users className="h-4 w-4 text-sidebar-foreground" />
              <span className="font-semibold text-sm text-sidebar-foreground">
                Agents
              </span>
              <Badge variant="secondary" className="ml-1 text-xs">
                {agents.length}
              </Badge>
            </motion.div>
          )}
        </AnimatePresence>

        <Button
          variant="ghost"
          size="icon"
          onClick={() => setCollapsed(!collapsed)}
          className="h-8 w-8 shrink-0"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </Button>
      </div>

      {/* Search (expanded only) */}
      <AnimatePresence mode="wait">
        {!collapsed && (
          <motion.div
            className="px-3 py-2 border-b border-sidebar-border"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
          >
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Search agents..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 h-8 text-xs bg-sidebar-accent/50"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Agent List — grouped by status */}
      <div className="flex-1 overflow-y-auto scrollbar-thin py-1">
        <TooltipProvider delayDuration={300}>
          {statusGroups.map(([status, groupAgents]) => {
            if (groupAgents.length === 0) return null;

            return (
              <div key={status} className="mb-1">
                {/* Group Header (expanded only) */}
                {!collapsed && (
                  <div className="flex items-center gap-2 px-4 py-1.5">
                    <StatusIndicator status={status} size="sm" />
                    <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                      {statusGroupLabels[status]}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {groupAgents.length}
                    </span>
                  </div>
                )}

                <StaggerContainer className="space-y-0.5 px-2">
                  {groupAgents.map((agent) => (
                    <StaggerItem key={agent.id}>
                      <AgentCard
                        agent={agent}
                        collapsed={collapsed}
                        isSelected={
                          agent.id === selectedAgentId ||
                          (isAgentDetailPage &&
                            location.pathname === `/agent/${agent.id}`)
                        }
                        onClick={() => handleSelectAgent(agent.id)}
                      />
                    </StaggerItem>
                  ))}
                </StaggerContainer>
              </div>
            );
          })}
        </TooltipProvider>
      </div>
    </motion.aside>
  );
}

interface AgentCardProps {
  agent: Agent;
  collapsed: boolean;
  isSelected: boolean;
  onClick: () => void;
}

function AgentCard({ agent, collapsed, isSelected, onClick }: AgentCardProps) {
  const card = (
    <motion.button
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 rounded-lg p-2.5 text-left transition-colors",
        "hover:bg-sidebar-accent",
        isSelected && "bg-sidebar-accent ring-1 ring-accent/30",
      )}
      whileHover={{ scale: 1.01 }}
      whileTap={{ scale: 0.99 }}
      layout
    >
      {/* Avatar */}
      <div className="relative shrink-0">
        <Avatar className="h-9 w-9 border-2 border-background shadow-soft">
          <AvatarFallback className="bg-secondary text-base">
            {agent.identity.emoji}
          </AvatarFallback>
        </Avatar>
        <div className="absolute -bottom-0.5 -right-0.5">
          <StatusIndicator status={agent.status} size="sm" />
        </div>
      </div>

      {/* Info (expanded only) */}
      <AnimatePresence mode="wait">
        {!collapsed && (
          <motion.div
            className="flex-1 min-w-0"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.15 }}
          >
            <div className="flex items-center gap-2">
              <span className="font-medium text-sm truncate">
                {agent.identity.name}
              </span>
              <Badge
                className={cn("text-xs px-1.5 py-0", roleColors[agent.role])}
              >
                {roleLabels[agent.role]}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground truncate mt-0.5">
              {agent.identity.vibe}
            </p>
            <div className="flex items-center gap-3 mt-1">
              <span className="text-xs text-muted-foreground">
                {agent.activeSessions} sessions
              </span>
              <span className="text-xs text-muted-foreground">
                {(agent.totalTokens / 1000).toFixed(0)}k tokens
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.button>
  );

  // In collapsed state, wrap with tooltip
  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{card}</TooltipTrigger>
        <TooltipContent side="right" className="text-xs">
          <div>
            <span className="font-medium">{agent.identity.name}</span>
            <span className="text-muted-foreground ml-1">
              ({roleLabels[agent.role]})
            </span>
          </div>
          <span className="text-muted-foreground">{agent.identity.vibe}</span>
        </TooltipContent>
      </Tooltip>
    );
  }

  return card;
}
