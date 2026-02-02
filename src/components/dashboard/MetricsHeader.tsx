import { motion } from 'framer-motion';
import { Activity, Zap, Clock, Wifi, WifiOff } from 'lucide-react';
import { AnimatedCounter } from '@/components/motion/AnimatedCounter';
import { StatusIndicator } from '@/components/motion/StatusIndicator';
import { ThemeToggle } from '@/components/ThemeToggle';
import type { SystemStatus } from '@/types/openclaw';
import { useEffect, useState } from 'react';

interface MetricsHeaderProps {
  systemStatus: SystemStatus;
}

export function MetricsHeader({ systemStatus }: MetricsHeaderProps) {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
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
            transition={{ type: 'spring', stiffness: 400 }}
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
          
          <div className="h-8 w-px bg-border" />
          
          <motion.div
            className="flex items-center gap-2"
            whileHover={{ scale: 1.05 }}
          >
            {systemStatus.gatewayConnected ? (
              <>
                <StatusIndicator status="WORKING" size="sm" />
                <Wifi className="h-4 w-4 text-status-working" />
                <span className="text-sm font-medium text-status-working">Online</span>
              </>
            ) : (
              <>
                <StatusIndicator status="OFFLINE" size="sm" />
                <WifiOff className="h-4 w-4 text-status-offline" />
                <span className="text-sm font-medium text-status-offline">Offline</span>
              </>
            )}
          </motion.div>
        </div>
      </div>
    </motion.header>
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
      whileHover={{ scale: 1.02, backgroundColor: 'hsl(var(--secondary))' }}
      transition={{ type: 'spring', stiffness: 400 }}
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
