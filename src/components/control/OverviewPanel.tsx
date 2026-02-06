import { Activity, Clock, Cpu, Server, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ConnectionInfo } from "@/config/gateway";
import type { SystemStatus } from "@/types/openclaw";
import type { ReactNode } from "react";

interface OverviewPanelProps {
  systemStatus: SystemStatus;
  connectionInfo: ConnectionInfo;
  modelsCount: number;
  channelsCount: number;
  cronCount: number;
  onRefresh: () => void;
  onRefreshPresence: () => void;
}

export function OverviewPanel({
  systemStatus,
  connectionInfo,
  modelsCount,
  channelsCount,
  cronCount,
  onRefresh,
  onRefreshPresence,
}: OverviewPanelProps) {
  return (
    <div className="flex-1 overflow-auto p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Overview</h2>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={onRefreshPresence}>
            Refresh Presence
          </Button>
          <Button size="sm" onClick={onRefresh}>
            Refresh All
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
        <MetricCard
          icon={<Activity className="h-4 w-4" />}
          label="Gateway"
          value={connectionInfo.status}
          badgeVariant={
            connectionInfo.status === "connected" ? "default" : "destructive"
          }
        />
        <MetricCard
          icon={<Cpu className="h-4 w-4" />}
          label="Models"
          value={String(modelsCount)}
        />
        <MetricCard
          icon={<Server className="h-4 w-4" />}
          label="Channels"
          value={String(channelsCount)}
        />
        <MetricCard
          icon={<Clock className="h-4 w-4" />}
          label="Cron Jobs"
          value={String(cronCount)}
        />
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">System Snapshot</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <div className="flex items-center justify-between">
            <span>Active agents</span>
            <span>{systemStatus.activeAgents}</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Queued work</span>
            <span>{systemStatus.tasksInQueue}</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Sessions</span>
            <span>{systemStatus.totalSessions}</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Approvals</span>
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5" />
              {connectionInfo.approvalsListSupported === false
                ? "events-only"
                : "full"}
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function MetricCard({
  icon,
  label,
  value,
  badgeVariant = "secondary",
}: {
  icon: ReactNode;
  label: string;
  value: string;
  badgeVariant?: "default" | "secondary" | "destructive" | "outline";
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-xs font-medium text-muted-foreground">
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex items-center justify-between">
        <span className="text-lg font-semibold">{value}</span>
        <Badge variant={badgeVariant} className="gap-1">
          {icon}
        </Badge>
      </CardContent>
    </Card>
  );
}
