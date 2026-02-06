import { motion } from "framer-motion";
import { Cpu, Server } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { NodeInfo } from "@/types/openclaw";

interface NodesPanelProps {
  nodes: NodeInfo[];
}

const statusConfig: Record<
  string,
  { color: string; dot: string; label: string }
> = {
  online: {
    color: "text-status-working",
    dot: "bg-status-working",
    label: "Online",
  },
  offline: {
    color: "text-status-error",
    dot: "bg-status-error",
    label: "Offline",
  },
  unknown: {
    color: "text-muted-foreground",
    dot: "bg-muted-foreground",
    label: "Unknown",
  },
};

export function NodesPanel({ nodes }: NodesPanelProps) {
  return (
    <motion.div
      className="flex flex-col h-full"
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div className="px-4 py-3 border-b border-border flex items-center justify-between">
        <h2 className="text-sm font-semibold">Nodes</h2>
        {nodes.length > 0 && (
          <Badge variant="secondary" className="text-xs">
            {nodes.length}
          </Badge>
        )}
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {nodes.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-3">
            <Server className="h-10 w-10 opacity-40" />
            <div className="text-center">
              <p className="text-sm font-medium">No nodes connected</p>
              <p className="text-xs mt-1">
                Nodes provide compute for your agents
              </p>
            </div>
          </div>
        )}
        {nodes.map((node) => (
          <NodeCard key={node.id} node={node} />
        ))}
      </div>
    </motion.div>
  );
}

function NodeCard({ node }: { node: NodeInfo }) {
  const status = node.status ?? "unknown";
  const config = statusConfig[status] ?? statusConfig.unknown;

  return (
    <TooltipProvider>
      <motion.div
        className="rounded-lg border border-border/50 p-3 bg-card hover:bg-secondary/30 transition-colors"
        layout
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cpu className={cn("h-4 w-4", config.color)} />
            <span className="text-sm font-medium">{node.name ?? node.id}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className={cn("h-2 w-2 rounded-full", config.dot)} />
            <span className={cn("text-xs", config.color)}>{config.label}</span>
          </div>
        </div>

        <div className="mt-2 flex items-center gap-2 flex-wrap">
          <Badge
            variant={node.paired ? "default" : "outline"}
            className="text-xs"
          >
            {node.paired ? "Paired" : "Unpaired"}
          </Badge>
          {node.caps?.map((cap) => (
            <Tooltip key={cap}>
              <TooltipTrigger asChild>
                <Badge variant="secondary" className="text-xs">
                  {cap}
                </Badge>
              </TooltipTrigger>
              <TooltipContent>Capability: {cap}</TooltipContent>
            </Tooltip>
          ))}
        </div>
      </motion.div>
    </TooltipProvider>
  );
}
