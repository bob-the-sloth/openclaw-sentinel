import { useMemo, useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Send, MessageSquare } from "lucide-react";
import { formatDistanceToNow, isToday, isYesterday, format } from "date-fns";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { Session, TranscriptMessage } from "@/types/openclaw";

interface ChatPanelProps {
  sessions: Session[];
  selectedSessionKey?: string;
  chatBySession: Record<string, TranscriptMessage[]>;
  onSelectSession: (sessionKey: string) => void;
  onSend: (text: string, sessionKey?: string) => void;
  onAbort?: (sessionKey: string) => void;
  onInject?: (
    sessionKey: string,
    role: "system" | "tool",
    content: string,
  ) => void;
}

/** Group messages by date for date dividers */
function groupByDate(messages: TranscriptMessage[]) {
  const groups: { label: string; messages: TranscriptMessage[] }[] = [];
  let currentLabel = "";

  for (const msg of messages) {
    const date = new Date(msg.timestamp);
    let label: string;
    if (isToday(date)) label = "Today";
    else if (isYesterday(date)) label = "Yesterday";
    else label = format(date, "MMM d, yyyy");

    if (label !== currentLabel) {
      currentLabel = label;
      groups.push({ label, messages: [msg] });
    } else {
      groups[groups.length - 1].messages.push(msg);
    }
  }
  return groups;
}

export function ChatPanel({
  sessions,
  selectedSessionKey,
  chatBySession,
  onSelectSession,
  onSend,
  onAbort,
  onInject,
}: ChatPanelProps) {
  const [draft, setDraft] = useState("");
  const [injectDraft, setInjectDraft] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const selectedSession =
    sessions.find((s) => s.sessionKey === selectedSessionKey) ?? sessions[0];

  const messages = useMemo(() => {
    if (!selectedSession) return [];
    return (
      chatBySession[selectedSession.sessionKey] ??
      selectedSession.transcript ??
      []
    );
  }, [chatBySession, selectedSession]);

  const dateGroups = useMemo(() => groupByDate(messages), [messages]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length]);

  // Auto-resize textarea (1-5 lines)
  const handleTextareaChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      setDraft(e.target.value);
      const el = e.target;
      el.style.height = "auto";
      el.style.height = `${Math.min(el.scrollHeight, 120)}px`; // ~5 lines max
    },
    [],
  );

  const handleSend = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSend(trimmed, selectedSession?.sessionKey);
    setDraft("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Empty state
  if (sessions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-3">
        <MessageSquare className="h-10 w-10 opacity-40" />
        <div className="text-center">
          <p className="text-sm font-medium">Start a conversation</p>
          <p className="text-xs mt-1">
            Select a session to begin chatting with agents
          </p>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      className="flex flex-col h-full"
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.2 }}
    >
      {/* Session Selector */}
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <span className="text-sm font-medium shrink-0">Sessions</span>
        <ScrollArea orientation="horizontal" className="flex-1">
          <div className="flex gap-2">
            {sessions.map((session) => (
              <button
                key={session.sessionKey}
                onClick={() => onSelectSession(session.sessionKey)}
                className={cn(
                  "px-3 py-1 rounded-full text-xs whitespace-nowrap transition-colors shrink-0",
                  session.sessionKey === selectedSession?.sessionKey
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-secondary-foreground hover:bg-secondary/80",
                )}
              >
                {session.sessionKey}
              </button>
            ))}
          </div>
        </ScrollArea>
        {selectedSession && (
          <div className="flex items-center gap-1">
            {onAbort && (
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs"
                onClick={() => onAbort(selectedSession.sessionKey)}
              >
                Abort
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Message List */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto scrollbar-thin relative"
      >
        {/* Top fade */}
        <div className="sticky top-0 h-4 bg-gradient-to-b from-background to-transparent z-10 pointer-events-none" />

        <div className="px-4 pb-4 space-y-1">
          {messages.length === 0 && (
            <div className="text-sm text-muted-foreground text-center py-8">
              No messages yet in this session.
            </div>
          )}

          {dateGroups.map((group) => (
            <div key={group.label}>
              {/* Date Divider */}
              <div className="flex items-center gap-3 my-4">
                <div className="flex-1 h-px bg-border" />
                <span className="text-xs text-muted-foreground font-medium">
                  {group.label}
                </span>
                <div className="flex-1 h-px bg-border" />
              </div>

              {/* Messages */}
              <AnimatePresence mode="popLayout">
                {group.messages.map((message) => (
                  <MessageBubble key={message.id} message={message} />
                ))}
              </AnimatePresence>
            </div>
          ))}
        </div>

        {/* Bottom fade */}
        <div className="sticky bottom-0 h-4 bg-gradient-to-t from-background to-transparent pointer-events-none" />
      </div>

      {/* Input Area */}
      <TooltipProvider>
        <div className="border-t border-border p-3 flex flex-col gap-2">
          {selectedSession && onInject && (
            <div className="flex items-center gap-2">
              <Input
                value={injectDraft}
                onChange={(event) => setInjectDraft(event.target.value)}
                placeholder="Inject system message..."
                className="h-8 text-xs"
              />
              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs"
                onClick={() => {
                  if (!injectDraft.trim()) return;
                  onInject(selectedSession.sessionKey, "system", injectDraft);
                  setInjectDraft("");
                }}
              >
                Inject
              </Button>
            </div>
          )}
          <div className="flex items-end gap-2">
          <Textarea
            ref={textareaRef}
            placeholder="Send a message... (Shift+Enter for newline)"
            value={draft}
            onChange={handleTextareaChange}
            onKeyDown={handleKeyDown}
            disabled={!selectedSession}
            className="min-h-[40px] max-h-[120px] resize-none text-sm"
            rows={1}
            data-chat-input
          />
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="icon"
                onClick={handleSend}
                disabled={!selectedSession || !draft.trim()}
                className="shrink-0"
              >
                <Send className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Send message</TooltipContent>
          </Tooltip>
          </div>
        </div>
      </TooltipProvider>
    </motion.div>
  );
}

interface MessageBubbleProps {
  message: TranscriptMessage;
}

function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === "user";
  const isSystem = message.role === "system" || message.role === "tool";

  if (isSystem) {
    return (
      <motion.div
        className="flex justify-center my-2"
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2 }}
      >
        <div className="text-xs text-muted-foreground bg-muted/50 rounded-full px-3 py-1 max-w-[80%] truncate">
          {message.content}
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      className={cn("flex mb-3", isUser ? "justify-end" : "justify-start")}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 400, damping: 30 }}
    >
      {!isUser && (
        <Avatar className="h-6 w-6 mr-2 mt-1 shrink-0">
          <AvatarFallback className="text-[10px] bg-muted">AI</AvatarFallback>
        </Avatar>
      )}
      <div
        className={cn(
          "rounded-2xl px-4 py-2.5 text-sm max-w-[80%]",
          isUser
            ? "bg-primary text-primary-foreground rounded-br-md"
            : "bg-muted text-foreground rounded-bl-md",
        )}
      >
        <p className="whitespace-pre-wrap leading-relaxed">{message.content}</p>
        <span
          className={cn(
            "mt-1.5 block text-xs",
            isUser ? "text-primary-foreground/60" : "text-muted-foreground",
          )}
        >
          {formatDistanceToNow(message.timestamp, { addSuffix: true })}
        </span>
      </div>
    </motion.div>
  );
}
