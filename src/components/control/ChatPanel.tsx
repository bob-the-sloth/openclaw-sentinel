import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Send } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { Session, TranscriptMessage } from '@/types/openclaw';

interface ChatPanelProps {
  sessions: Session[];
  selectedSessionKey?: string;
  chatBySession: Record<string, TranscriptMessage[]>;
  onSelectSession: (sessionKey: string) => void;
  onSend: (text: string, sessionKey?: string) => void;
}

export function ChatPanel({ sessions, selectedSessionKey, chatBySession, onSelectSession, onSend }: ChatPanelProps) {
  const [draft, setDraft] = useState('');
  const selectedSession = sessions.find((session) => session.sessionKey === selectedSessionKey) ?? sessions[0];

  const messages = useMemo(() => {
    if (!selectedSession) return [];
    return chatBySession[selectedSession.sessionKey] ?? selectedSession.transcript ?? [];
  }, [chatBySession, selectedSession]);

  const handleSend = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSend(trimmed, selectedSession?.sessionKey);
    setDraft('');
  };

  return (
    <motion.div
      className="flex flex-col h-full"
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <span className="text-sm font-medium">Active Sessions</span>
        <div className="flex gap-2 overflow-x-auto scrollbar-hide">
          {sessions.map((session) => (
            <button
              key={session.sessionKey}
              onClick={() => onSelectSession(session.sessionKey)}
              className={cn(
                'px-3 py-1 rounded-full text-xs whitespace-nowrap transition-colors',
                session.sessionKey === selectedSession?.sessionKey
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
              )}
            >
              {session.sessionKey}
            </button>
          ))}
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-3">
          {messages.length === 0 && (
            <div className="text-sm text-muted-foreground">No messages yet.</div>
          )}
          {messages.map((message) => (
            <div
              key={message.id}
              className={cn(
                'rounded-lg px-3 py-2 text-sm max-w-[80%]',
                message.role === 'user'
                  ? 'bg-primary text-primary-foreground ml-auto'
                  : 'bg-secondary text-secondary-foreground'
              )}
            >
              <p className="whitespace-pre-wrap leading-relaxed">{message.content}</p>
              <span className="mt-1 block text-[10px] opacity-70">
                {message.role}
              </span>
            </div>
          ))}
        </div>
      </ScrollArea>

      <div className="border-t border-border p-3 flex items-center gap-2">
        <Input
          placeholder="Send a message"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          disabled={!selectedSession}
        />
        <Button size="icon" onClick={handleSend} disabled={!selectedSession}>
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </motion.div>
  );
}
