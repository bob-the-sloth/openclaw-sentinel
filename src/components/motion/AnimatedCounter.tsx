import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { useEffect, useState, useRef, memo } from "react";

interface AnimatedCounterProps {
  value: number;
  duration?: number;
  className?: string;
  /** Minimum change threshold (0-1) to trigger animation. Default 0.05 (5%) */
  threshold?: number;
}

export const AnimatedCounter = memo(function AnimatedCounter({
  value,
  duration = 0.8,
  className,
  threshold = 0.05,
}: AnimatedCounterProps) {
  const motionValue = useMotionValue(0);
  const springValue = useSpring(motionValue, {
    stiffness: 100,
    damping: 30,
    duration: duration * 1000,
  });
  const displayValue = useTransform(springValue, (latest) =>
    Math.round(latest),
  );
  const [display, setDisplay] = useState(value);
  const prevValueRef = useRef(value);
  const isInitialMount = useRef(true);

  useEffect(() => {
    const prevValue = prevValueRef.current;
    const change = Math.abs(value - prevValue);
    const percentChange = prevValue > 0 ? change / prevValue : 1;
    
    // Only animate if change exceeds threshold or it's significant
    const shouldAnimate = !isInitialMount.current && 
      (percentChange >= threshold || change >= 1);
    
    if (shouldAnimate) {
      motionValue.set(value);
    } else {
      // Skip animation for minor changes, just set directly
      motionValue.jump(value);
      setDisplay(value);
    }
    
    prevValueRef.current = value;
    isInitialMount.current = false;
  }, [value, motionValue, threshold]);

  useEffect(() => {
    const unsubscribe = displayValue.on("change", (latest) => {
      setDisplay(latest);
    });
    return unsubscribe;
  }, [displayValue]);

  return (
    <motion.span
      className={`tabular-nums ${className ?? ""}`}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      {display.toLocaleString()}
    </motion.span>
  );
});
