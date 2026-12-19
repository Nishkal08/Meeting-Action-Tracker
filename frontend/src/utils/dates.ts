import type { DeadlineFilter, Task } from '../types';

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(baseIso: string, days: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

export function isOverdue(task: Pick<Task, 'deadline' | 'status'>): boolean {
  if (!task.deadline || task.status === 'completed') return false;
  return task.deadline < getTodayIso();
}

export function isDueToday(task: Pick<Task, 'deadline' | 'status'>): boolean {
  if (!task.deadline || task.status === 'completed') return false;
  return task.deadline === getTodayIso();
}

export function isDueThisWeek(task: Pick<Task, 'deadline' | 'status'>): boolean {
  if (!task.deadline || task.status === 'completed') return false;
  const today = getTodayIso();
  const weekEnd = addDaysIso(today, 6);
  return task.deadline >= today && task.deadline <= weekEnd;
}

export function matchesDeadlineFilter(
  task: Pick<Task, 'deadline' | 'status'>,
  filter: DeadlineFilter,
): boolean {
  if (filter === 'all') return true;
  if (filter === 'overdue') return isOverdue(task);
  if (filter === 'today') return isDueToday(task);
  if (filter === 'this_week') return isDueThisWeek(task);
  return true;
}

export function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const [year, month, day] = parts;
  const dateObj = new Date(year, month - 1, day);
  return dateObj.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: dateObj.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
  });
}

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `task_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}
