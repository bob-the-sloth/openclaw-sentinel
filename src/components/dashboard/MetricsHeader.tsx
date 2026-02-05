import { motion } from "framer-motion";
import { Activity, Zap, Wifi, WifiOff, RefreshCw, Loader2 } from "lucide-react";
import { AnimatedCounter } from "@/components/motion/AnimatedCounter";
import { StatusIndicator } from "@/components/motion/StatusIndicator";
import { ThemeToggle } from "@/components/ThemeToggle";
import { GatewaySettingsDialog } from "@/components/settings/GatewaySettingsDialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { SystemStatus } from "@/types/openclaw";
import type { ConnectionInfo } from "@/config/gateway";
import { useGatewaySettings } from "@/contexts/GatewaySettingsContext";
import { useEffect, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";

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

  const formatDate = (date: Date) => {
    return date.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  };

  return (
    <motion.header
      className="sticky top-0 z-50 glass border-b border-border/50"
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.4, ease: [0.25, 0.1, 0.25, 1] }}
    >
      <div className="flex items-center justify-between px-6 py-4">
        {/* Left: Logo & Title */}
        <div className="flex items-center gap-4">
          <motion.div
            className="flex items-center gap-2"
            whileHover={{ scale: 1.02 }}
            transition={{ type: "spring", stiffness: 400 }}
          >
            <span className="text-2xl">🦞</span>
            <h1 className="text-xl font-semibold tracking-tight">OpenClaw</h1>
          </motion.div>
          <span className="text-muted-foreground text-sm">Mission Control</span>
        </div>

        {/* Center: Key Metrics */}
        <div className="flex items-center gap-8">
          <MetricPill
            icon={<Zap className="h-4 w-4" />}
            value={systemStatus.activeAgents}
            label="AGENTS ACTIVE"
            color="text-status-working"
          />
          <MetricPill
            icon={<Activity className="h-4 w-4" />}
            value={systemStatus.tasksInQueue}
            label="TASKS IN QUEUE"
            color="text-accent"
          />
        </div>

        {/* Right: Time & Status */}
        <div className="flex items-center gap-6">
          <div className="flex flex-col items-end">
            <motion.span
              className="text-lg font-mono font-medium tabular-nums"
              key={formatTime(currentTime)}
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
            >
              {formatTime(currentTime)}
            </motion.span>
            <span className="text-xs text-muted-foreground">
              {formatDate(currentTime)}
            </span>
          </div>

          <div className="h-8 w-px bg-border" />

          <ThemeToggle />

          <GatewaySettingsDialog />

          <div className="h-8 w-px bg-border" />

          <ConnectionStatusIndicator
            connectionInfo={connectionInfo}
            gatewayConnected={systemStatus.gatewayConnected}
            onReconnect={onReconnect}
          />
        </div>
      </div>
    </motion.header>
  );
}

interface ConnectionStatusIndicatorProps {
  connectionInfo?: ConnectionInfo;
  gatewayConnected: boolean;
  onReconnect?: () => void;
}

function ConnectionStatusIndicator({
  connectionInfo,
  gatewayConnected,
  onReconnect,
}: ConnectionStatusIndicatorProps) {
  const { settings } = useGatewaySettings();
  const status =
    connectionInfo?.status ?? (gatewayConnected ? "connected" : "disconnected");
  const isDemoMode = connectionInfo?.isDemoMode ?? !gatewayConnected;
  const isPaired = connectionInfo?.devicePaired ?? false;

  const getStatusConfig = () => {
    switch (status) {
      case "connecting":
        return {
          icon: <Loader2 className="h-4 w-4 animate-spin" />,
          label: "Connecting...",
          colorClass: "text-status-idle",
          statusType: "IDLE" as const,
        };
      case "connected":
        return {
          icon: <Wifi className="h-4 w-4" />,
          label: "Online",
          colorClass: "text-status-working",
          statusType: "WORKING" as const,
        };
      case "reconnecting":
        return {
          icon: <RefreshCw className="h-4 w-4 animate-spin" />,
          label: `Reconnecting (${connectionInfo?.reconnectAttempts ?? 0}/5)`,
          colorClass: "text-orange-500",
          statusType: "IDLE" as const,
        };
      case "disconnected":
      default:
        return {
          icon: <WifiOff className="h-4 w-4" />,
          label: isDemoMode ? "Demo Mode" : "Offline",
          colorClass: "text-status-offline",
          statusType: "OFFLINE" as const,
        };
    }
  };

  const config = getStatusConfig();

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <motion.button
            className={cn(
              "flex items-center gap-2 px-3 py-1.5 rounded-full",
              "bg-secondary/50 hover:bg-secondary transition-colors",
              "cursor-pointer",
            )}
            whileHover={{ scale: 1.05 }}
            onClick={() => {
              if (status === "disconnected" && onReconnect) {
                onReconnect();
              }
            }}
            data-testid="connection-status"
          >
            <StatusIndicator status={config.statusType} size="sm" />
            <span className={config.colorClass}>{config.icon}</span>
            <span className={cn("text-sm font-medium", config.colorClass)}>
              {config.label}
            </span>
          </motion.button>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="w-64 p-3">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold">OpenClaw Gateway</span>
              <span
                className={cn("text-xs font-medium px-2 py-0.5 rounded-full", {
                  "bg-status-working/20 text-status-working":
                    status === "connected",
                  "bg-status-idle/20 text-status-idle":
                    status === "connecting" || status === "reconnecting",
                  "bg-status-offline/20 text-status-offline":
                    status === "disconnected",
                })}
              >
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </span>
            </div>

            <div className="space-y-1 text-xs text-muted-foreground">
              <div className="flex justify-between">
                <span>URL:</span>
                <span className="font-mono">{settings.url}</span>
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
                  <span>{connectionInfo.lastError}</span>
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
}

function MetricPill({ icon, value, label, color }: MetricPillProps) {
  return (
    <motion.div
      className="flex items-center gap-3 rounded-full bg-secondary/50 px-4 py-2"
      whileHover={{ scale: 1.02, backgroundColor: "hsl(var(--secondary))" }}
      transition={{ type: "spring", stiffness: 400 }}
    >
      <span className={color}>{icon}</span>
      <div className="flex items-baseline gap-2">
        <AnimatedCounter
          value={value}
          className="text-xl font-bold tabular-nums"
        />
        <span className="text-xs font-medium text-muted-foreground tracking-wide">
          {label}
        </span>
      </div>
    </motion.div>
  );
}
