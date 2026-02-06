import { motion } from "framer-motion";
import {
  Zap,
  LayoutGrid,
  Layers,
  ShieldCheck,
  Wifi,
  WifiOff,
  RefreshCw,
  Loader2,
} from "lucide-react";
import { AnimatedCounter } from "@/components/motion/AnimatedCounter";
import { ConnectionPulse } from "@/components/dashboard/ConnectionPulse";
import { ThemeToggle } from "@/components/ThemeToggle";
import { GatewaySettingsDialog } from "@/components/settings/GatewaySettingsDialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import type { SystemStatus } from "@/types/openclaw";
import type { ConnectionInfo, ConnectionStatus } from "@/config/gateway";
import { useGatewaySettings } from "@/contexts/GatewaySettingsContext";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";
import { useBreakpoint } from "@/hooks/useBreakpoint";
import { useOpenClawStore } from "@/openclaw/store";

interface MetricsHeaderProps {
  systemStatus: SystemStatus;
  connectionInfo?: ConnectionInfo;
  onReconnect?: () => void;
}

export function MetricsHeader({
  systemStatus,
  connectionInfo,
  onReconnect,
}: MetricsHeaderProps) {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [, setSearchParams] = useSearchParams();
  const breakpoint = useBreakpoint();
  const approvalsCount = useOpenClawStore((state) => state.approvals.length);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
  };

  const navigateToTab = (tab: string) => {
    setSearchParams({ tab }, { replace: true });
  };

  const status: ConnectionStatus =
    connectionInfo?.status ??
    (systemStatus.gatewayConnected ? "connected" : "disconnected");
  const isDemoMode =
    connectionInfo?.isDemoMode ?? !systemStatus.gatewayConnected;

  const statusLabel =
    status === "connected"
      ? "Online"
      : status === "connecting"
        ? "Connecting"
        : status === "reconnecting"
          ? "Reconnecting"
          : isDemoMode
            ? "Demo"
            : "Offline";

  const statusColorClass =
    status === "connected"
      ? "text-status-working"
      : status === "connecting" || status === "reconnecting"
        ? "text-status-idle"
        : "text-status-error";

  // Responsive: show fewer metrics on smaller screens
  const showAllMetrics = breakpoint === "desktop";
  const showClock = breakpoint !== "tablet";

  return (
    <motion.header
      className="sticky top-0 z-50 glass border-b border-border/50"
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.4, ease: [0.25, 0.1, 0.25, 1] }}
    >
      <div className="flex items-center justify-between px-6 h-16">
        {/* Left: Logo & Title */}
        <div className="flex items-center gap-3 shrink-0">
          <motion.div
            className="flex items-center gap-2"
            whileHover={{ scale: 1.02 }}
            transition={{ type: "spring", stiffness: 400 }}
          >
            <span className="text-2xl">🦞</span>
            <div>
              <h1 className="text-base font-semibold tracking-tight leading-none">
                OpenClaw
              </h1>
              <span className="text-xs text-muted-foreground">Sentinel</span>
            </div>
          </motion.div>
        </div>

        {/* Center: Connection Status — primary visual */}
        <ConnectionBadge
          status={status}
          label={statusLabel}
          colorClass={statusColorClass}
          connectionInfo={connectionInfo}
          gatewayConnected={systemStatus.gatewayConnected}
          onReconnect={onReconnect}
        />

        {/* Right: Metric Pills + Controls */}
        <div className="flex items-center gap-3 shrink-0">
          {/* Metric Pills */}
          <div className="flex items-center gap-2">
            <MetricPill
              icon={<Zap className="h-3.5 w-3.5" />}
              value={systemStatus.activeAgents}
              label="Agents"
              color="text-status-working"
              onClick={() => navigateToTab("missions")}
            />
            <MetricPill
              icon={<LayoutGrid className="h-3.5 w-3.5" />}
              value={systemStatus.tasksInQueue}
              label="Missions"
              color="text-accent"
              onClick={() => navigateToTab("missions")}
            />
            {showAllMetrics && (
              <>
                <MetricPill
                  icon={<Layers className="h-3.5 w-3.5" />}
                  value={systemStatus.totalSessions}
                  label="Sessions"
                  color="text-role-lead"
                  onClick={() => navigateToTab("sessions")}
                />
                <MetricPill
                  icon={<ShieldCheck className="h-3.5 w-3.5" />}
                  value={approvalsCount}
                  label="Approvals"
                  color="text-destructive"
                  onClick={() => navigateToTab("approvals")}
                />
              </>
            )}
          </div>

          {showClock && (
            <>
              <div className="h-6 w-px bg-border/50" />
              <span className="text-sm font-mono tabular-nums text-muted-foreground">
                {formatTime(currentTime)}
              </span>
            </>
          )}

          <div className="h-6 w-px bg-border/50" />

          <div className="flex items-center gap-1">
            <ThemeToggle />
            <GatewaySettingsDialog />
          </div>
        </div>
      </div>
    </motion.header>
  );
}

