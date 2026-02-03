import { motion } from 'framer-motion';
import { Clock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { VirtualList } from '@/components/ui/virtual-list';
import type { Session } from '@/types/openclaw';

interface SessionsPanelProps {
  sessions: Session[];
  selectedSessionKey?: string;
  onSelectSession: (sessionKey: string) => void;
}

export function SessionsPanel({ sessions, selectedSessionKey, onSelectSession }: SessionsPanelProps) {
  return (
    <motion.div
      className="flex flex-col h-full"
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div className="px-4 py-3 border-b border-border">
        <h2 className="text-sm font-semibold">Sessions</h2>
      </div>
      {sessions.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
          No sessions available.
        </div>
      ) : (
        <VirtualList
          items={sessions}
          itemHeight={72}
          className="flex-1"
          getKey={(session) => session.sessionKey}
          renderItem={(session) => (
            <button
              key={session.sessionKey}
              onClick={() => onSelectSession(session.sessionKey)}
              className={cn(
                'w-full px-4 py-3 text-left border-b border-border/50 hover:bg-secondary/40 transition-colors',
                session.sessionKey === selectedSessionKey && 'bg-secondary/60'
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">{session.sessionKey}</span>
                <span className="text-xs text-muted-foreground">{session.status}</span>
              </div>
              <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                <Clock className="h-3 w-3" />
                <span>{session.origin}</span>
                <span>•</span>
                <span>{session.tokensUsed} tokens</span>
              </div>
            </button>
          )}
        />
      )}
    </motion.div>
  );
}
