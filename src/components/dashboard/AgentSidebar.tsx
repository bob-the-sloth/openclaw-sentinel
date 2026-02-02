import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, Users } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { StatusIndicator } from '@/components/motion/StatusIndicator';
import { StaggerContainer, StaggerItem } from '@/components/motion/AnimatedContainers';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import type { Agent } from '@/types/openclaw';
import { cn } from '@/lib/utils';

interface AgentSidebarProps {
  agents: Agent[];
  selectedAgentId?: string;
  onSelectAgent?: (agentId: string) => void;
}

const roleColors = {
  LEAD: 'bg-role-lead text-white',
  SPC: 'bg-role-specialist text-white',
  INT: 'bg-role-integrator text-white',
};

const roleLabels = {
  LEAD: 'Lead',
  SPC: 'Specialist',
  INT: 'Integrator',
};

export function AgentSidebar({ agents, selectedAgentId, onSelectAgent }: AgentSidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const workingCount = agents.filter(a => a.status === 'WORKING').length;
  const idleCount = agents.filter(a => a.status === 'IDLE').length;

  const handleSelectAgent = (agentId: string) => {
    // Always navigate to agent detail page
    navigate(`/agent/${agentId}`);
    // Also call callback if provided (for additional state updates)
    onSelectAgent?.(agentId);
  };

  // Check if we're on an agent detail page
  const isAgentDetailPage = location.pathname.startsWith('/agent/');

  return (
    <motion.aside
      className={cn(
        'relative flex flex-col border-r border-border bg-sidebar h-full',
        'transition-all duration-300 ease-out'
      )}
      animate={{ width: collapsed ? 64 : 280 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
    >
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-sidebar-border">
        <AnimatePresence mode="wait">
          {!collapsed && (
            <motion.div
              className="flex items-center gap-2"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.2 }}
            >
              <Users className="h-5 w-5 text-sidebar-foreground" />
              <span className="font-semibold text-sidebar-foreground">Agents</span>
              <Badge variant="secondary" className="ml-2 text-xs">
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
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </Button>
      </div>

      {/* Quick Stats */}
      <AnimatePresence mode="wait">
        {!collapsed && (
          <motion.div
            className="flex gap-4 px-4 py-3 border-b border-sidebar-border"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
          >
            <div className="flex items-center gap-2">
              <StatusIndicator status="WORKING" size="sm" />
              <span className="text-xs text-muted-foreground">{workingCount} working</span>
            </div>
            <div className="flex items-center gap-2">
              <StatusIndicator status="IDLE" size="sm" />
              <span className="text-xs text-muted-foreground">{idleCount} idle</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Agent List */}
      <div className="flex-1 overflow-y-auto scrollbar-thin py-2">
        <StaggerContainer className="space-y-1 px-2">
          {agents.map((agent) => (
            <StaggerItem key={agent.id}>
              <AgentCard
                agent={agent}
                collapsed={collapsed}
                isSelected={agent.id === selectedAgentId || (isAgentDetailPage && location.pathname === `/agent/${agent.id}`)}
                onClick={() => handleSelectAgent(agent.id)}
              />
            </StaggerItem>
          ))}
        </StaggerContainer>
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
  return (
    <motion.button
      onClick={onClick}
      className={cn(
        'w-full flex items-center gap-3 rounded-lg p-3 text-left transition-colors',
        'hover:bg-sidebar-accent',
        isSelected && 'bg-sidebar-accent ring-1 ring-accent/30'
      )}
      whileHover={{ scale: 1.01 }}
      whileTap={{ scale: 0.99 }}
      layout
    >
      {/* Avatar */}
      <div className="relative shrink-0">
        <Avatar className="h-10 w-10 border-2 border-background shadow-soft">
          <AvatarFallback className="bg-secondary text-lg">
            {agent.identity.emoji}
          </AvatarFallback>
        </Avatar>
        <div className="absolute -bottom-0.5 -right-0.5">
          <StatusIndicator status={agent.status} size="sm" />
        </div>
      </div>

      {/* Info */}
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
              <Badge className={cn('text-[10px] px-1.5 py-0', roleColors[agent.role])}>
                {roleLabels[agent.role]}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground truncate mt-0.5">
              {agent.identity.vibe}
            </p>
            <div className="flex items-center gap-3 mt-1.5">
              <span className="text-[10px] text-muted-foreground">
                {agent.activeSessions} sessions
              </span>
              <span className="text-[10px] text-muted-foreground">
                {(agent.totalTokens / 1000).toFixed(0)}k tokens
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.button>
  );
}
