import { motion } from "framer-motion";
import { Folder, Zap, MessageSquare, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { StatusIndicator } from "@/components/motion/StatusIndicator";
import { AnimatedCounter } from "@/components/motion/AnimatedCounter";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import type { Agent } from "@/types/openclaw";
import { cn } from "@/lib/utils";

interface AgentHeaderProps {
  agent: Agent;
}

const roleColors = {
  LEAD: "bg-role-lead text-white",
  SPC: "bg-role-specialist text-white",
  INT: "bg-role-integrator text-white",
};

const roleLabels = {
  LEAD: "Lead Agent",
  SPC: "Specialist",
  INT: "Integrator",
};

export function AgentHeader({ agent }: AgentHeaderProps) {
  return (
    <motion.div
      className="relative overflow-hidden"
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
    >
      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-to-br from-secondary/50 via-background to-background" />

      <div className="relative px-6 py-8">
        {/* Breadcrumb Navigation */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.1 }}
          className="mb-6"
        >
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link to="/">Dashboard</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link to="/">Agents</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{agent.identity.name}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </motion.div>

        {/* Agent Identity */}
        <div className="flex items-start gap-6">
          {/* Large Avatar */}
          <motion.div
            className="relative"
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.15, type: "spring", stiffness: 300 }}
          >
            <Avatar className="h-24 w-24 border-4 border-background shadow-lg">
              <AvatarFallback className="bg-secondary text-4xl">
                {agent.identity.emoji}
              </AvatarFallback>
            </Avatar>
            <div className="absolute -bottom-1 -right-1">
              <StatusIndicator status={agent.status} size="lg" />
            </div>
          </motion.div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <motion.div
              className="flex items-center gap-3 flex-wrap"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <h1 className="text-3xl font-bold tracking-tight">
                {agent.identity.name}
              </h1>
              <Badge className={cn("text-xs", roleColors[agent.role])}>
                {roleLabels[agent.role]}
              </Badge>
            </motion.div>

            <motion.p
              className="text-lg text-muted-foreground mt-1"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.25 }}
            >
              {agent.identity.vibe}
            </motion.p>

            {/* Workspace Path */}
            <motion.div
              className="flex items-center gap-2 mt-3 text-sm text-muted-foreground"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
            >
              <Folder className="h-4 w-4" />
              <code className="bg-muted px-2 py-0.5 rounded text-xs">
                {agent.workspace}
              </code>
            </motion.div>

            {/* Quick Stats */}
            <motion.div
              className="flex items-center gap-6 mt-4"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35 }}
            >
              {/* Primary stat — tokens — larger */}
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-status-working/10">
                  <Zap className="h-5 w-5 text-status-working" />
                </div>
                <div>
                  <div className="text-lg font-semibold tabular-nums">
                    <AnimatedCounter
                      value={Math.round(agent.totalTokens / 1000)}
                    />
                    k
                  </div>
                  <div className="text-xs text-muted-foreground">
                    tokens used
                  </div>
                </div>
              </div>

              <div className="w-px h-8 bg-border" />

              {/* Secondary stats */}
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-md bg-accent/50">
                  <MessageSquare className="h-4 w-4 text-accent-foreground" />
                </div>
                <div>
                  <div className="text-sm font-medium tabular-nums">
                    <AnimatedCounter value={agent.activeSessions} />
                  </div>
                  <div className="text-xs text-muted-foreground">sessions</div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-md bg-primary/10">
                  <Sparkles className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <div className="text-sm font-medium tabular-nums">
                    <AnimatedCounter value={agent.skills.length} />
                  </div>
                  <div className="text-xs text-muted-foreground">skills</div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
