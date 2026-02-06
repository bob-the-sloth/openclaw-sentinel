import { motion } from "framer-motion";
import {
  User,
  Bot,
  Settings,
  Wrench,
  CheckCircle2,
  XCircle,
  Loader2,
  Clock,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Badge } from "@/components/ui/badge";
import type {
  TranscriptMessage as TranscriptMessageType,
  ToolCall,
} from "@/types/openclaw";
import { cn } from "@/lib/utils";

interface TranscriptMessageProps {
  message: TranscriptMessageType;
}

const roleIcons = {
  user: User,
  assistant: Bot,
  system: Settings,
  tool: Wrench,
};

const roleColors = {
  user: "bg-primary text-primary-foreground",
  assistant: "bg-secondary text-secondary-foreground",
  system: "bg-muted text-muted-foreground",
  tool: "bg-accent text-accent-foreground",
};

const roleBgColors = {
  user: "bg-primary/5",
  assistant: "bg-secondary/30",
  system: "bg-muted/50",
  tool: "bg-accent/30",
};

export function TranscriptMessage({ message }: TranscriptMessageProps) {
  const Icon = roleIcons[message.role];
  const isUser = message.role === "user";

  return (
    <div className={cn("flex gap-3", isUser && "flex-row-reverse")}>
      {/* Avatar */}
      <div
        className={cn(
          "shrink-0 w-8 h-8 rounded-full flex items-center justify-center",
          roleColors[message.role],
        )}
      >
        <Icon className="h-4 w-4" />
      </div>

      {/* Message Content */}
      <div
        className={cn(
          "flex-1 max-w-[85%]",
          isUser && "flex flex-col items-end",
        )}
      >
        <div
          className={cn(
            "rounded-2xl px-4 py-2.5",
            roleBgColors[message.role],
            isUser && "rounded-tr-sm",
            !isUser && "rounded-tl-sm",
          )}
        >
          {/* Role Label */}
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-medium capitalize text-muted-foreground">
              {message.role}
            </span>
            {message.tokens && (
              <Badge variant="outline" className="text-xs h-4 px-1">
                {message.tokens} tokens
              </Badge>
            )}
          </div>

          {/* Message Text */}
          <p className="text-sm whitespace-pre-wrap">{message.content}</p>

          {/* Tool Calls */}
          {message.toolCalls && message.toolCalls.length > 0 && (
            <div className="mt-3 space-y-2">
              {message.toolCalls.map((toolCall) => (
                <ToolCallCard key={toolCall.id} toolCall={toolCall} />
              ))}
            </div>
          )}
        </div>

        {/* Timestamp */}
        <div className="flex items-center gap-1 mt-1 text-xs text-muted-foreground">
          <Clock className="h-3 w-3" />
          {formatDistanceToNow(message.timestamp, { addSuffix: true })}
        </div>
      </div>
    </div>
  );
}

interface ToolCallCardProps {
  toolCall: ToolCall;
}

function ToolCallCard({ toolCall }: ToolCallCardProps) {
  const statusIcons = {
    pending: Clock,
    running: Loader2,
    completed: CheckCircle2,
    failed: XCircle,
  };

  const statusColors = {
    pending: "text-muted-foreground",
    running: "text-status-working animate-spin",
    completed: "text-green-500",
    failed: "text-destructive",
  };

  const StatusIcon = statusIcons[toolCall.status];

  return (
    <motion.div
      className="flex items-start gap-2 p-2 rounded-lg bg-background/50 border border-border/50"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
    >
      <div className="p-1 rounded bg-accent/50">
        <Wrench className="h-3 w-3 text-accent-foreground" />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <code className="text-xs font-semibold text-foreground">
            {toolCall.name}
          </code>
          <StatusIcon
            className={cn("h-3 w-3", statusColors[toolCall.status])}
          />
        </div>

        {toolCall.arguments && Object.keys(toolCall.arguments).length > 0 && (
          <code className="text-xs text-muted-foreground block mt-1 truncate">
            {JSON.stringify(toolCall.arguments)}
          </code>
        )}

        {toolCall.result && (
          <p className="text-xs text-muted-foreground mt-1 italic">
            → {toolCall.result}
          </p>
        )}
      </div>
    </motion.div>
  );
}
