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

export interface SampleNote {
  label: string;
  meetingDate: string;
  notes: string;
}

export const SAMPLE_NOTES_LIST: SampleNote[] = [
  {
    label: 'Product sync',
    meetingDate: '2026-12-19',
    notes: `Product sync, 19 Dec 2026
Attendees: Aarav, Meera, Rohan, Priya

- Aarav will finalize the pricing page copy by Friday.
- Meera to share the updated onboarding designs with engineering tomorrow.
- Rohan needs to fix the login timeout bug before 24 Dec.
- Someone should look into analytics for the new landing page.
- Action: Priya to schedule the customer interviews next week.
- We agreed to postpone the mobile release to January.
- Question: Should we offer an annual billing discount at launch?`,
  },
  {
    label: 'Engineering triage',
    meetingDate: '2026-12-19',
    notes: `Engineering triage, 19 Dec 2026
Attendees: Kabir, Dev, Ananya, Siddharth

- Kabir needs to optimize the dashboard SQL query before Monday.
- Dev will rotate the staging webhook secrets by 22 Dec.
- Action: Ananya to add retry backoff to the email worker tomorrow.
- Someone should document the local Docker setup for new interns.
- We decided to keep PostgreSQL on version 16 until Q2.
- Open question: Do we need read replicas before the January launch?`,
  },
  {
    label: 'Design critique',
    meetingDate: '2026-12-19',
    notes: `Design critique, 19 Dec 2026
Attendees: Nina, Tara, Vikram

- Nina to export updated icon set in SVG format by Wednesday.
- Vikram will test keyboard focus rings across the mobile drawer next week.
- Tara needs to rewrite the empty-state copy before 23 Dec.
- Team should check color contrast on the print invoice stylesheet.
- We agreed to use a single blue accent across web and docs.
- Question: Should completed tasks stay visible at the bottom of the board?`,
  },
  {
    label: 'Marketing launch prep',
    meetingDate: '2026-12-19',
    notes: `Marketing launch prep, 19 Dec 2026
Attendees: Riya, Arjun, Neha

- Riya will draft the launch announcement blog post by Tuesday.
- Action: Arjun to record the 90-second product walkthrough tomorrow.
- Neha needs to finalize the press kit screenshots before 25 Dec.
- Someone should update the social banner dimensions for LinkedIn.
- Decision: Launch will go live on Tuesday at 10 AM IST.
- Question: Are we running paid search ads during the first week?`,
  },
  {
    label: 'Customer success check-in',
    meetingDate: '2026-12-19',
    notes: `Customer success check-in, 19 Dec 2026
Attendees: Kavya, Harsh, Sana

- Kavya to send the renewal proposal to Northstar Labs by 21 Dec.
- Harsh will investigate the CSV import encoding ticket tomorrow.
- Action: Sana to schedule a QBR call with Orbit Health next week.
- Someone should prepare a short migration FAQ for enterprise teams.
- We agreed to extend beta access for pilot accounts by 14 days.
- Open question: Who will own weekend escalation during the holidays?`,
  },
  {
    label: 'Sprint retrospective',
    meetingDate: '2026-12-19',
    notes: `Sprint retrospective, 19 Dec 2026
Attendees: Ishaan, Pooja, Varun, Diya

- Ishaan will automate the weekly changelog draft by Thursday.
- Pooja needs to trim flaky integration tests before 26 Dec.
- Varun to add latency alerts on the billing webhook tomorrow.
- Action: Diya to review the onboarding checklist feedback next week.
- We decided to shorten sprint planning from 90 to 45 minutes.
- Question: Should design QA happen before or after code review?`,
  },
];

export const SAMPLE_NOTES = SAMPLE_NOTES_LIST[0].notes;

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
