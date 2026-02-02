import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { TaskCard } from './TaskCard';
import type { Task, Agent } from '@/types/openclaw';

interface SortableTaskCardProps {
  task: Task;
  agent?: Agent;
  onDelete?: (taskId: string) => void;
}

export function SortableTaskCard({ task, agent, onDelete }: SortableTaskCardProps) {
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

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
    >
      <TaskCard task={task} agent={agent} isDragging={isDragging} onDelete={onDelete} />
    </div>
  );
}
