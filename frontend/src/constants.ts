import type { TaskStatus } from './types';

export const MAX_NOTES_LENGTH = 20_000;
export const EXTRACT_TIMEOUT_MS = 60_000;
export const UNDO_DURATION_MS = 5_000;

export const STORAGE_KEYS = {
  tasks: 'ledger_tasks_v1',
  summary: 'ledger_summary_v1',
  theme: 'ledger_theme',
  viewMode: 'ledger_view_mode',
} as const;

export const SAMPLE_NOTES = `Product sync, 19 Dec 2026
Attendees: Aarav, Meera, Rohan, Priya

- Aarav will finalize the pricing page copy by Friday.
- Meera to share the updated onboarding designs with engineering tomorrow.
- Rohan needs to fix the login timeout bug before 24 Dec.
- Someone should look into analytics for the new landing page.
- Action: Priya to schedule the customer interviews next week.
- We agreed to postpone the mobile release to January.
- Question: Should we offer an annual billing discount at launch?`;

export const STATUS_OPTIONS: { value: TaskStatus; label: string; shortLabel: string }[] = [
  { value: 'todo', label: 'To Do', shortLabel: 'To Do' },
  { value: 'in_progress', label: 'In Progress', shortLabel: 'In Progress' },
  { value: 'completed', label: 'Completed', shortLabel: 'Done' },
];

export const STATUS_LABEL_MAP: Record<TaskStatus, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  completed: 'Completed',
};

// Repo URL (can be updated via VITE_REPO_URL at build time)
export const GITHUB_REPO_URL =
  import.meta.env.VITE_REPO_URL || 'https://github.com/Nishkal08/Meeting-Action-Tracker';
