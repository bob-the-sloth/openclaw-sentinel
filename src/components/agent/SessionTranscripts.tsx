import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageSquare, Terminal, Globe, Cpu, Link, ChevronDown, ChevronRight } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { StaggerContainer, StaggerItem } from '@/components/motion/AnimatedContainers';
import { TranscriptMessage } from './TranscriptMessage';
import type { Session } from '@/types/openclaw';
import { cn } from '@/lib/utils';

interface SessionTranscriptsProps {
  sessions: Session[];
}

const originIcons = {
  cli: Terminal,
  api: Link,
  web: Globe,
  mcp: Cpu,
};

const originColors = {
  cli: 'bg-orange-500/10 text-orange-600 border-orange-500/20',
  api: 'bg-blue-500/10 text-blue-600 border-blue-500/20',
  web: 'bg-green-500/10 text-green-600 border-green-500/20',
  mcp: 'bg-purple-500/10 text-purple-600 border-purple-500/20',
};

const statusColors = {
  active: 'bg-status-working text-white',
  idle: 'bg-status-idle text-white',
  closed: 'bg-muted text-muted-foreground',
};

export function SessionTranscripts({ sessions }: SessionTranscriptsProps) {
  const [expandedSession, setExpandedSession] = useState<string | null>(null);

  const activeSessions = sessions.filter(s => s.status === 'active');
  const otherSessions = sessions.filter(s => s.status !== 'active');

  return (
    <div className="space-y-6">
      {/* Active Sessions Header */}
      {activeSessions.length > 0 && (
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-status-working animate-pulse" />
          <h3 className="text-sm font-medium">
            {activeSessions.length} Active {activeSessions.length === 1 ? 'Session' : 'Sessions'}
          </h3>
        </div>
      )}

      {sessions.length === 0 ? (
        <motion.div
          className="text-center py-12 text-muted-foreground"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <MessageSquare className="h-12 w-12 mx-auto mb-4 opacity-30" />
          <p>No sessions recorded yet</p>
        </motion.div>
      ) : (
        <StaggerContainer className="space-y-3">
          {[...activeSessions, ...otherSessions].map((session) => (
            <StaggerItem key={session.id}>
              <SessionCard
                session={session}
                isExpanded={expandedSession === session.id}
                onToggle={() => 
                  setExpandedSession(expandedSession === session.id ? null : session.id)
                }
              />
            </StaggerItem>
          ))}
        </StaggerContainer>
      )}
    </div>
  );
}

interface SessionCardProps {
  session: Session;
  isExpanded: boolean;
  onToggle: () => void;
}

function SessionCard({ session, isExpanded, onToggle }: SessionCardProps) {
  const OriginIcon = originIcons[session.origin];
  const firstMessage = session.transcript[0];
  const previewText = firstMessage?.content?.slice(0, 100) || 'No messages';

  return (
    <motion.div
      layout
      whileHover={{ y: -2 }}
      transition={{ type: 'spring', stiffness: 400 }}
    >
      <Card 
        className={cn(
          'border-none shadow-soft bg-card/50 backdrop-blur-sm cursor-pointer transition-shadow',
          isExpanded && 'ring-1 ring-primary/20'
        )}
      >
        <CardHeader 
          className="p-4 cursor-pointer"
          onClick={onToggle}
        >
          <div className="flex items-start gap-3">
            {/* Origin Badge */}
            <div className={cn(
              'p-2 rounded-lg border',
              originColors[session.origin]
            )}>
              <OriginIcon className="h-4 w-4" />
            </div>

            {/* Session Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-sm text-foreground">
                  {session.sessionKey.slice(0, 12)}...
                </span>
                <Badge className={cn('text-[10px]', statusColors[session.status])}>
                  {session.status}
                </Badge>
                <Badge variant="outline" className="text-[10px] uppercase">
                  {session.origin}
                </Badge>
              </div>
              
              <p className="text-sm text-muted-foreground mt-1 truncate">
                "{previewText}..."
              </p>

              <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                <span>
                  {formatDistanceToNow(session.createdAt, { addSuffix: true })}
                </span>
                <span>•</span>
                <span>{session.tokensUsed.toLocaleString()} tokens</span>
                <span>•</span>
                <span>{session.transcript.length} messages</span>
              </div>
            </div>

            {/* Expand Icon */}
            <motion.div
              animate={{ rotate: isExpanded ? 180 : 0 }}
              transition={{ duration: 0.2 }}
            >
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            </motion.div>
          </div>
        </CardHeader>

        {/* Expanded Transcript */}
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: 'easeInOut' }}
            >
              <CardContent className="px-4 pb-4 pt-0">
                <div className="border-t border-border pt-4">
                  <ScrollArea className="h-[400px] pr-4">
                    <div className="space-y-4">
                      {session.transcript.map((message, index) => (
                        <motion.div
                          key={message.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.05 * index }}
                        >
                          <TranscriptMessage message={message} />
                        </motion.div>
                      ))}
                    </div>
                  </ScrollArea>
                </div>
              </CardContent>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>
    </motion.div>
  );
}
