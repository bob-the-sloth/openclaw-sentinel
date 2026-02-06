import { motion } from "framer-motion";
import { formatDistanceToNow } from "date-fns";
import { MessageSquare, ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import type { TaskComment, Agent } from "@/types/openclaw";
import { cn } from "@/lib/utils";

interface TaskDiscussionProps {
  comments: TaskComment[];
  agents: Agent[];
  maxHeight?: string;
  defaultOpen?: boolean;
}

export function TaskDiscussion({
  comments,
  agents,
  maxHeight = "200px",
  defaultOpen = false,
}: TaskDiscussionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  const getAgent = (agentId: string) => agents.find((a) => a.id === agentId);

  if (comments.length === 0) {
    return null;
  }

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-between px-2 h-8 text-muted-foreground hover:text-foreground"
        >
          <div className="flex items-center gap-2">
            <MessageSquare className="h-3.5 w-3.5" />
            <span className="text-xs">
              {comments.length} agent comment{comments.length !== 1 ? "s" : ""}
            </span>
          </div>
          {isOpen ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ScrollArea className={cn("mt-2")} style={{ maxHeight }}>
          <div className="space-y-3 pr-3">
            {comments.map((comment, index) => {
              const agent = getAgent(comment.agentId);
              if (!agent) return null;

              return (
                <motion.div
                  key={comment.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="flex gap-2"
                >
                  <Avatar className="h-6 w-6 shrink-0">
                    <AvatarFallback className="text-[10px] bg-secondary">
                      {agent.identity.emoji}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium">
                        {agent.identity.name}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(comment.timestamp), {
                          addSuffix: true,
                        })}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                      {comment.content}
                    </p>
                    {comment.mentions && comment.mentions.length > 0 && (
                      <div className="flex items-center gap-1 mt-1">
                        <span className="text-xs text-accent">
                          @
                          {comment.mentions
                            .map((id) => getAgent(id)?.identity.name)
                            .filter(Boolean)
                            .join(", @")}
                        </span>
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </ScrollArea>
      </CollapsibleContent>
    </Collapsible>
  );
}