interface ConnectionBadgeProps {
  status: ConnectionStatus;
  label: string;
  colorClass: string;
  connectionInfo?: ConnectionInfo;
  gatewayConnected: boolean;
  onReconnect?: () => void;
}

function ConnectionBadge({
  status,
  label,
  colorClass,
  connectionInfo,
  gatewayConnected,
  onReconnect,
}: ConnectionBadgeProps) {
  const { settings } = useGatewaySettings();
  const isDemoMode = connectionInfo?.isDemoMode ?? !gatewayConnected;
  const isPaired = connectionInfo?.devicePaired ?? false;

  const statusIcon =
    status === "connected" ? (
      <Wifi className="h-3.5 w-3.5" />
    ) : status === "connecting" ? (
      <Loader2 className="h-3.5 w-3.5 animate-spin" />
    ) : status === "reconnecting" ? (
      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
    ) : (
      <WifiOff className="h-3.5 w-3.5" />
    );

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <motion.button
            className={cn(
              "flex items-center gap-2.5 px-4 py-2 rounded-full",
              "bg-secondary/40 hover:bg-secondary/70 transition-colors",
              "cursor-pointer",
            )}
            whileHover={{ scale: 1.02 }}
            onClick={() => {
              if (status === "disconnected" && onReconnect) {
                onReconnect();
              }
            }}
            data-testid="connection-status"
          >
            <ConnectionPulse status={status} />
            <span className={cn("text-sm font-medium", colorClass)}>
              {label}
            </span>
            <span className={colorClass}>{statusIcon}</span>
          </motion.button>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="w-64 p-3">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-sm">OpenClaw Gateway</span>
              <Badge
                variant={
                  status === "connected"
                    ? "default"
                    : status === "disconnected"
                      ? "destructive"
                      : "secondary"
                }
                className="text-xs"
              >
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </Badge>
            </div>

            <div className="space-y-1 text-xs text-muted-foreground">
              <div className="flex justify-between">
                <span>URL:</span>
                <span className="font-mono truncate ml-2">{settings.url}</span>
              </div>
              <div className="flex justify-between">
                <span>Pairing:</span>
                <span>{isPaired ? "Paired" : "Pending"}</span>
              </div>

              {connectionInfo?.lastConnected && (
                <div className="flex justify-between">
                  <span>Last connected:</span>
                  <span>
                    {formatDistanceToNow(connectionInfo.lastConnected, {
                      addSuffix: true,
                    })}
                  </span>
                </div>
              )}

              {connectionInfo && connectionInfo.messagesReceived > 0 && (
                <div className="flex justify-between">
                  <span>Messages received:</span>
                  <span>{connectionInfo.messagesReceived}</span>
                </div>
              )}

              {connectionInfo?.lastError && (
                <div className="flex justify-between text-destructive">
                  <span>Error:</span>
                  <span className="truncate ml-2">
                    {connectionInfo.lastError}
                  </span>
                </div>
              )}
            </div>

            {isDemoMode && (
              <div className="pt-2 border-t border-border">
                <p className="text-xs text-muted-foreground">
                  Running in demo mode with simulated data.
                  {status === "disconnected" && onReconnect && (
                    <span className="block mt-1 text-primary">
                      Click to retry connection.
                    </span>
                  )}
                </p>
              </div>
            )}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

interface MetricPillProps {
  icon: React.ReactNode;
  value: number;
  label: string;
  color: string;
  onClick?: () => void;
}

function MetricPill({ icon, value, label, color, onClick }: MetricPillProps) {
  return (
    <motion.button
      className={cn(
        "flex items-center gap-2 rounded-full px-3 py-1.5",
        "bg-secondary/40 hover:bg-secondary/70 transition-colors",
        "cursor-pointer",
      )}
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.98 }}
      transition={{ type: "spring", stiffness: 400 }}
      onClick={onClick}
    >
      <span className={color}>{icon}</span>
      <AnimatedCounter
        value={value}
        className="text-sm font-semibold tabular-nums"
      />
      <span className="text-xs text-muted-foreground hidden xl:inline">
        {label}
      </span>
    </motion.button>
  );
}
