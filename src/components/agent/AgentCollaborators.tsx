import { motion } from 'framer-motion';
import { Users } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Progress } from '@/components/ui/progress';
import type { Agent, ActivityEvent } from '@/types/openclaw';
import { cn } from '@/lib/utils';

interface AgentCollaboratorsProps {
  currentAgent: Agent;
  agents: Agent[];
  activities: ActivityEvent[];
}

interface CollaboratorStats {
  agent: Agent;
  interactions: number;
}

export function AgentCollaborators({ currentAgent, agents, activities }: AgentCollaboratorsProps) {
  // Calculate collaboration frequency from activities
  const collaboratorMap = new Map<string, number>();

  activities.forEach((activity) => {
    // Count when this agent mentioned someone else
    if (activity.agentId === currentAgent.id && activity.targetAgentId) {
      const count = collaboratorMap.get(activity.targetAgentId) || 0;
      collaboratorMap.set(activity.targetAgentId, count + 1);
    }
    // Count when someone else mentioned this agent
    if (activity.targetAgentId === currentAgent.id && activity.agentId) {
      const count = collaboratorMap.get(activity.agentId) || 0;
      collaboratorMap.set(activity.agentId, count + 1);
    }
    // Count collaboration activity types involving this agent
    const collaborationTypes = ['agent_mentioned', 'agent_review', 'agent_approved', 'agent_challenged', 'agent_delegated'];
    if (collaborationTypes.includes(activity.type)) {
      if (activity.agentId === currentAgent.id && activity.targetAgentId) {
        const count = collaboratorMap.get(activity.targetAgentId) || 0;
        collaboratorMap.set(activity.targetAgentId, count + 1);
      }
    }
  });

  // Convert to sorted array
  const collaborators: CollaboratorStats[] = Array.from(collaboratorMap.entries())
    .map(([agentId, interactions]) => {
      const agent = agents.find(a => a.id === agentId);
      return agent ? { agent, interactions } : null;
    })
    .filter((c): c is CollaboratorStats => c !== null)
    .sort((a, b) => b.interactions - a.interactions)
    .slice(0, 5);

  const maxInteractions = Math.max(...collaborators.map(c => c.interactions), 1);

  if (collaborators.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-medium flex items-center gap-2">
            <Users className="h-4 w-4" />
            Collaborators
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-4">
            No collaboration data yet
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-medium flex items-center gap-2">
          <Users className="h-4 w-4" />
          Frequent Collaborators
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {collaborators.map((collaborator, index) => (
          <motion.div
            key={collaborator.agent.id}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.05 }}
            className="flex items-center gap-3"
          >
            <Avatar className="h-8 w-8">
              <AvatarFallback className={cn(
                'text-sm',
                collaborator.agent.role === 'LEAD' && 'bg-role-lead/20 text-role-lead',
                collaborator.agent.role === 'SPC' && 'bg-role-specialist/20 text-role-specialist',
                collaborator.agent.role === 'INT' && 'bg-role-integrator/20 text-role-integrator',
              )}>
                {collaborator.agent.identity.emoji}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium truncate">
                  {collaborator.agent.identity.name}
                </span>
                <span className="text-xs text-muted-foreground">
                  {collaborator.interactions} interaction{collaborator.interactions !== 1 ? 's' : ''}
                </span>
              </div>
              <Progress
                value={(collaborator.interactions / maxInteractions) * 100}
                className="h-1.5 mt-1"
              />
            </div>
          </motion.div>
        ))}
      </CardContent>
    </Card>
  );
}
