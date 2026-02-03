import { motion } from 'framer-motion';
import { Cpu } from 'lucide-react';
import type { NodeInfo } from '@/types/openclaw';

interface NodesPanelProps {
  nodes: NodeInfo[];
}

export function NodesPanel({ nodes }: NodesPanelProps) {
  return (
    <motion.div
      className="flex flex-col h-full"
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div className="px-4 py-3 border-b border-border">
        <h2 className="text-sm font-semibold">Nodes</h2>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {nodes.length === 0 && (
          <div className="text-sm text-muted-foreground">No nodes connected.</div>
        )}
        {nodes.map((node) => (
          <div key={node.id} className="rounded-lg border border-border/50 p-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">{node.name ?? node.id}</span>
              </div>
              <span className="text-xs text-muted-foreground">{node.status ?? 'unknown'}</span>
            </div>
            <div className="mt-2 text-xs text-muted-foreground">
              {node.paired ? 'Paired' : 'Unpaired'}
              {node.caps?.length ? ` • ${node.caps.join(', ')}` : ''}
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
}
