import { useCallback, useEffect, useReducer } from 'react';
import { STORAGE_KEYS } from '../constants';
import type { ApiExtractedTask, MeetingSummaryData, Subtask, Task, TaskStatus } from '../types';
import { createId } from '../utils/dates';

interface State {
  tasks: Task[];
  summary: MeetingSummaryData | null;
  lastDeleted: { task: Task; index: number } | null;
}

type Action =
  | { type: 'ADD_EXTRACTED'; items: ApiExtractedTask[]; summary?: MeetingSummaryData | null }
  | { type: 'ADD_MANUAL'; title: string; owner: string | null; deadline: string | null }
  | { type: 'UPDATE_TASK'; id: string; patch: Partial<Pick<Task, 'title' | 'owner' | 'deadline' | 'status' | 'subtasks'>> }
  | { type: 'ADD_SUBTASK'; taskId: string; text: string }
  | { type: 'TOGGLE_SUBTASK'; taskId: string; subtaskId: string }
  | { type: 'DELETE_SUBTASK'; taskId: string; subtaskId: string }
  | { type: 'DELETE_TASK'; id: string }
  | { type: 'UNDO_DELETE' }
  | { type: 'CLEAR_LAST_DELETED' }
  | { type: 'CLEAR_SUMMARY' }
  | { type: 'RESTORE_BACKUP'; tasks: Task[]; summary: MeetingSummaryData | null }
  | { type: 'CLEAR_ALL' };

function isValidStatus(value: unknown): value is TaskStatus {
  return value === 'todo' || value === 'in_progress' || value === 'completed';
}

function loadSubtasks(raw: unknown): Subtask[] {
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

function loadInitialTasks(): Task[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.tasks);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => ({
        id: typeof item.id === 'string' && item.id ? item.id : createId(),
        title: typeof item.title === 'string' ? item.title : 'Untitled task',
        owner: typeof item.owner === 'string' && item.owner.trim() ? item.owner.trim() : null,
        deadline: typeof item.deadline === 'string' && item.deadline.trim() ? item.deadline.trim() : null,
        status: isValidStatus(item.status) ? item.status : 'todo',
        sourceSnippet: typeof item.sourceSnippet === 'string' ? item.sourceSnippet : '',
        subtasks: loadSubtasks(item.subtasks),
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
      }));
  } catch {
    return [];
  }
}

function loadInitialSummary(): MeetingSummaryData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.summary);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const s = parsed as Record<string, unknown>;
    return {
      meetingDate: typeof s.meetingDate === 'string' ? s.meetingDate : '',
      actionCount: typeof s.actionCount === 'number' ? s.actionCount : 0,
      decisions: Array.isArray(s.decisions) ? s.decisions.filter((d): d is string => typeof d === 'string') : [],
      openQuestions: Array.isArray(s.openQuestions)
        ? s.openQuestions.filter((q): q is string => typeof q === 'string')
        : [],
      method: s.method === 'llm' || s.method === 'rules' ? s.method : undefined,
      fallbackReason: typeof s.fallbackReason === 'string' ? s.fallbackReason : null,
      updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : '',
    };
  } catch {
    return null;
  }
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'ADD_EXTRACTED': {
      const now = new Date().toISOString();
      const newTasks: Task[] = action.items.map((item) => ({
        id: createId(),
        title: item.title.trim() || 'Untitled action item',
        owner: item.owner?.trim() || null,
        deadline: item.deadline?.trim() || null,
        status: 'todo',
        sourceSnippet: item.source_snippet?.trim() || item.title.trim(),
        subtasks: [],
        createdAt: now,
      }));
      return {
        ...state,
        tasks: [...newTasks, ...state.tasks],
        summary: action.summary !== undefined ? action.summary : state.summary,
      };
    }

    case 'ADD_MANUAL': {
      const task: Task = {
        id: createId(),
        title: action.title.trim(),
        owner: action.owner?.trim() || null,
        deadline: action.deadline?.trim() || null,
        status: 'todo',
        sourceSnippet: 'Added manually',
        subtasks: [],
        createdAt: new Date().toISOString(),
      };
      return {
        ...state,
        tasks: [task, ...state.tasks],
      };
    }

    case 'UPDATE_TASK': {
      return {
        ...state,
        tasks: state.tasks.map((task) => {
          if (task.id !== action.id) return task;
          const nextTitle = action.patch.title !== undefined ? action.patch.title : task.title;
          const nextOwner =
            action.patch.owner !== undefined
              ? action.patch.owner && action.patch.owner.trim()
                ? action.patch.owner.trim()
                : null
              : task.owner;
          const nextDeadline =
            action.patch.deadline !== undefined
              ? action.patch.deadline && action.patch.deadline.trim()
                ? action.patch.deadline.trim()
                : null
              : task.deadline;
          return {
            ...task,
            title: nextTitle,
            owner: nextOwner,
            deadline: nextDeadline,
            status: action.patch.status ?? task.status,
            subtasks: action.patch.subtasks ?? task.subtasks,
          };
        }),
      };
    }

    case 'ADD_SUBTASK': {
      const text = action.text.trim();
      if (!text) return state;
      return {
        ...state,
        tasks: state.tasks.map((task) =>
          task.id === action.taskId
            ? { ...task, subtasks: [...task.subtasks, { id: createId(), text, done: false }] }
            : task,
        ),
      };
    }

    case 'TOGGLE_SUBTASK': {
      return {
        ...state,
        tasks: state.tasks.map((task) =>
          task.id === action.taskId
            ? {
                ...task,
                subtasks: task.subtasks.map((st) =>
                  st.id === action.subtaskId ? { ...st, done: !st.done } : st,
                ),
              }
            : task,
        ),
      };
    }

    case 'DELETE_SUBTASK': {
      return {
        ...state,
        tasks: state.tasks.map((task) =>
          task.id === action.taskId
            ? { ...task, subtasks: task.subtasks.filter((st) => st.id !== action.subtaskId) }
            : task,
        ),
      };
    }

    case 'DELETE_TASK': {
      const index = state.tasks.findIndex((t) => t.id === action.id);
      if (index === -1) return state;
      const task = state.tasks[index];
      return {
        ...state,
        tasks: state.tasks.filter((t) => t.id !== action.id),
        lastDeleted: { task, index },
      };
    }

    case 'UNDO_DELETE': {
      if (!state.lastDeleted) return state;
      const { task, index } = state.lastDeleted;
      const next = [...state.tasks];
      next.splice(Math.min(index, next.length), 0, task);
      return {
        ...state,
        tasks: next,
        lastDeleted: null,
      };
    }

    case 'CLEAR_LAST_DELETED':
      return { ...state, lastDeleted: null };

    case 'CLEAR_SUMMARY':
      return { ...state, summary: null };

    case 'RESTORE_BACKUP':
      return {
        tasks: action.tasks,
        summary: action.summary,
        lastDeleted: null,
      };

    case 'CLEAR_ALL':
      return { tasks: [], summary: null, lastDeleted: null };

    default:
      return state;
  }
}

