import { motion } from 'framer-motion';
import type { AgentStatus } from '@/types/openclaw';
import { cn } from '@/lib/utils';

interface StatusIndicatorProps {
  status: AgentStatus;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
}

const statusConfig = {
  WORKING: {
    color: 'bg-status-working',
    label: 'Working',
    pulse: true,
  },
  IDLE: {
    color: 'bg-status-idle',
    label: 'Idle',
    pulse: false,
  },
  OFFLINE: {
    color: 'bg-status-offline',
    label: 'Offline',
    pulse: false,
  },
};

const sizeConfig = {
  sm: 'h-2 w-2',
  md: 'h-2.5 w-2.5',
  lg: 'h-3 w-3',
};

export function StatusIndicator({ status, size = 'md', showLabel = false }: StatusIndicatorProps) {
  const config = statusConfig[status];
  
  return (
    <div className="flex items-center gap-2">
      <div className="relative">
        <motion.div
          className={cn(
            'rounded-full',
            sizeConfig[size],
            config.color
          )}
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 400, damping: 20 }}
        />
        {config.pulse && (
          <motion.div
            className={cn(
              'absolute inset-0 rounded-full',
              config.color,
              'opacity-75'
            )}
            animate={{
              scale: [1, 2, 1],
              opacity: [0.75, 0, 0.75],
            }}
            transition={{
              duration: 2,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          />
        )}
      </div>
      {showLabel && (
        <motion.span
          className="text-xs font-medium text-muted-foreground"
          initial={{ opacity: 0, x: -5 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.1 }}
        >
          {config.label}
        </motion.span>
      )}
    </div>
  );
}
