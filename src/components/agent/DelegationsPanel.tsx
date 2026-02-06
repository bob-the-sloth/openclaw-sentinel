import { motion } from "framer-motion";
import { formatDistanceToNow } from "date-fns";
import { GitPullRequest, ArrowRight, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { Agent, Task } from "@/types/openclaw";
import { cn } from "@/lib/utils";

interface DelegationsPanelProps {
  currentAgent: Agent;
  agents: Agent[];
  tasks: Task[];
}

const statusColors = {
  INBOX: "bg-muted text-muted-foreground",
  ASSIGNED: "bg-secondary text-secondary-foreground",
  IN_PROGRESS: "bg-status-working/20 text-status-working",
  REVIEW: "bg-role-specialist/20 text-role-specialist",
  DONE: "bg-status-working/20 text-status-working",
};

export function DelegationsPanel({
  currentAgent,
  agents,
  tasks,
}: DelegationsPanelProps) {
  // Only show for LEAD role
  if (currentAgent.role !== "LEAD") {
    return null;
  }

  // Get tasks delegated by this agent
  const delegatedTasks = tasks.filter(
    (task) =>
      task.assignedByAgentId === currentAgent.id &&
      task.assignedAgentId !== currentAgent.id &&
      task.status !== "DONE",
  );

  const getAgent = (agentId?: string) =>
    agentId ? agents.find((a) => a.id === agentId) : undefined;

  if (delegatedTasks.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-medium flex items-center gap-2">
            <GitPullRequest className="h-4 w-4" />
            Active Delegations
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-4">
            No active delegations
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-medium flex items-center gap-2">
          <GitPullRequest className="h-4 w-4" />
          Active Delegations
          <Badge variant="secondary" className="ml-auto text-xs">
            {delegatedTasks.length}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-[250px]">
          <div className="px-6 pb-4 space-y-3">
            {delegatedTasks.map((task, index) => {
              const assignee = getAgent(task.assignedAgentId);

              return (
                <motion.div
                  key={task.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="flex items-start gap-3 p-3 rounded-lg bg-secondary/30 hover:bg-secondary/50 transition-colors"
                >
                  <ArrowRight className="h-4 w-4 text-role-lead shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">
                          {task.title}
                        </p>
                        {assignee && (
                          <div className="flex items-center gap-1.5 mt-1">
                            <Avatar className="h-4 w-4">
                              <AvatarFallback className="text-[8px] bg-muted">
                                {assignee.identity.emoji}
                              </AvatarFallback>
                            </Avatar>
                            <span className="text-xs text-muted-foreground">
                              {assignee.identity.name}
                            </span>
                          </div>
                        )}
                      </div>
                      <Badge
                        className={cn(
                          "text-xs shrink-0",
                          statusColors[task.status],
                        )}
                      >
                        {task.status.replace("_", " ")}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-1 mt-2 text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      <span className="text-xs">
                        Updated{" "}
                        {formatDistanceToNow(new Date(task.updatedAt), {
                          addSuffix: true,
                        })}
                      </span>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
