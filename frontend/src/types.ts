export type TaskStatus = 'todo' | 'in_progress' | 'completed';

export type ExtractMethod = 'llm' | 'rules';

export type ViewMode = 'board' | 'list' | 'owners';

export type FilterStatus = 'all' | TaskStatus;

export type DeadlineFilter = 'all' | 'overdue' | 'today' | 'this_week';

export type Theme = 'light' | 'dark';

export interface Subtask {
  id: string;
  text: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string;
  owner: string | null;
  deadline: string | null; // ISO YYYY-MM-DD or null
  status: TaskStatus;
  sourceSnippet: string;
  subtasks: Subtask[];
  createdAt: string; // ISO timestamp
}

export interface MeetingSummaryData {
  meetingDate: string;
  actionCount: number;
  decisions: string[];
  openQuestions: string[];
  method?: ExtractMethod;
  fallbackReason?: string | null;
  updatedAt: string;
}

export interface ApiExtractedTask {
  title: string;
  owner: string | null;
  deadline: string | null;
  source_snippet: string;
}

export interface ExtractResponse {
  method: ExtractMethod;
  tasks: ApiExtractedTask[];
  decisions?: string[];
  open_questions?: string[];
  fallback_reason?: string | null;
}

export interface ToastMessage {
  id: string;
  kind: 'info' | 'error' | 'undo';
  text: string;
  undoLabel?: string;
}
