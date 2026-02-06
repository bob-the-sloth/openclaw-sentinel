import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle, Clock, ShieldAlert } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import type { ExecApproval } from "@/types/openclaw";
import { Input } from "@/components/ui/input";
import { useState } from "react";

interface ApprovalsPanelProps {
  approvals: ExecApproval[];
  approvalPolicyMode?: "ask" | "allowlist" | "auto";
  allowlistPatterns?: string[];
  approvalsListSupported?: boolean | null;
  onResolve: (approvalId: string, decision: "approve" | "deny") => void;
  onSetPolicy?: (mode: "ask" | "allowlist" | "auto") => void;
  onSetAllowlist?: (patterns: string[]) => void;
}

function getUrgencyLevel(requestedAt?: Date): "low" | "medium" | "high" {
  if (!requestedAt) return "low";
  const waitMs = Date.now() - new Date(requestedAt).getTime();
  if (waitMs > 5 * 60 * 1000) return "high"; // > 5 minutes
  if (waitMs > 2 * 60 * 1000) return "medium"; // > 2 minutes
  return "low";
}

const urgencyColors = {
  low: "bg-muted text-muted-foreground",
  medium: "bg-accent/20 text-accent",
  high: "bg-destructive/20 text-destructive",
};

const urgencyLabels = {
  low: "Normal",
  medium: "Waiting",
  high: "Urgent",
};

export function ApprovalsPanel({
  approvals,
  approvalPolicyMode = "ask",
  allowlistPatterns = [],
  approvalsListSupported,
  onResolve,
  onSetPolicy,
  onSetAllowlist,
}: ApprovalsPanelProps) {
  const [allowlistDraft, setAllowlistDraft] = useState(
    allowlistPatterns.join(", "),
  );

  return (
    <motion.div
      className="flex flex-col h-full"
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div className="px-4 py-3 border-b border-border flex items-center justify-between">
        <h2 className="text-sm font-semibold">Exec Approvals</h2>
        {approvals.length > 0 && (
          <Badge variant="destructive" className="text-xs">
            {approvals.length} pending
          </Badge>
        )}
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {(onSetPolicy || onSetAllowlist) && (
          <div className="rounded-md border border-border bg-muted/40 p-3 space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium">Policy</span>
              {onSetPolicy && (
                <>
                  <Button
                    size="sm"
                    variant={approvalPolicyMode === "ask" ? "default" : "outline"}
                    onClick={() => onSetPolicy("ask")}
                  >
                    Ask
                  </Button>
                  <Button
                    size="sm"
                    variant={
                      approvalPolicyMode === "allowlist" ? "default" : "outline"
                    }
                    onClick={() => onSetPolicy("allowlist")}
                  >
                    Allowlist
                  </Button>
                  <Button
                    size="sm"
                    variant={approvalPolicyMode === "auto" ? "default" : "outline"}
                    onClick={() => onSetPolicy("auto")}
                  >
                    Auto
                  </Button>
                </>
              )}
            </div>
            {onSetAllowlist && (
              <div className="flex items-center gap-2">
                <Input
                  value={allowlistDraft}
                  onChange={(event) => setAllowlistDraft(event.target.value)}
                  placeholder="tool:* , shell:ls"
                  className="h-8 text-xs"
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    onSetAllowlist(
                      allowlistDraft
                        .split(",")
                        .map((item) => item.trim())
                        .filter(Boolean),
                    )
                  }
                >
                  Save
                </Button>
              </div>
            )}
          </div>
        )}

        {approvalsListSupported === false && (
          <div className="rounded-md border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
            Pending approvals list unsupported by this gateway version; showing
            event-driven approvals only.
          </div>
        )}
        {approvals.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-3">
            <CheckCircle className="h-10 w-10 opacity-40" />
            <div className="text-center">
              <p className="text-sm font-medium">All caught up!</p>
              <p className="text-xs mt-1">No pending approvals</p>
            </div>
          </div>
        )}
        <AnimatePresence mode="popLayout">
          {approvals.map((approval) => (
            <ApprovalCard
              key={approval.id}
              approval={approval}
              onResolve={onResolve}
            />
          ))}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

interface ApprovalCardProps {
  approval: ExecApproval;
  onResolve: (approvalId: string, decision: "approve" | "deny") => void;
}

function ApprovalCard({ approval, onResolve }: ApprovalCardProps) {
  const urgency = getUrgencyLevel(approval.requestedAt);

  return (
    <motion.div
      className="rounded-lg border border-border/50 p-3 bg-card"
      layout
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -20, scale: 0.95 }}
      transition={{ type: "spring", stiffness: 400, damping: 30 }}
    >
      <div className="flex items-start gap-2">
        <ShieldAlert
          className={cn(
            "h-4 w-4 mt-0.5 shrink-0",
            urgency === "high"
              ? "text-destructive"
              : urgency === "medium"
                ? "text-accent"
                : "text-muted-foreground",
          )}
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">Approval request</span>
            <Badge className={cn("text-xs", urgencyColors[urgency])}>
              {urgencyLabels[urgency]}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            {approval.request ?? "Execution request awaiting approval"}
          </p>

          {/* Wait time */}
          {approval.requestedAt && (
            <div className="flex items-center gap-1 mt-1.5 text-xs text-muted-foreground">
              <Clock className="h-3 w-3" />
              <span>
                Waiting{" "}
                {formatDistanceToNow(approval.requestedAt, {
                  addSuffix: false,
                })}
              </span>
            </div>
          )}

          {/* Collapsible details */}
          {approval.details && (
            <Collapsible className="mt-2">
              <CollapsibleTrigger className="text-xs text-muted-foreground hover:text-foreground transition-colors">
                Show details
              </CollapsibleTrigger>
              <CollapsibleContent>
                <pre className="mt-2 text-xs bg-muted/50 rounded-md p-2 overflow-x-auto font-mono">
                  {typeof approval.details === "string"
                    ? approval.details
                    : JSON.stringify(approval.details, null, 2)}
                </pre>
              </CollapsibleContent>
            </Collapsible>
          )}
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <Button size="sm" onClick={() => onResolve(approval.id, "approve")}>
          Approve
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => onResolve(approval.id, "deny")}
        >
          Deny
        </Button>
      </div>
    </motion.div>
  );
}
