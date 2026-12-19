import { useMemo, useState } from 'react';
import { ArrowUpDown, Search, X } from 'lucide-react';
import { STATUS_OPTIONS } from '../constants';
import type { FilterStatus, Task } from '../types';
import { TaskCard } from './TaskCard';

interface ListViewProps {
  tasks: Task[];
  onUpdate: (id: string, patch: Partial<Pick<Task, 'title' | 'owner' | 'deadline' | 'status'>>) => void;
  onDelete: (id: string) => void;
}

type SortMode = 'deadline_asc' | 'deadline_desc' | 'created_desc';

export function ListView({ tasks, onUpdate, onDelete }: ListViewProps) {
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

  const visibleTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = tasks.filter((task) => {
      if (filter !== 'all' && task.status !== filter) return false;
      if (!q) return true;
      return (
        task.title.toLowerCase().includes(q) ||
        (task.owner?.toLowerCase().includes(q) ?? false) ||
        (task.sourceSnippet?.toLowerCase().includes(q) ?? false)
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
  }, [tasks, filter, query, sortMode]);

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
              placeholder="Search title or owner…"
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

      {visibleTasks.length === 0 ? (
        <div className="empty-inline">
          <p>No tasks match the current filter.</p>
          {(filter !== 'all' || query) && (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => {
                setFilter('all');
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
            />
          ))}
        </div>
      )}
    </div>
  );
}
