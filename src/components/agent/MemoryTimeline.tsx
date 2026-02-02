import { motion } from 'framer-motion';
import { Brain, Clock, Sparkles } from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { StaggerContainer, StaggerItem } from '@/components/motion/AnimatedContainers';
import type { Agent } from '@/types/openclaw';

interface MemoryTimelineProps {
  agent: Agent;
}

export function MemoryTimeline({ agent }: MemoryTimelineProps) {
  const { memory } = agent;

  return (
    <div className="space-y-6">
      {/* Memory Summary */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <Card className="border-none shadow-soft bg-gradient-to-br from-primary/5 via-background to-background">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <div className="p-2 rounded-lg bg-primary/10">
                <Brain className="h-4 w-4 text-primary" />
              </div>
              Memory Summary
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground leading-relaxed">
              {memory.summary}
            </p>
            <div className="flex items-center gap-2 mt-4 text-xs text-muted-foreground">
              <Clock className="h-3 w-3" />
              Last updated {formatDistanceToNow(memory.lastUpdated, { addSuffix: true })}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Timeline */}
      <div className="relative">
        <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-4">
          Daily Logs
        </h3>

        {memory.dailyLogs.length === 0 ? (
          <motion.div
            className="text-center py-12 text-muted-foreground"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            No memory logs recorded yet
          </motion.div>
        ) : (
          <StaggerContainer className="relative">
            {/* Timeline line */}
            <div className="absolute left-[11px] top-0 bottom-0 w-0.5 bg-border" />

            {memory.dailyLogs.map((log, index) => (
              <StaggerItem key={log.date}>
                <motion.div
                  className="relative pl-10 pb-8 last:pb-0"
                  whileHover={{ x: 4 }}
                  transition={{ type: 'spring', stiffness: 400 }}
                >
                  {/* Timeline dot */}
                  <motion.div
                    className="absolute left-0 top-1.5 w-6 h-6 rounded-full bg-background border-2 border-primary flex items-center justify-center"
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 0.1 * index + 0.2, type: 'spring' }}
                  >
                    <div className="w-2 h-2 rounded-full bg-primary" />
                  </motion.div>

                  {/* Log Card */}
                  <Card className="border-none shadow-soft bg-card/50 backdrop-blur-sm">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm">
                          {format(new Date(log.date), 'MMMM d, yyyy')}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(log.date), { addSuffix: true })}
                        </span>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <p className="text-sm text-muted-foreground">
                        {log.content}
                      </p>

                      {/* Highlights */}
                      {log.highlights.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {log.highlights.map((highlight, hIndex) => (
                            <motion.div
                              key={hIndex}
                              initial={{ opacity: 0, scale: 0.8 }}
                              animate={{ opacity: 1, scale: 1 }}
                              transition={{ delay: 0.05 * hIndex + 0.3 }}
                              whileHover={{ scale: 1.05 }}
                            >
                              <Badge 
                                variant="outline" 
                                className="text-xs font-normal gap-1"
                              >
                                <Sparkles className="h-3 w-3 text-primary" />
                                {highlight}
                              </Badge>
                            </motion.div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              </StaggerItem>
            ))}
          </StaggerContainer>
        )}
      </div>
    </div>
  );
}
