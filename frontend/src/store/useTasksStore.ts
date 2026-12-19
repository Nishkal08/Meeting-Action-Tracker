import { useCallback, useEffect, useReducer } from 'react';
import { STORAGE_KEYS } from '../constants';
import type { ApiExtractedTask, Task, TaskStatus } from '../types';
import { createId } from '../utils/dates';

interface State {
  tasks: Task[];
  lastDeleted: { task: Task; index: number } | null;
}

type Action =
  | { type: 'ADD_EXTRACTED'; items: ApiExtractedTask[] }
  | { type: 'ADD_MANUAL'; title: string; owner: string | null; deadline: string | null }
  | { type: 'UPDATE_TASK'; id: string; patch: Partial<Pick<Task, 'title' | 'owner' | 'deadline' | 'status'>> }
  | { type: 'DELETE_TASK'; id: string }
  | { type: 'UNDO_DELETE' }
  | { type: 'CLEAR_LAST_DELETED' }
  | { type: 'CLEAR_ALL' };

function isValidStatus(value: unknown): value is TaskStatus {
  return value === 'todo' || value === 'in_progress' || value === 'completed';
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
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
      }));
  } catch {
    return [];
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
        createdAt: now,
      }));
      return {
        ...state,
        tasks: [...newTasks, ...state.tasks],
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
          };
        }),
      };
    }

    case 'DELETE_TASK': {
      const index = state.tasks.findIndex((t) => t.id === action.id);
      if (index === -1) return state;
      const task = state.tasks[index];
      return {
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
        tasks: next,
        lastDeleted: null,
      };
    }

    case 'CLEAR_LAST_DELETED':
      return { ...state, lastDeleted: null };

    case 'CLEAR_ALL':
      return { tasks: [], lastDeleted: null };

    default:
      return state;
  }
}

export function useTasksStore() {
  const [state, dispatch] = useReducer(reducer, undefined, () => ({
    tasks: loadInitialTasks(),
    lastDeleted: null,
  }));

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(state.tasks));
    } catch {
      // Storage quota exceeded or unavailable; fail gracefully without crashing UI.
    }
  }, [state.tasks]);

  const addExtracted = useCallback((items: ApiExtractedTask[]) => {
    dispatch({ type: 'ADD_EXTRACTED', items });
  }, []);

  const addManual = useCallback((title: string, owner: string | null, deadline: string | null) => {
    dispatch({ type: 'ADD_MANUAL', title, owner, deadline });
  }, []);

  const updateTask = useCallback(
    (id: string, patch: Partial<Pick<Task, 'title' | 'owner' | 'deadline' | 'status'>>) => {
      dispatch({ type: 'UPDATE_TASK', id, patch });
    },
    [],
  );

  const deleteTask = useCallback((id: string) => {
    dispatch({ type: 'DELETE_TASK', id });
  }, []);

  const undoDelete = useCallback(() => {
    dispatch({ type: 'UNDO_DELETE' });
  }, []);

  const clearLastDeleted = useCallback(() => {
    dispatch({ type: 'CLEAR_LAST_DELETED' });
  }, []);

  const clearAll = useCallback(() => {
    dispatch({ type: 'CLEAR_ALL' });
  }, []);

  return {
    tasks: state.tasks,
    lastDeleted: state.lastDeleted,
    addExtracted,
    addManual,
    updateTask,
    deleteTask,
    undoDelete,
    clearLastDeleted,
    clearAll,
  };
}
