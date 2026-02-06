import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface PanelSkeletonProps {
  variant: "kanban" | "sidebar" | "skills";
  className?: string;
}

export function PanelSkeleton({ variant, className }: PanelSkeletonProps) {
  if (variant === "kanban") return <KanbanSkeleton className={className} />;
  if (variant === "sidebar") return <SidebarSkeleton className={className} />;
  return <SkillsSkeleton className={className} />;
}

function KanbanSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("flex gap-4 p-6 overflow-hidden", className)}>
      {Array.from({ length: 5 }).map((_, col) => (
        <div key={col} className="w-72 shrink-0 space-y-3">
          {/* Column header */}
          <div className="flex items-center justify-between px-1">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-5 w-8 rounded-full" />
          </div>
          {/* Task cards */}
          {Array.from({ length: 2 + (col % 2) }).map((_, i) => (
            <div
              key={i}
              className="rounded-lg border border-border/50 p-3 space-y-2"
            >
              <div className="flex items-center gap-2">
                <Skeleton className="h-4 w-4 rounded-full" />
                <Skeleton className="h-4 flex-1" />
              </div>
              <Skeleton className="h-3 w-3/4" />
              <div className="flex gap-1">
                <Skeleton className="h-5 w-14 rounded-full" />
                <Skeleton className="h-5 w-12 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function SidebarSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn("flex flex-col gap-3 p-4", className)}
      style={{ width: "var(--sidebar-width, 280px)" }}
    >
      {/* Search bar */}
      <Skeleton className="h-9 w-full rounded-md" />
      {/* Group header */}
      <Skeleton className="h-4 w-20 mt-2" />
      {/* Agent cards */}
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-3 rounded-lg border border-border/50 p-3"
        >
          <Skeleton className="h-9 w-9 rounded-full shrink-0" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-3 w-16" />
          </div>
          <Skeleton className="h-2 w-2 rounded-full" />
        </div>
      ))}
      {/* Second group */}
      <Skeleton className="h-4 w-16 mt-2" />
      {Array.from({ length: 2 }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-3 rounded-lg border border-border/50 p-3"
        >
          <Skeleton className="h-9 w-9 rounded-full shrink-0" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-3 w-12" />
          </div>
          <Skeleton className="h-2 w-2 rounded-full" />
        </div>
      ))}
    </div>
  );
}

function SkillsSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col h-full", className)}>
      {/* Header */}
      <div className="p-4 border-b border-border space-y-3">
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-16" />
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
        <Skeleton className="h-9 w-full rounded-md" />
      </div>
      {/* Category chips */}
      <div className="flex gap-1 p-3 border-b border-border">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton
            key={i}
            className="h-7 rounded-full shrink-0"
            style={{ width: `${50 + i * 12}px` }}
          />
        ))}
      </div>
      {/* Skill cards */}
      <div className="p-3 space-y-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center gap-3 rounded-lg border border-border/50 p-3"
          >
            <Skeleton className="h-8 w-8 rounded shrink-0" />
            <div className="flex-1 space-y-1.5">
              <div className="flex items-center gap-2">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-4 w-14 rounded-full" />
              </div>
              <Skeleton className="h-3 w-3/4" />
            </div>
            <Skeleton className="h-5 w-9 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
