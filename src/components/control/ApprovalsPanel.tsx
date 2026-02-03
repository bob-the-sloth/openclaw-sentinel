import { motion } from 'framer-motion';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ExecApproval } from '@/types/openclaw';

interface ApprovalsPanelProps {
  approvals: ExecApproval[];
  onResolve: (approvalId: string, decision: 'approve' | 'deny') => void;
}

export function ApprovalsPanel({ approvals, onResolve }: ApprovalsPanelProps) {
  return (
    <motion.div
      className="flex flex-col h-full"
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div className="px-4 py-3 border-b border-border">
        <h2 className="text-sm font-semibold">Exec Approvals</h2>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {approvals.length === 0 && (
          <div className="text-sm text-muted-foreground">No pending approvals.</div>
        )}
        {approvals.map((approval) => (
          <div key={approval.id} className="rounded-lg border border-border/50 p-3">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-accent mt-0.5" />
              <div className="flex-1">
                <div className="text-sm font-medium">Approval request</div>
                <div className="text-xs text-muted-foreground mt-1">
                  {approval.request ?? 'Execution request awaiting approval'}
                </div>
              </div>
            </div>
            <div className="mt-3 flex gap-2">
              <Button size="sm" onClick={() => onResolve(approval.id, 'approve')}>
                Approve
              </Button>
              <Button size="sm" variant="outline" onClick={() => onResolve(approval.id, 'deny')}>
                Deny
              </Button>
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
}
