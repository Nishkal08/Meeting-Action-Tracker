export type TaskStatus = 'todo' | 'in_progress' | 'completed';

export type ExtractMethod = 'llm' | 'rules';

export type ViewMode = 'board' | 'list';

export type FilterStatus = 'all' | TaskStatus;

export type Theme = 'light' | 'dark';

export interface Task {
  id: string;
  title: string;
  owner: string | null;
  deadline: string | null; // ISO YYYY-MM-DD or null
  status: TaskStatus;
  sourceSnippet: string;
  createdAt: string; // ISO timestamp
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
}

export interface ToastMessage {
  id: string;
  kind: 'info' | 'error' | 'undo';
  text: string;
  undoLabel?: string;
}
