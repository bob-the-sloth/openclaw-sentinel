import { motion } from "framer-motion";
import {
  Clock,
  Layers,
  Terminal,
  Globe,
  Laptop,
  Plug,
  Trash2,
  SlidersHorizontal,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "@/components/ui/tooltip";
import { VirtualList } from "@/components/ui/virtual-list";
import { cn } from "@/lib/utils";
import type { Session, SessionOrigin, SessionStatus } from "@/types/openclaw";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface SessionsPanelProps {
  sessions: Session[];
  selectedSessionKey?: string;
  onSelectSession: (sessionKey: string) => void;
  onPatchSession?: (
    sessionKey: string,
    patch: Record<string, unknown>,
  ) => Promise<void>;
  onDeleteSession?: (sessionKey: string, confirmToken: string) => Promise<void>;
}

const statusBadgeConfig: Record<
  SessionStatus,
  { variant: "default" | "secondary" | "outline"; className: string }
> = {
  active: { variant: "default", className: "bg-status-working text-white" },
  idle: {
    variant: "secondary",
    className: "bg-status-idle/20 text-status-idle",
  },
  closed: { variant: "outline", className: "text-muted-foreground" },
};

const originConfig: Record<
  SessionOrigin,
  { icon: typeof Terminal; color: string; label: string }
> = {
  cli: { icon: Terminal, color: "text-status-working", label: "CLI" },
  api: { icon: Plug, color: "text-accent", label: "API" },
  web: { icon: Globe, color: "text-role-lead", label: "Web" },
  mcp: { icon: Laptop, color: "text-role-specialist", label: "MCP" },
};

export function SessionsPanel({
  sessions,
  selectedSessionKey,
  onSelectSession,
  onPatchSession,
  onDeleteSession,
}: SessionsPanelProps) {
  return (
    <motion.div
      className="flex flex-col h-full"
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div className="px-4 py-3 border-b border-border flex items-center justify-between">
        <h2 className="text-sm font-semibold">Sessions</h2>
        {sessions.length > 0 && (
          <Badge variant="secondary" className="text-xs">
            {sessions.length}
          </Badge>
        )}
      </div>
      {sessions.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground gap-3">
          <Layers className="h-10 w-10 opacity-40" />
          <div className="text-center">
            <p className="text-sm font-medium">No sessions yet</p>
            <p className="text-xs mt-1">
              Sessions appear when agents start working
            </p>
          </div>
        </div>
      ) : (
        <TooltipProvider>
          <VirtualList
            items={sessions}
            itemHeight={72}
            className="flex-1"
            getKey={(session) => session.sessionKey}
            renderItem={(session) => (
              <SessionRow
                session={session}
                isSelected={session.sessionKey === selectedSessionKey}
                onSelect={() => onSelectSession(session.sessionKey)}
                onPatchSession={onPatchSession}
                onDeleteSession={onDeleteSession}
              />
            )}
          />
        </TooltipProvider>
      )}
    </motion.div>
  );
}

interface SessionRowProps {
  session: Session;
  isSelected: boolean;
  onSelect: () => void;
  onPatchSession?: (
    sessionKey: string,
    patch: Record<string, unknown>,
  ) => Promise<void>;
  onDeleteSession?: (sessionKey: string, confirmToken: string) => Promise<void>;
}

function SessionRow({
  session,
  isSelected,
  onSelect,
  onPatchSession,
  onDeleteSession,
}: SessionRowProps) {
  const statusCfg = statusBadgeConfig[session.status];
  const originCfg = originConfig[session.origin ?? "cli"];
  const OriginIcon = originCfg.icon;
  const [confirmText, setConfirmText] = useState("");

  return (
    <div
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") onSelect();
      }}
      role="button"
      tabIndex={0}
      className={cn(
        "w-full px-4 py-3 text-left border-b border-border/50 hover:bg-secondary/40 transition-colors",
        isSelected && "bg-secondary/60",
      )}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <OriginIcon className={cn("h-3.5 w-3.5 shrink-0", originCfg.color)} />
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="text-sm font-medium truncate">
                {session.sessionKey}
              </span>
            </TooltipTrigger>
            <TooltipContent>{session.sessionKey}</TooltipContent>
          </Tooltip>
        </div>
        <Badge
          variant={statusCfg.variant}
          className={cn("text-xs shrink-0 ml-2", statusCfg.className)}
        >
          {session.status}
        </Badge>
      </div>
      <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
        <span className={originCfg.color}>{originCfg.label}</span>
        <span>{(session.tokensUsed / 1000).toFixed(1)}k tokens</span>
        <div className="flex items-center gap-1">
          <Clock className="h-3 w-3" />
          <span>{session.transcript?.length ?? 0} msgs</span>
        </div>
        {onPatchSession && (
          <Button
            size="sm"
            variant="ghost"
            className="h-6 px-2 text-[11px]"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onPatchSession(session.sessionKey, { thinking: true });
            }}
          >
            <SlidersHorizontal className="h-3 w-3 mr-1" />
            Patch
          </Button>
        )}
        {onDeleteSession && (
          <Dialog>
            <DialogTrigger asChild>
              <Button
                size="sm"
                variant="ghost"
                className="h-6 px-2 text-[11px] text-destructive"
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                }}
              >
                <Trash2 className="h-3 w-3 mr-1" />
                Delete
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Delete session {session.sessionKey}</DialogTitle>
              </DialogHeader>
              <p className="text-sm text-muted-foreground">
                Type <code>DELETE SESSION</code> to confirm.
              </p>
              <Input
                value={confirmText}
                onChange={(event) => setConfirmText(event.target.value)}
                placeholder="DELETE SESSION"
              />
              <Button
                variant="destructive"
                onClick={() => onDeleteSession(session.sessionKey, confirmText)}
              >
                Confirm Delete
              </Button>
            </DialogContent>
          </Dialog>
        )}
      </div>
    </div>
  );
}
