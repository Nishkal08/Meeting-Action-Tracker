import { STATUS_LABEL_MAP } from '../constants';
import type { MeetingSummaryData, Subtask, Task, TaskStatus } from '../types';
import { createId, getTodayIso, isOverdue } from './dates';

function escapeCsvCell(value: string): string {
  // Prefix spreadsheet formula triggers to guard against CSV formula injection.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportTasksToCsv(tasks: Task[]): void {
  const headers = [
    'Title',
    'Owner',
    'Deadline',
    'Status',
    'Overdue',
    'Checklist',
    'Source Snippet',
    'Created At',
  ];

  const rows = tasks.map((task) => {
    const checklist =
      task.subtasks.length > 0
        ? `${task.subtasks.filter((s) => s.done).length}/${task.subtasks.length} — ${task.subtasks
            .map((s) => `${s.done ? '[x]' : '[ ]'} ${s.text}`)
            .join('; ')}`
        : '';

    return [
      task.title,
      task.owner ?? '',
      task.deadline ?? '',
      STATUS_LABEL_MAP[task.status],
      isOverdue(task) ? 'Yes' : 'No',
      checklist,
      task.sourceSnippet,
      task.createdAt,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  const csv = [headers.join(','), ...rows].join('\r\n');
  triggerDownload(`ledger-tasks-${getTodayIso()}.csv`, csv, 'text/csv;charset=utf-8;');
}

export function buildFollowUpSummary(tasks: Task[], summary: MeetingSummaryData | null): string {
  const lines: string[] = [];
  const openTasks = tasks.filter((t) => t.status !== 'completed');
  const completedTasks = tasks.filter((t) => t.status === 'completed');
  const overdueTasks = tasks.filter((t) => isOverdue(t));

  lines.push(`Meeting Follow-Up — ${summary?.meetingDate ?? getTodayIso()}`);
  lines.push(
    `Open: ${openTasks.length} | Completed: ${completedTasks.length} | Overdue: ${overdueTasks.length}`,
  );
  lines.push('');

  if (summary && summary.decisions.length > 0) {
    lines.push('Key Decisions:');
    for (const d of summary.decisions) lines.push(`- ${d}`);
    lines.push('');
  }

  lines.push('Action Items:');
  if (tasks.length === 0) {
    lines.push('- No action items tracked.');
  } else {
    for (const t of tasks) {
      const box = t.status === 'completed' ? '[x]' : t.status === 'in_progress' ? '[~]' : '[ ]';
      const owner = t.owner ?? 'No owner';
      const due = t.deadline ? `due ${t.deadline}${isOverdue(t) ? ' (OVERDUE)' : ''}` : 'no deadline';
      lines.push(`- ${box} ${t.title} — ${owner}, ${due}`);
      for (const s of t.subtasks) {
        lines.push(`    - ${s.done ? '[x]' : '[ ]'} ${s.text}`);
      }
    }
  }

  if (summary && summary.openQuestions.length > 0) {
    lines.push('');
    lines.push('Unresolved Questions:');
    for (const q of summary.openQuestions) lines.push(`- ${q}`);
  }

  return lines.join('\n');
}

interface BackupPayload {
  version: number;
  exportedAt: string;
  tasks: Task[];
  summary: MeetingSummaryData | null;
}

export function exportBackupJson(tasks: Task[], summary: MeetingSummaryData | null): void {
  const payload: BackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    tasks,
    summary,
  };
  triggerDownload(
    `ledger-backup-${getTodayIso()}.json`,
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8;',
  );
}

function isValidStatus(value: unknown): value is TaskStatus {
  return value === 'todo' || value === 'in_progress' || value === 'completed';
}

function normalizeSubtasks(raw: unknown): Subtask[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object' && typeof s.text === 'string'))
    .map((s) => ({
      id: typeof s.id === 'string' && s.id ? s.id : createId(),
      text: String(s.text).trim(),
      done: Boolean(s.done),
    }))
    .filter((s) => s.text.length > 0);
}

export function parseBackupJson(rawText: string): {
  tasks: Task[];
  summary: MeetingSummaryData | null;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Selected file is not valid JSON.');
  }

  const record =
    parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;

  const rawTasks = Array.isArray(parsed) ? parsed : record?.tasks;
  if (!Array.isArray(rawTasks)) {
    throw new Error('Backup file does not contain a valid tasks list.');
  }

  const tasks: Task[] = rawTasks
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      id: typeof item.id === 'string' && item.id ? item.id : createId(),
      title: typeof item.title === 'string' && item.title.trim() ? item.title.trim() : 'Untitled task',
      owner: typeof item.owner === 'string' && item.owner.trim() ? item.owner.trim() : null,
      deadline: typeof item.deadline === 'string' && item.deadline.trim() ? item.deadline.trim() : null,
      status: isValidStatus(item.status) ? item.status : 'todo',
      sourceSnippet: typeof item.sourceSnippet === 'string' ? item.sourceSnippet : '',
      subtasks: normalizeSubtasks(item.subtasks),
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
    }));

  let summary: MeetingSummaryData | null = null;
  if (record?.summary && typeof record.summary === 'object') {
    const s = record.summary as Record<string, unknown>;
    summary = {
      meetingDate: typeof s.meetingDate === 'string' ? s.meetingDate : getTodayIso(),
      actionCount: typeof s.actionCount === 'number' ? s.actionCount : tasks.length,
      decisions: Array.isArray(s.decisions) ? s.decisions.filter((d): d is string => typeof d === 'string') : [],
      openQuestions: Array.isArray(s.openQuestions)
        ? s.openQuestions.filter((q): q is string => typeof q === 'string')
        : [],
      method: s.method === 'llm' || s.method === 'rules' ? s.method : undefined,
      updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : new Date().toISOString(),
    };
  }

  return { tasks, summary };
}
