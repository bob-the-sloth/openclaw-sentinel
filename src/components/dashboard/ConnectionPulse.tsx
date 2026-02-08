import { motion } from "framer-motion";
import { memo, useEffect, useRef, useState } from "react";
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

export const ConnectionPulse = memo(function ConnectionPulse({ 
  status, 
  className 
}: ConnectionPulseProps) {
  const color = statusColors[status];
  const isAlive = status === "connected";
  const isConnecting = status === "connecting" || status === "reconnecting";
  const containerRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(true);
  const [isTabActive, setIsTabActive] = useState(true);

  // Intersection Observer to pause animations when not visible
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry.isIntersecting);
      },
      { threshold: 0.1 }
    );

    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // Pause animations when tab is not active
  useEffect(() => {
    const handleVisibilityChange = () => {
      setIsTabActive(!document.hidden);
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  const shouldAnimate = isVisible && isTabActive;

  return (
    <div 
      ref={containerRef}
      className={cn("relative flex items-center justify-center", className)}
      role="status"
      aria-label={`Connection status: ${status}`}
    >
      {/* Outer breathing ring */}
      {isAlive && shouldAnimate && (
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
          aria-hidden="true"
        />
      )}

      {/* Middle ring */}
      {isAlive && shouldAnimate && (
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
          aria-hidden="true"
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
          aria-hidden="true"
        />
      )}

      {/* Core dot */}
      <motion.div
        className={cn("rounded-full", color)}
        style={{ width: 10, height: 10 }}
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 400, damping: 20 }}
        aria-hidden="true"
      />
    </div>
  );
});
