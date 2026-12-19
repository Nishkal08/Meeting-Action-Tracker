import { useMemo } from 'react';
import { User, AlertTriangle } from 'lucide-react';
import type { Task } from '../types';
import { isOverdue } from '../utils/dates';
import { TaskCard } from './TaskCard';

interface OwnerViewProps {
  tasks: Task[];
  onUpdate: (id: string, patch: Partial<Pick<Task, 'title' | 'owner' | 'deadline' | 'status'>>) => void;
  onDelete: (id: string) => void;
  onAddSubtask: (taskId: string, text: string) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onDeleteSubtask: (taskId: string, subtaskId: string) => void;
}

interface OwnerGroup {
  key: string;
  label: string;
  isUnassigned: boolean;
  tasks: Task[];
  openCount: number;
  doneCount: number;
  overdueCount: number;
}

export function OwnerView({
  tasks,
  onUpdate,
  onDelete,
  onAddSubtask,
  onToggleSubtask,
  onDeleteSubtask,
}: OwnerViewProps) {
  const groups = useMemo<OwnerGroup[]>(() => {
    const map = new Map<string, Task[]>();
    for (const task of tasks) {
      const ownerKey = task.owner?.trim() || '__unassigned__';
      const existing = map.get(ownerKey);
      if (existing) existing.push(task);
      else map.set(ownerKey, [task]);
    }

    const result: OwnerGroup[] = [];
    for (const [key, list] of map.entries()) {
      const isUnassigned = key === '__unassigned__';
      const sorted = [...list].sort((a, b) => {
        if (!a.deadline && !b.deadline) return 0;
        if (!a.deadline) return 1;
        if (!b.deadline) return -1;
        return a.deadline.localeCompare(b.deadline);
      });
      const doneCount = sorted.filter((t) => t.status === 'completed').length;
      const openCount = sorted.length - doneCount;
      const overdueCount = sorted.filter((t) => isOverdue(t)).length;
      result.push({
        key,
        label: isUnassigned ? 'Unassigned' : key,
        isUnassigned,
        tasks: sorted,
        openCount,
        doneCount,
        overdueCount,
      });
    }

    // Named owners alphabetically first, Unassigned at the end so gaps stand out cleanly.
    return result.sort((a, b) => {
      if (a.isUnassigned && !b.isUnassigned) return 1;
      if (!a.isUnassigned && b.isUnassigned) return -1;
      return a.label.localeCompare(b.label);
    });
  }, [tasks]);

  return (
    <div className="owner-grid">
      {groups.map((group) => {
        const pct = group.tasks.length > 0 ? Math.round((group.doneCount / group.tasks.length) * 100) : 0;
        return (
          <section
            key={group.key}
            className={`owner-group ${group.isUnassigned ? 'owner-group--unassigned' : ''}`}
            aria-label={`Tasks owned by ${group.label}`}
          >
            <header className="owner-group__head">
              <div className="owner-group__identity">
                <span className={`owner-avatar ${group.isUnassigned ? 'is-unassigned' : ''}`} aria-hidden="true">
                  {group.isUnassigned ? <AlertTriangle size={14} strokeWidth={1.8} /> : <User size={14} strokeWidth={1.8} />}
                </span>
                <div>
                  <h3 className="owner-group__name">{group.label}</h3>
                  <p className="owner-group__stats">
                    {group.openCount} open · {group.doneCount} done
                    {group.overdueCount > 0 ? ` · ${group.overdueCount} overdue` : ''}
                  </p>
                </div>
              </div>
              <span className="owner-group__pct">{pct}%</span>
            </header>

            <div className="owner-progress" aria-hidden="true">
              <div className="owner-progress__fill" style={{ width: `${pct}%` }} />
            </div>

            <div className="owner-group__list">
              {group.tasks.map((task, idx) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  index={idx}
                  variant="list"
                  onUpdate={onUpdate}
                  onDelete={onDelete}
                  onAddSubtask={onAddSubtask}
                  onToggleSubtask={onToggleSubtask}
                  onDeleteSubtask={onDeleteSubtask}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
