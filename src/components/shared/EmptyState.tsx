import type { LucideIcon } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type EmptyStateSize = "sm" | "md" | "lg";
type EmptyStateIllustration = "default" | "search" | "success" | "empty";

interface EmptyStateProps {
  icon: LucideIcon;
  heading: string;
  subtext: string;
  action?: { label: string; onClick: () => void };
  secondaryAction?: { label: string; onClick: () => void };
  illustration?: EmptyStateIllustration;
  size?: EmptyStateSize;
  className?: string;
}

const sizeStyles: Record<
  EmptyStateSize,
  {
    container: string;
    icon: string;
    heading: string;
    subtext: string;
    button: "sm" | "default";
  }
> = {
  sm: {
    container: "py-6 gap-2",
    icon: "h-6 w-6",
    heading: "text-xs",
    subtext: "text-[11px]",
    button: "sm",
  },
  md: {
    container: "py-12 gap-3",
    icon: "h-10 w-10",
    heading: "text-sm",
    subtext: "text-xs",
    button: "sm",
  },
  lg: {
    container: "py-16 gap-4",
    icon: "h-14 w-14",
    heading: "text-base",
    subtext: "text-sm",
    button: "default",
  },
};

const illustrationStyles: Record<EmptyStateIllustration, string> = {
  default: "opacity-40",
  search: "opacity-50 text-muted-foreground",
  success: "opacity-60 text-status-working",
  empty: "opacity-30",
};

export function EmptyState({
  icon: Icon,
  heading,
  subtext,
  action,
  secondaryAction,
  illustration = "default",
  size = "md",
  className,
}: EmptyStateProps) {
  const styles = sizeStyles[size];
  const iconStyle = illustrationStyles[illustration];

  return (
    <motion.div
      className={cn(
        "flex flex-col items-center justify-center text-muted-foreground",
        styles.container,
        className
      )}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      role="status"
      aria-live="polite"
    >
      <Icon className={cn(styles.icon, iconStyle)} />
      <div className="text-center">
        <p className={cn("font-medium", styles.heading)}>{heading}</p>
        <p className={cn("mt-1", styles.subtext)}>{subtext}</p>
      </div>
      {(action || secondaryAction) && (
        <div className="flex items-center gap-2 mt-2">
          {action && (
            <Button size={styles.button} variant="outline" onClick={action.onClick}>
              {action.label}
            </Button>
          )}
          {secondaryAction && (
            <Button
              size={styles.button}
              variant="ghost"
              onClick={secondaryAction.onClick}
            >
              {secondaryAction.label}
            </Button>
          )}
        </div>
      )}
    </motion.div>
  );
}
