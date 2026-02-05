import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { TaskStatus } from "@/types/openclaw";

interface QuickAddTaskProps {
  status: TaskStatus;
  onAddTask: (title: string, status?: TaskStatus) => void;
}

const MAX_TITLE_LENGTH = 200;

export function QuickAddTask({ status, onAddTask }: QuickAddTaskProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [title, setTitle] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-focus when expanded
  useEffect(() => {
    if (isExpanded && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isExpanded]);

  // Handle click outside to collapse
  useEffect(() => {
    if (!isExpanded) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        handleCancel();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isExpanded]);

  const handleSubmit = () => {
    const trimmedTitle = title.trim();
    if (trimmedTitle.length === 0 || trimmedTitle.length > MAX_TITLE_LENGTH) {
      return;
    }

    onAddTask(trimmedTitle, status);
    setTitle("");
    // Keep expanded for rapid multi-task entry
  };

  const handleCancel = () => {
    setIsExpanded(false);
    setTitle("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSubmit();
    } else if (e.key === "Escape") {
      e.preventDefault();
      handleCancel();
    }
  };

  return (
    <div ref={containerRef} className="mt-2">
      <AnimatePresence mode="wait">
        {!isExpanded ? (
          <motion.button
            key="button"
            onClick={() => setIsExpanded(true)}
            className={cn(
              "flex items-center gap-2 w-full px-3 py-2 rounded-lg",
              "border-2 border-dashed border-border/50",
              "text-muted-foreground text-sm",
              "hover:border-primary/50 hover:text-foreground hover:bg-primary/5",
              "transition-colors duration-200",
            )}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            data-testid={`quick-add-button-${status}`}
          >
            <Plus className="h-4 w-4" />
            Add task
          </motion.button>
        ) : (
          <motion.div
            key="input"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
          >
            <Input
              ref={inputRef}
              value={title}
              onChange={(e) =>
                setTitle(e.target.value.slice(0, MAX_TITLE_LENGTH))
              }
              onKeyDown={handleKeyDown}
              placeholder="Enter task title..."
              className="h-9 text-sm"
              data-testid={`quick-add-input-${status}`}
            />
            <p className="text-xs text-muted-foreground mt-1 px-1">
              Press Enter to add, Escape to cancel
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
