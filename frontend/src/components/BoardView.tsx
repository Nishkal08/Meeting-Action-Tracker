import { useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  pointerWithin,
  rectIntersection,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { STATUS_OPTIONS } from '../constants';
import type { Task, TaskStatus } from '../types';
import { TaskCard } from './TaskCard';

interface BoardViewProps {
  tasks: Task[];
  onUpdate: (id: string, patch: Partial<Pick<Task, 'title' | 'owner' | 'deadline' | 'status'>>) => void;
  onDelete: (id: string) => void;
  onAddSubtask: (taskId: string, text: string) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onDeleteSubtask: (taskId: string, subtaskId: string) => void;
}

interface ColumnProps {
  status: TaskStatus;
  label: string;
  tasks: Task[];
  onUpdate: BoardViewProps['onUpdate'];
  onDelete: BoardViewProps['onDelete'];
  onAddSubtask: BoardViewProps['onAddSubtask'];
  onToggleSubtask: BoardViewProps['onToggleSubtask'];
  onDeleteSubtask: BoardViewProps['onDeleteSubtask'];
}

function BoardColumn({
  status,
  label,
  tasks,
  onUpdate,
  onDelete,
  onAddSubtask,
  onToggleSubtask,
  onDeleteSubtask,
}: ColumnProps) {
  const { isOver, setNodeRef } = useDroppable({ id: status });

  return (
    <section
      ref={setNodeRef}
      className={`board-col board-col--${status} ${isOver ? 'is-drop-target' : ''}`}
      aria-label={`${label} column, ${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}`}
    >
      <header className="board-col__header">
        <div className="board-col__title-row">
          <span className={`col-dot col-dot--${status}`} aria-hidden="true" />
          <h3 className="board-col__title">{label}</h3>
        </div>
        <span className="board-col__count">{tasks.length}</span>
      </header>

      <div className="board-col__list">
        {tasks.length === 0 ? (
          <div className="board-col__empty">
            {status === 'todo'
              ? 'No items waiting.'
              : status === 'in_progress'
                ? 'Drag a card here when work starts.'
                : 'Completed tasks appear here.'}
          </div>
        ) : (
          tasks.map((task, idx) => (
            <TaskCard
              key={task.id}
              task={task}
              index={idx}
              draggable
              variant="board"
              onUpdate={onUpdate}
              onDelete={onDelete}
              onAddSubtask={onAddSubtask}
              onToggleSubtask={onToggleSubtask}
              onDeleteSubtask={onDeleteSubtask}
            />
          ))
        )}
      </div>
    </section>
  );
}

const columnCollisionDetection: CollisionDetection = (args) => {
  const pointerCollisions = pointerWithin(args);
  if (pointerCollisions.length > 0) return pointerCollisions;
  return rectIntersection(args);
};

export function BoardView({
  tasks,
  onUpdate,
  onDelete,
  onAddSubtask,
  onToggleSubtask,
  onDeleteSubtask,
}: BoardViewProps) {
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 160, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );

  const activeTask = activeId ? tasks.find((t) => t.id === activeId) ?? null : null;

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = event;
    if (!over) return;
    const taskId = String(active.id);
    const nextStatus = String(over.id) as TaskStatus;
    if (nextStatus !== 'todo' && nextStatus !== 'in_progress' && nextStatus !== 'completed') return;
    const task = tasks.find((t) => t.id === taskId);
    if (task && task.status !== nextStatus) {
      onUpdate(taskId, { status: nextStatus });
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={columnCollisionDetection}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <div className="board-grid">
        {STATUS_OPTIONS.map((col) => (
          <BoardColumn
            key={col.value}
            status={col.value}
            label={col.label}
            tasks={tasks.filter((t) => t.status === col.value)}
            onUpdate={onUpdate}
            onDelete={onDelete}
            onAddSubtask={onAddSubtask}
            onToggleSubtask={onToggleSubtask}
            onDeleteSubtask={onDeleteSubtask}
          />
        ))}
      </div>

      <DragOverlay dropAnimation={null}>
        {activeTask ? (
          <TaskCard
            task={activeTask}
            index={0}
            isOverlay
            variant="board"
            onUpdate={onUpdate}
            onDelete={onDelete}
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
