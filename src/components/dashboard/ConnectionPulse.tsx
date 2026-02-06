import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import type { ConnectionStatus } from "@/config/gateway";

interface ConnectionPulseProps {
  status: ConnectionStatus;
  className?: string;
}

const statusColors: Record<ConnectionStatus, string> = {
  connected: "bg-status-working",
  connecting: "bg-status-idle",
  reconnecting: "bg-status-idle",
  disconnected: "bg-status-error",
};

export function ConnectionPulse({ status, className }: ConnectionPulseProps) {
  const color = statusColors[status];
  const isAlive = status === "connected";
  const isConnecting = status === "connecting" || status === "reconnecting";

  return (
    <div className={cn("relative flex items-center justify-center", className)}>
      {/* Outer breathing ring */}
      {isAlive && (
        <motion.div
          className={cn("absolute rounded-full", color, "opacity-20")}
          style={{ width: 32, height: 32 }}
          animate={{
            scale: [1, 1.6, 1],
            opacity: [0.2, 0, 0.2],
          }}
          transition={{
            duration: 2.5,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />
      )}

      {/* Middle ring */}
      {isAlive && (
        <motion.div
          className={cn("absolute rounded-full", color, "opacity-30")}
          style={{ width: 24, height: 24 }}
          animate={{
            scale: [1, 1.4, 1],
            opacity: [0.3, 0, 0.3],
          }}
          transition={{
            duration: 2.5,
            repeat: Infinity,
            ease: "easeInOut",
            delay: 0.3,
          }}
        />
      )}

      {/* Spinner for connecting state */}
      {isConnecting && (
        <motion.div
          className={cn(
            "absolute rounded-full border-2 border-transparent",
            "border-t-status-idle border-r-status-idle",
          )}
          style={{ width: 28, height: 28 }}
          animate={{ rotate: 360 }}
          transition={{
            duration: 1,
            repeat: Infinity,
            ease: "linear",
          }}
        />
      )}

      {/* Core dot */}
      <motion.div
        className={cn("rounded-full", color)}
        style={{ width: 10, height: 10 }}
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 400, damping: 20 }}
      />
    </div>
  );
}
