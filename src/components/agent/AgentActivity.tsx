import { motion } from 'framer-motion';
import { formatDistanceToNow } from 'date-fns';
import {
  CheckCircle2,
  MessageSquare,
  Play,
  Square,
  Zap,
  ZapOff,
  FileText,
  Lightbulb,
  Brain,
  Activity,
  AtSign,
  ThumbsUp,
  AlertTriangle,
  GitPullRequest,
  Hand,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import type { ActivityEvent, ActivityType } from '@/types/openclaw';
import { cn } from '@/lib/utils';

interface AgentActivityProps {
  activities: ActivityEvent[];
}

const activityConfig: Record<ActivityType, { icon: typeof Activity; color: string }> = {
  task_created: { icon: FileText, color: 'text-blue-500' },
  task_updated: { icon: Activity, color: 'text-yellow-500' },
  task_completed: { icon: CheckCircle2, color: 'text-green-500' },
  agent_status_changed: { icon: Zap, color: 'text-purple-500' },
  session_started: { icon: Play, color: 'text-green-500' },
  session_ended: { icon: Square, color: 'text-muted-foreground' },
  skill_enabled: { icon: Zap, color: 'text-green-500' },
  skill_disabled: { icon: ZapOff, color: 'text-muted-foreground' },
  comment_added: { icon: MessageSquare, color: 'text-blue-500' },
  decision_made: { icon: Lightbulb, color: 'text-yellow-500' },
  memory_updated: { icon: Brain, color: 'text-purple-500' },
  // Agent collaboration types
  agent_mentioned: { icon: AtSign, color: 'text-accent' },
  agent_review: { icon: GitPullRequest, color: 'text-role-specialist' },
  agent_approved: { icon: ThumbsUp, color: 'text-status-working' },
  agent_challenged: { icon: AlertTriangle, color: 'text-destructive' },
  agent_delegated: { icon: GitPullRequest, color: 'text-role-lead' },
  agent_claimed: { icon: Hand, color: 'text-role-integrator' },
};

export function AgentActivity({ activities }: AgentActivityProps) {
  const recentActivities = activities.slice(0, 10);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-medium">Recent Activity</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {recentActivities.length === 0 ? (
          <div className="px-6 pb-6 text-center text-muted-foreground text-sm">
            No recent activity
          </div>
        ) : (
          <ScrollArea className="h-[300px]">
            <div className="px-6 pb-6 space-y-1">
              {recentActivities.map((activity, index) => {
                const config = activityConfig[activity.type];
                const Icon = config?.icon || Activity;
                const color = config?.color || 'text-muted-foreground';

                return (
                  <motion.div
                    key={activity.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.03 }}
                    className="flex items-start gap-3 py-3 border-b border-border last:border-0"
                  >
                    <div className={cn('p-1.5 rounded-full bg-muted shrink-0', color)}>
                      <Icon className="h-3 w-3" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm">{activity.description}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true })}
                      </p>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}
