import { useEffect, useRef } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { TaskCard } from './TaskCard';
import type { Task, Agent } from '@/types/openclaw';

interface SortableTaskCardProps {
  task: Task;
  agent?: Agent;
  agents?: Agent[];
  onDelete?: (taskId: string) => void;
  isHighlighted?: boolean;
  onHighlightComplete?: () => void;
}

export function SortableTaskCard({
  task,
  agent,
  agents,
  onDelete,
  isHighlighted,
  onHighlightComplete,
}: SortableTaskCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  useEffect(() => {
    if (isHighlighted && cardRef.current) {
      cardRef.current.scrollIntoView({ 
        behavior: 'smooth', 
        block: 'center' 
      });
      const timer = setTimeout(() => {
        onHighlightComplete?.();
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [isHighlighted, onHighlightComplete]);

  // Combine refs
  const setRefs = (node: HTMLDivElement | null) => {
    setNodeRef(node);
    (cardRef as React.MutableRefObject<HTMLDivElement | null>).current = node;
  };

  return (
    <div
      ref={setRefs}
      style={style}
      {...attributes}
      {...listeners}
    >
      <TaskCard
        task={task}
        agent={agent}
        agents={agents}
        isDragging={isDragging}
        isHighlighted={isHighlighted}
        onDelete={onDelete}
      />
    </div>
  );
}