export function useTasksStore() {
  const [state, dispatch] = useReducer(reducer, undefined, () => ({
    tasks: loadInitialTasks(),
    summary: loadInitialSummary(),
    lastDeleted: null,
  }));

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(state.tasks));
    } catch {
      // Storage quota exceeded or unavailable; fail gracefully without crashing UI.
    }
  }, [state.tasks]);

  useEffect(() => {
    try {
      if (state.summary) {
        localStorage.setItem(STORAGE_KEYS.summary, JSON.stringify(state.summary));
      } else {
        localStorage.removeItem(STORAGE_KEYS.summary);
      }
    } catch {
      // ignore storage errors
    }
  }, [state.summary]);

  const addExtracted = useCallback(
    (items: ApiExtractedTask[], summary?: MeetingSummaryData | null) => {
      dispatch({ type: 'ADD_EXTRACTED', items, summary });
    },
    [],
  );

  const addManual = useCallback((title: string, owner: string | null, deadline: string | null) => {
    dispatch({ type: 'ADD_MANUAL', title, owner, deadline });
  }, []);

  const updateTask = useCallback(
    (id: string, patch: Partial<Pick<Task, 'title' | 'owner' | 'deadline' | 'status' | 'subtasks'>>) => {
      dispatch({ type: 'UPDATE_TASK', id, patch });
    },
    [],
  );

  const addSubtask = useCallback((taskId: string, text: string) => {
    dispatch({ type: 'ADD_SUBTASK', taskId, text });
  }, []);

  const toggleSubtask = useCallback((taskId: string, subtaskId: string) => {
    dispatch({ type: 'TOGGLE_SUBTASK', taskId, subtaskId });
  }, []);

  const deleteSubtask = useCallback((taskId: string, subtaskId: string) => {
    dispatch({ type: 'DELETE_SUBTASK', taskId, subtaskId });
  }, []);

  const deleteTask = useCallback((id: string) => {
    dispatch({ type: 'DELETE_TASK', id });
  }, []);

  const undoDelete = useCallback(() => {
    dispatch({ type: 'UNDO_DELETE' });
  }, []);

  const clearLastDeleted = useCallback(() => {
    dispatch({ type: 'CLEAR_LAST_DELETED' });
  }, []);

  const clearSummary = useCallback(() => {
    dispatch({ type: 'CLEAR_SUMMARY' });
  }, []);

  const restoreBackup = useCallback((tasks: Task[], summary: MeetingSummaryData | null) => {
    dispatch({ type: 'RESTORE_BACKUP', tasks, summary });
  }, []);

  const clearAll = useCallback(() => {
    dispatch({ type: 'CLEAR_ALL' });
  }, []);

  return {
    tasks: state.tasks,
    summary: state.summary,
    lastDeleted: state.lastDeleted,
    addExtracted,
    addManual,
    updateTask,
    addSubtask,
    toggleSubtask,
    deleteSubtask,
    deleteTask,
    undoDelete,
    clearLastDeleted,
    clearSummary,
    restoreBackup,
    clearAll,
  };
}
