import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Circle, Clock, AlertCircle, Inbox } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import type { Task } from '@/types/openclaw';
import { cn } from '@/lib/utils';

interface AgentTasksProps {
  tasks: Task[];
}

const statusConfig: Record<Task['status'], { icon: typeof Circle; color: string; label: string }> = {
  INBOX: { icon: Inbox, color: 'text-muted-foreground', label: 'Inbox' },
  ASSIGNED: { icon: Clock, color: 'text-blue-500', label: 'Assigned' },
  IN_PROGRESS: { icon: AlertCircle, color: 'text-yellow-500', label: 'In Progress' },
  REVIEW: { icon: Circle, color: 'text-purple-500', label: 'Review' },
  DONE: { icon: CheckCircle2, color: 'text-green-500', label: 'Done' },
};

const priorityColors: Record<Task['priority'], string> = {
  low: 'bg-muted text-muted-foreground',
  medium: 'bg-blue-500/10 text-blue-500',
  high: 'bg-orange-500/10 text-orange-500',
  urgent: 'bg-destructive/10 text-destructive',
};

export function AgentTasks({ tasks }: AgentTasksProps) {
  const navigate = useNavigate();
  
  const handleTaskClick = (taskId: string) => {
    navigate(`/?highlightTask=${taskId}`);
  };
  
  const sortedTasks = [...tasks].sort((a, b) => {
    const priorityOrder = { urgent: 0, high: 1, medium: 2, low: 3 };
    return priorityOrder[a.priority] - priorityOrder[b.priority];
  });

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-medium flex items-center gap-2">
          Assigned Tasks
          {tasks.length > 0 && (
            <Badge variant="secondary" className="ml-auto">
              {tasks.length}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {tasks.length === 0 ? (
          <div className="px-6 pb-6 text-center text-muted-foreground text-sm">
            No tasks assigned
          </div>
        ) : (
          <ScrollArea className="h-[240px]">
            <div className="px-6 pb-6 space-y-2">
              {sortedTasks.slice(0, 5).map((task, index) => {
                const StatusIcon = statusConfig[task.status].icon;
                return (
                  <motion.div
                    key={task.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                    onClick={() => handleTaskClick(task.id)}
                    className="flex items-start gap-3 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors cursor-pointer"
                  >
                    <StatusIcon
                      className={cn('h-4 w-4 mt-0.5 shrink-0', statusConfig[task.status].color)}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{task.title}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge
                          variant="outline"
                          className={cn('text-xs', priorityColors[task.priority])}
                        >
                          {task.priority}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {statusConfig[task.status].label}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
              {tasks.length > 5 && (
                <p className="text-xs text-muted-foreground text-center pt-2">
                  +{tasks.length - 5} more tasks
                </p>
              )}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}
