import { useMemo, useState } from 'react';
import { ArrowUpDown, CalendarClock, Search, X } from 'lucide-react';
import { STATUS_OPTIONS } from '../constants';
import type { DeadlineFilter, FilterStatus, Task } from '../types';
import { isDueThisWeek, isDueToday, isOverdue, matchesDeadlineFilter } from '../utils/dates';
import { TaskCard } from './TaskCard';

interface ListViewProps {
  tasks: Task[];
  deadlineFilter: DeadlineFilter;
  onDeadlineFilterChange: (next: DeadlineFilter) => void;
  onUpdate: (id: string, patch: Partial<Pick<Task, 'title' | 'owner' | 'deadline' | 'status'>>) => void;
  onDelete: (id: string) => void;
  onAddSubtask: (taskId: string, text: string) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onDeleteSubtask: (taskId: string, subtaskId: string) => void;
}

type SortMode = 'deadline_asc' | 'deadline_desc' | 'created_desc';

export function ListView({
  tasks,
  deadlineFilter,
  onDeadlineFilterChange,
  onUpdate,
  onDelete,
  onAddSubtask,
  onToggleSubtask,
  onDeleteSubtask,
}: ListViewProps) {
  const [filter, setFilter] = useState<FilterStatus>('all');
  const [query, setQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('deadline_asc');

  const counts = useMemo(
    () => ({
      all: tasks.length,
      todo: tasks.filter((t) => t.status === 'todo').length,
      in_progress: tasks.filter((t) => t.status === 'in_progress').length,
      completed: tasks.filter((t) => t.status === 'completed').length,
    }),
    [tasks],
  );

  const deadlineCounts = useMemo(
    () => ({
      overdue: tasks.filter((t) => isOverdue(t)).length,
      today: tasks.filter((t) => isDueToday(t)).length,
      this_week: tasks.filter((t) => isDueThisWeek(t)).length,
    }),
    [tasks],
  );

  const visibleTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = tasks.filter((task) => {
      if (filter !== 'all' && task.status !== filter) return false;
      if (!matchesDeadlineFilter(task, deadlineFilter)) return false;
      if (!q) return true;
      return (
        task.title.toLowerCase().includes(q) ||
        (task.owner?.toLowerCase().includes(q) ?? false) ||
        (task.sourceSnippet?.toLowerCase().includes(q) ?? false) ||
        task.subtasks.some((s) => s.text.toLowerCase().includes(q))
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortMode === 'created_desc') {
        return b.createdAt.localeCompare(a.createdAt);
      }
      if (!a.deadline && !b.deadline) return b.createdAt.localeCompare(a.createdAt);
      if (!a.deadline) return 1;
      if (!b.deadline) return -1;
      return sortMode === 'deadline_asc'
        ? a.deadline.localeCompare(b.deadline)
        : b.deadline.localeCompare(a.deadline);
    });
  }, [tasks, filter, deadlineFilter, query, sortMode]);

  const cycleSort = () => {
    setSortMode((prev) =>
      prev === 'deadline_asc'
        ? 'deadline_desc'
        : prev === 'deadline_desc'
          ? 'created_desc'
          : 'deadline_asc',
    );
  };

  const sortLabel =
    sortMode === 'deadline_asc'
      ? 'Due soonest'
      : sortMode === 'deadline_desc'
        ? 'Due latest'
        : 'Newest added';

  const urgencyOptions: { id: DeadlineFilter; label: string; count?: number }[] = [
    { id: 'all', label: 'Any date' },
    { id: 'overdue', label: 'Overdue', count: deadlineCounts.overdue },
    { id: 'today', label: 'Due today', count: deadlineCounts.today },
    { id: 'this_week', label: 'Due this week', count: deadlineCounts.this_week },
  ];

  return (
    <div className="list-view">
      <div className="list-toolbar">
        <div className="filter-pills" role="group" aria-label="Filter tasks by status">
          <button
            type="button"
            className={`filter-pill ${filter === 'all' ? 'is-active' : ''}`}
            onClick={() => setFilter('all')}
            aria-pressed={filter === 'all'}
          >
            All <span className="filter-pill__count">{counts.all}</span>
          </button>
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={`filter-pill ${filter === opt.value ? 'is-active' : ''}`}
              onClick={() => setFilter(opt.value)}
              aria-pressed={filter === opt.value}
            >
              {opt.label} <span className="filter-pill__count">{counts[opt.value]}</span>
            </button>
          ))}
        </div>

        <div className="list-controls">
          <div className="search-field">
            <Search size={14} strokeWidth={1.75} className="search-field__icon" aria-hidden="true" />
            <input
              type="search"
              className="search-field__input"
              placeholder="Search title, owner, step…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search tasks"
            />
            {query && (
              <button
                type="button"
                className="search-field__clear"
                onClick={() => setQuery('')}
                aria-label="Clear search"
              >
                <X size={13} strokeWidth={1.8} />
              </button>
            )}
          </div>

          <button type="button" className="btn btn--ghost btn--sm" onClick={cycleSort}>
            <ArrowUpDown size={13} strokeWidth={1.75} aria-hidden="true" />
            <span>{sortLabel}</span>
          </button>
        </div>
      </div>

      <div className="deadline-strip" role="group" aria-label="Quick deadline filters">
        <span className="deadline-strip__label">
          <CalendarClock size={13} strokeWidth={1.75} aria-hidden="true" />
          Deadline
        </span>
        <div className="filter-pills">
          {urgencyOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`urgency-pill urgency-pill--${opt.id} ${deadlineFilter === opt.id ? 'is-active' : ''}`}
              onClick={() => onDeadlineFilterChange(opt.id)}
              aria-pressed={deadlineFilter === opt.id}
            >
              <span>{opt.label}</span>
              {opt.count !== undefined && (
                <span className="filter-pill__count">{opt.count}</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {visibleTasks.length === 0 ? (
        <div className="empty-inline">
          <p>No tasks match the current filter.</p>
          {(filter !== 'all' || deadlineFilter !== 'all' || query) && (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => {
                setFilter('all');
                onDeadlineFilterChange('all');
                setQuery('');
              }}
            >
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <div className="list-stack">
          {visibleTasks.map((task, idx) => (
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
      )}
    </div>
  );
}
