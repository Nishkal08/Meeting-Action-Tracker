import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import {
  FileText,
  LayoutGrid,
  List as ListIcon,
  Users,
  Plus,
  Trash2,
  ArrowRight,
  CheckCircle2,
  Info,
  Clock,
} from 'lucide-react';
import { MAX_NOTES_LENGTH, SAMPLE_NOTES_LIST, STORAGE_KEYS, UNDO_DURATION_MS } from '../constants';
import { extractTasksFromNotes } from '../api/extract';
import type {
  ApiExtractedTask,
  DeadlineFilter,
  ExtractMethod,
  MeetingSummaryData,
  Task,
  ToastMessage,
  ViewMode,
} from '../types';
import { getTodayIso, isDueThisWeek, isDueToday, isOverdue } from '../utils/dates';
import {
  buildFollowUpSummary,
  exportBackupJson,
  exportTasksToCsv,
  parseBackupJson,
} from '../utils/export';
import { BoardView } from './BoardView';
import { ListView } from './ListView';
import { OwnerView } from './OwnerView';
import { MeetingSummary } from './MeetingSummary';
import { ExportMenu } from './ExportMenu';
import { ConfirmModal } from './ConfirmModal';
import { Toast } from './Toast';

gsap.registerPlugin(Flip, ScrollTrigger, useGSAP);

interface WorkspaceProps {
  tasks: Task[];
  summary: MeetingSummaryData | null;
  lastDeleted: { task: Task; index: number } | null;
  textareaRef: React.RefObject<HTMLTextAreaElement>;
  onAddExtracted: (items: ApiExtractedTask[], summary?: MeetingSummaryData | null) => void;
  onAddManual: (title: string, owner: string | null, deadline: string | null) => void;
  onUpdateTask: (id: string, patch: Partial<Pick<Task, 'title' | 'owner' | 'deadline' | 'status'>>) => void;
  onAddSubtask: (taskId: string, text: string) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onDeleteSubtask: (taskId: string, subtaskId: string) => void;
  onDeleteTask: (id: string) => void;
  onUndoDelete: () => void;
  onClearLastDeleted: () => void;
  onClearSummary: () => void;
  onRestoreBackup: (tasks: Task[], summary: MeetingSummaryData | null) => void;
  onClearAll: () => void;
}

function loadInitialViewMode(): ViewMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.viewMode);
    if (saved === 'list' || saved === 'owners') return saved;
    return 'board';
  } catch {
    return 'board';
  }
}

export function Workspace({
  tasks,
  summary,
  lastDeleted,
  textareaRef,
  onAddExtracted,
  onAddManual,
  onUpdateTask,
  onAddSubtask,
  onToggleSubtask,
  onDeleteSubtask,
  onDeleteTask,
  onUndoDelete,
  onClearLastDeleted,
  onClearSummary,
  onRestoreBackup,
  onClearAll,
}: WorkspaceProps) {
  const workspaceRef = useRef<HTMLElement | null>(null);
  const viewContainerRef = useRef<HTMLDivElement | null>(null);
  const flipStateRef = useRef<Flip.FlipState | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const countTodoRef = useRef<HTMLSpanElement | null>(null);
  const countProgressRef = useRef<HTMLSpanElement | null>(null);
  const countDoneRef = useRef<HTMLSpanElement | null>(null);
  const countValuesRef = useRef({ todo: 0, inProgress: 0, done: 0 });
  const undoTimerRef = useRef<number | null>(null);
  const sampleIndexRef = useRef<number>(-1);

  const [notes, setNotes] = useState('');
  const [meetingDate, setMeetingDate] = useState(getTodayIso());
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractMethod, setExtractMethod] = useState<ExtractMethod | null>(null);
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>(loadInitialViewMode);
  const [deadlineFilter, setDeadlineFilter] = useState<DeadlineFilter>('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newOwner, setNewOwner] = useState('');
  const [newDeadline, setNewDeadline] = useState('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [lastExtractBatchKey, setLastExtractBatchKey] = useState(0);

  const stats = useMemo(() => {
    const todo = tasks.filter((t) => t.status === 'todo').length;
    const inProgress = tasks.filter((t) => t.status === 'in_progress').length;
    const completed = tasks.filter((t) => t.status === 'completed').length;
    const overdue = tasks.filter((t) => isOverdue(t)).length;
    const dueToday = tasks.filter((t) => isDueToday(t)).length;
    const dueThisWeek = tasks.filter((t) => isDueThisWeek(t)).length;
    const pct = tasks.length > 0 ? Math.round((completed / tasks.length) * 100) : 0;
    return { total: tasks.length, todo, inProgress, completed, overdue, dueToday, dueThisWeek, pct };
  }, [tasks]);

  // Persist view mode choice
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.viewMode, viewMode);
    } catch {
      // ignore storage errors
    }
  }, [viewMode]);

  // Auto-dismiss info/error/undo toasts
  useEffect(() => {
    if (!toast) return;
    const duration = toast.kind === 'undo' ? UNDO_DURATION_MS : 4500;
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    undoTimerRef.current = window.setTimeout(() => {
      if (toast.kind === 'undo') onClearLastDeleted();
      setToast(null);
    }, duration);
    return () => {
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    };
  }, [toast, onClearLastDeleted]);

  // Show undo toast when a task is deleted
  useEffect(() => {
    if (!lastDeleted) return;
    setToast({
      id: `undo-${lastDeleted.task.id}-${Date.now()}`,
      kind: 'undo',
      text: `Removed “${lastDeleted.task.title.slice(0, 42)}${lastDeleted.task.title.length > 42 ? '…' : ''}”`,
      undoLabel: 'Undo',
    });
  }, [lastDeleted]);

  // Animate progress bar and serif counter tick-ups
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(
        {
          reduce: '(prefers-reduced-motion: reduce)',
          motion: '(prefers-reduced-motion: no-preference)',
        },
        (ctx) => {
          const reduce = ctx.conditions?.reduce ?? false;
          if (progressBarRef.current) {
            gsap.to(progressBarRef.current, {
              scaleX: stats.pct / 100,
              transformOrigin: 'left center',
              duration: reduce ? 0 : 0.45,
              ease: 'power3.out',
            });
          }

          const animateNum = (el: HTMLSpanElement | null, key: 'todo' | 'inProgress' | 'done', target: number) => {
            if (!el) return;
            if (reduce) {
              el.textContent = String(target);
              countValuesRef.current[key] = target;
              return;
            }
            const obj = { val: countValuesRef.current[key] };
            gsap.to(obj, {
              val: target,
              duration: 0.35,
              ease: 'power2.out',
              onUpdate: () => {
                el.textContent = String(Math.round(obj.val));
              },
              onComplete: () => {
                el.textContent = String(target);
                countValuesRef.current[key] = target;
              },
            });
          };

          animateNum(countTodoRef.current, 'todo', stats.todo);
          animateNum(countProgressRef.current, 'inProgress', stats.inProgress);
          animateNum(countDoneRef.current, 'done', stats.completed);
        },
      );
    },
    { scope: workspaceRef, dependencies: [stats.todo, stats.inProgress, stats.completed, stats.pct] },
  );

  // Stagger cards in after extraction
  useGSAP(
    () => {
      if (lastExtractBatchKey === 0) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          '.task-card-slot',
          { y: 18, opacity: 0, scale: 0.98 },
          { y: 0, opacity: 1, scale: 1, duration: 0.42, stagger: 0.055, ease: 'power3.out', clearProps: 'transform' },
        );
      });
    },
    { scope: workspaceRef, dependencies: [lastExtractBatchKey] },
  );

  // Apply GSAP Flip transitions on status change or view toggle
  useGSAP(
    () => {
      if (!flipStateRef.current) return;
      const state = flipStateRef.current;
      flipStateRef.current = null;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        Flip.from(state, {
          duration: 0.3,
          ease: 'power3.out',
          absolute: false,
          scale: false,
          clearProps: 'transform',
          onComplete: () => ScrollTrigger.refresh(),
        });
      });
    },
    { scope: viewContainerRef, dependencies: [tasks, viewMode] },
  );

  // Refresh ScrollTrigger whenever task count changes layout height
  useEffect(() => {
    const id = window.requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => window.cancelAnimationFrame(id);
  }, [tasks.length, viewMode, showAddForm, summary]);

  const captureFlipState = useCallback(() => {
    if (!viewContainerRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const targets = viewContainerRef.current.querySelectorAll('.task-card-slot');
    if (targets.length > 0) {
      flipStateRef.current = Flip.getState(targets);
    }
  }, []);

  const handleUpdateWithFlip = useCallback(
    (id: string, patch: Partial<Pick<Task, 'title' | 'owner' | 'deadline' | 'status'>>) => {
      if (patch.status !== undefined) {
        captureFlipState();
      }
      onUpdateTask(id, patch);
    },
    [captureFlipState, onUpdateTask],
  );

  const handleViewSwitch = (nextView: ViewMode) => {
    if (nextView === viewMode) return;
    captureFlipState();
    setViewMode(nextView);
  };

  const jumpToDeadlineView = (bucket: DeadlineFilter) => {
    setDeadlineFilter(bucket);
    handleViewSwitch('list');
  };

  const handleUseSample = () => {
    const nextIdx = (sampleIndexRef.current + 1) % SAMPLE_NOTES_LIST.length;
    sampleIndexRef.current = nextIdx;
    const sample = SAMPLE_NOTES_LIST[nextIdx];
    setNotes(sample.notes);
    setMeetingDate(sample.meetingDate);
    setExtractMethod(null);
    setFallbackReason(null);
    setAnnouncement(`Loaded sample notes: ${sample.label}`);
    textareaRef.current?.focus();
  };

  const handleExtract = async () => {
    const trimmed = notes.trim();
    if (!trimmed) {
      setToast({
        id: `err-empty-${Date.now()}`,
        kind: 'error',
        text: 'Paste some meeting notes before extracting.',
      });
      textareaRef.current?.focus();
      return;
    }
    if (trimmed.length > MAX_NOTES_LENGTH) {
      setToast({
        id: `err-len-${Date.now()}`,
        kind: 'error',
        text: `Notes exceed the ${MAX_NOTES_LENGTH.toLocaleString()} character limit.`,
      });
      return;
    }

    setIsExtracting(true);
    setAnnouncement('Extracting action items from meeting notes…');

    try {
      const effectiveDate = meetingDate || getTodayIso();
      const result = await extractTasksFromNotes(trimmed, effectiveDate);
      setExtractMethod(result.method);
      setFallbackReason(result.fallback_reason ?? null);

      const nextSummary: MeetingSummaryData = {
        meetingDate: effectiveDate,
        actionCount: result.tasks.length,
        decisions: result.decisions ?? [],
        openQuestions: result.open_questions ?? [],
        method: result.method,
        fallbackReason: result.fallback_reason ?? null,
        updatedAt: new Date().toISOString(),
      };

      if (result.tasks.length === 0 && nextSummary.decisions.length === 0 && nextSummary.openQuestions.length === 0) {
        setAnnouncement('No explicit action items were found in those notes.');
        setToast({
          id: `info-none-${Date.now()}`,
          kind: 'info',
          text: 'No explicit action items found. Try wording tasks with owners, “will”, “should”, or “Action:”.',
        });
      } else {
        onAddExtracted(result.tasks, nextSummary);
        if (result.tasks.length > 0) setLastExtractBatchKey((k) => k + 1);
        const msg =
          result.method === 'rules'
            ? `Added ${result.tasks.length} ${result.tasks.length === 1 ? 'task' : 'tasks'} using rule-based extraction.`
            : `Added ${result.tasks.length} ${result.tasks.length === 1 ? 'task' : 'tasks'} from your notes.`;
        setAnnouncement(msg);
        setToast({
          id: `ok-${Date.now()}`,
          kind: 'info',
          text: msg,
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to extract action items.';
      setAnnouncement(`Extraction failed: ${message}`);
      setToast({
        id: `err-${Date.now()}`,
        kind: 'error',
        text: message,
      });
    } finally {
      setIsExtracting(false);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    onAddManual(title, newOwner.trim() || null, newDeadline.trim() || null);
    setNewTitle('');
    setNewOwner('');
    setNewDeadline('');
    setShowAddForm(false);
    setAnnouncement(`Added task: ${title}`);
  };

  const handleCopySummary = async () => {
    const text = buildFollowUpSummary(tasks, summary);
    try {
      await navigator.clipboard.writeText(text);
      setToast({
        id: `copy-${Date.now()}`,
        kind: 'info',
        text: 'Follow-up summary copied to clipboard.',
      });
      setAnnouncement('Follow-up summary copied to clipboard.');
    } catch {
      setToast({
        id: `copy-err-${Date.now()}`,
        kind: 'error',
        text: 'Could not access clipboard. Check browser permissions.',
      });
    }
  };

  const handleExportCsv = () => {
    exportTasksToCsv(tasks);
    setToast({
      id: `csv-${Date.now()}`,
      kind: 'info',
      text: `Downloaded ${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'} as CSV.`,
    });
  };

  const handleExportBackup = () => {
    exportBackupJson(tasks, summary);
    setToast({
      id: `bak-${Date.now()}`,
      kind: 'info',
      text: 'Backup JSON saved.',
    });
  };

  const handleRestoreBackup = async (file: File) => {
    try {
      const raw = await file.text();
      const restored = parseBackupJson(raw);
      onRestoreBackup(restored.tasks, restored.summary);
      setDeadlineFilter('all');
      setToast({
        id: `res-${Date.now()}`,
        kind: 'info',
        text: `Restored ${restored.tasks.length} ${restored.tasks.length === 1 ? 'task' : 'tasks'} from backup.`,
      });
      setAnnouncement(`Restored ${restored.tasks.length} tasks from backup.`);
    } catch (err) {
      setToast({
        id: `res-err-${Date.now()}`,
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to restore backup file.',
      });
    }
  };

  const handleConfirmClearAll = () => {
    onClearAll();
    setConfirmClearOpen(false);
    setExtractMethod(null);
    setFallbackReason(null);
    setDeadlineFilter('all');
    setAnnouncement('All tasks cleared.');
  };

  const handleUndo = () => {
    onUndoDelete();
    setToast(null);
    setAnnouncement('Task restored.');
  };

  const charCount = notes.length;
  const overLimit = charCount > MAX_NOTES_LENGTH;

  return (
    <section
      id="workspace"
      ref={workspaceRef}
      className="workspace"
      aria-labelledby="workspace-heading"
    >
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <div className="workspace__inner">
        {/* Progress ledger strip */}
        <div className="ledger-head">
          <div className="ledger-head__title-group">
            <p className="section-kicker">Workspace</p>
            <h2 id="workspace-heading" className="section-title">
              Action ledger
            </h2>
          </div>

          <div className="ledger-stats" aria-label="Task progress summary">
            <div className="stat-item">
              <span ref={countTodoRef} className="stat-item__num">
                {stats.todo}
              </span>
              <span className="stat-item__label">To Do</span>
            </div>
            <div className="stat-item">
              <span ref={countProgressRef} className="stat-item__num">
                {stats.inProgress}
              </span>
              <span className="stat-item__label">In Progress</span>
            </div>
            <div className="stat-item">
              <span ref={countDoneRef} className="stat-item__num">
                {stats.completed}
              </span>
              <span className="stat-item__label">Completed</span>
            </div>
            <div className="stat-item stat-item--pct">
              <span className="stat-item__num">{stats.pct}%</span>
              <span className="stat-item__label">
                {stats.overdue > 0 ? `${stats.overdue} overdue` : 'Overall'}
              </span>
            </div>
          </div>
        </div>

        <div
          className="progress-track"
          role="progressbar"
          aria-valuenow={stats.pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Overall task completion"
        >
          <div
            ref={progressBarRef}
            className="progress-track__fill"
            style={{ transform: `scaleX(${stats.pct / 100})` }}
          />
        </div>

        {/* Input sheet */}
        <div className="notes-sheet">
          <div className="notes-sheet__top">
            <label htmlFor="meeting-notes-input" className="notes-sheet__label">
              <FileText size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Meeting notes</span>
            </label>
            <div className="notes-sheet__top-actions">
              <label className="date-inline">
                <span className="date-inline__label">Meeting date</span>
                <input
                  type="date"
                  className="date-inline__input"
                  value={meetingDate}
                  onChange={(e) => setMeetingDate(e.target.value)}
                />
              </label>
              <button type="button" className="btn btn--ghost btn--sm" onClick={handleUseSample}>
                Use sample notes
              </button>
            </div>
          </div>

          <textarea
            id="meeting-notes-input"
            ref={textareaRef}
            className="notes-textarea"
            rows={7}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Paste your meeting notes here…&#10;&#10;Example:&#10;- Aarav will finalize the pricing page copy by Friday.&#10;- Someone should look into landing page analytics.&#10;- We agreed to postpone the mobile release to January.&#10;- Question: Should we offer an annual discount?"
            aria-describedby="notes-helper-row"
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                void handleExtract();
              }
            }}
          />

          <div id="notes-helper-row" className="notes-sheet__footer">
            <div className="notes-sheet__meta">
              <span className={`char-count ${overLimit ? 'is-over' : ''}`}>
                {charCount.toLocaleString()} / {MAX_NOTES_LENGTH.toLocaleString()}
              </span>
              <span className="notes-hint">Ctrl/⌘ + Enter to extract</span>
            </div>

            <div className="notes-sheet__buttons">
              {notes && (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => setNotes('')}
                  disabled={isExtracting}
                >
                  Clear notes
                </button>
              )}
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => void handleExtract()}
                disabled={isExtracting || overLimit}
              >
                <span>{isExtracting ? 'Extracting…' : 'Extract action items'}</span>
                <ArrowRight size={15} strokeWidth={1.85} aria-hidden="true" />
              </button>
            </div>
          </div>

          {(extractMethod ?? summary?.method) && (() => {
            const activeMethod = extractMethod ?? summary?.method;
            const activeReason = fallbackReason ?? summary?.fallbackReason ?? null;
            const isAi = activeMethod === 'llm';
            return (
              <div
                className={`method-banner method-banner--${isAi ? 'llm' : 'rules'}`}
                role="status"
                aria-live="polite"
              >
                <span className="method-banner__icon" aria-hidden="true">
                  {isAi ? (
                    <CheckCircle2 size={16} strokeWidth={1.85} />
                  ) : (
                    <Info size={16} strokeWidth={1.85} />
                  )}
                </span>
                <div className="method-banner__copy">
                  <strong className="method-banner__title">
                    {isAi ? 'Extracted with Gemini AI' : 'Extracted with rules — AI unavailable'}
                  </strong>
                  <span className="method-banner__desc">
                    {isAi
                      ? 'Action items, decisions, and open questions were parsed by Gemini.'
                      : activeReason
                        ? `Used deterministic fallback (reason: ${activeReason}).`
                        : 'Used deterministic fallback patterns because AI extraction was unavailable or unconfigured.'}
                  </span>
                </div>
                <span className="method-banner__tag">
                  {isAi ? 'method: llm' : activeReason ? `rules · ${activeReason}` : 'method: rules'}
                </span>
              </div>
            );
          })()}
        </div>

        {/* Meeting summary band */}
        {summary && <MeetingSummary summary={summary} onDismiss={onClearSummary} />}

        {/* Quick deadline urgency bar */}
        {tasks.length > 0 && (
          <div className="urgency-bar" aria-label="Quick deadline overview">
            <span className="urgency-bar__label">
              <Clock size={13} strokeWidth={1.75} aria-hidden="true" />
              Quick views
            </span>
            <button
              type="button"
              className={`urgency-jump ${stats.overdue > 0 ? 'is-alert' : ''}`}
              onClick={() => jumpToDeadlineView('overdue')}
            >
              <strong>{stats.overdue}</strong> Overdue
            </button>
            <button
              type="button"
              className="urgency-jump"
              onClick={() => jumpToDeadlineView('today')}
            >
              <strong>{stats.dueToday}</strong> Due today
            </button>
            <button
              type="button"
              className="urgency-jump"
              onClick={() => jumpToDeadlineView('this_week')}
            >
              <strong>{stats.dueThisWeek}</strong> Due this week
            </button>
          </div>
        )}

        {/* View bar & actions */}
        <div className="workspace-bar">
          <div className="view-toggle" role="tablist" aria-label="Switch task view">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'board'}
              className={`view-toggle__btn ${viewMode === 'board' ? 'is-active' : ''}`}
              onClick={() => handleViewSwitch('board')}
            >
              <LayoutGrid size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Board</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'list'}
              className={`view-toggle__btn ${viewMode === 'list' ? 'is-active' : ''}`}
              onClick={() => handleViewSwitch('list')}
            >
              <ListIcon size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>List</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'owners'}
              className={`view-toggle__btn ${viewMode === 'owners' ? 'is-active' : ''}`}
              onClick={() => handleViewSwitch('owners')}
            >
              <Users size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Owners</span>
            </button>
          </div>

          <div className="workspace-bar__actions">
            <ExportMenu
              hasTasks={tasks.length > 0}
              onExportCsv={handleExportCsv}
              onCopySummary={() => void handleCopySummary()}
              onExportBackup={handleExportBackup}
              onRestoreBackup={(file) => void handleRestoreBackup(file)}
            />
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setShowAddForm((prev) => !prev)}
            >
              <Plus size={14} strokeWidth={1.85} aria-hidden="true" />
              <span>Add task</span>
            </button>
            {tasks.length > 0 && (
              <button
                type="button"
                className="btn btn--ghost btn--sm btn--subtle-danger"
                onClick={() => setConfirmClearOpen(true)}
              >
                <Trash2 size={13} strokeWidth={1.75} aria-hidden="true" />
                <span>Clear all</span>
              </button>
            )}
          </div>
        </div>

        {/* Inline manual task form */}
        {showAddForm && (
          <form className="add-task-form" onSubmit={handleManualSubmit}>
            <input
              type="text"
              className="add-task-form__title"
              placeholder="Action item title (required)"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              required
              autoFocus
              aria-label="New task title"
            />
            <input
              type="text"
              className="add-task-form__input"
              placeholder="Owner (optional)"
              value={newOwner}
              onChange={(e) => setNewOwner(e.target.value)}
              aria-label="New task owner"
            />
            <input
              type="date"
              className="add-task-form__input add-task-form__input--mono"
              value={newDeadline}
              onChange={(e) => setNewDeadline(e.target.value)}
              aria-label="New task deadline"
            />
            <div className="add-task-form__actions">
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setShowAddForm(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn--primary btn--sm">
                Save task
              </button>
            </div>
          </form>
        )}

        {/* Loading skeletons or active view */}
        <div ref={viewContainerRef} className="workspace-content">
          {isExtracting && (
            <div className="skeleton-grid" aria-label="Extracting tasks" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="skeleton-card">
                  <div className="skeleton-line skeleton-line--short" />
                  <div className="skeleton-line skeleton-line--long" />
                  <div className="skeleton-line skeleton-line--mid" />
                </div>
              ))}
              <p className="skeleton-note">
                Reading your notes… (first request may take a moment if the free-tier API is waking up)
              </p>
            </div>
          )}

          {!isExtracting && tasks.length === 0 ? (
            <div className="empty-state">
              <p className="empty-state__title">No action items yet.</p>
              <p className="empty-state__body">
                Paste meeting notes above and extract, load the sample sync notes, add a task manually, or restore a saved backup from Export.
              </p>
              <div className="empty-state__actions">
                <button type="button" className="btn btn--primary btn--sm" onClick={handleUseSample}>
                  Load sample notes
                </button>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => setShowAddForm(true)}>
                  Add manually
                </button>
              </div>
            </div>
          ) : !isExtracting && viewMode === 'board' ? (
            <BoardView
              tasks={tasks}
              onUpdate={handleUpdateWithFlip}
              onDelete={onDeleteTask}
              onAddSubtask={onAddSubtask}
              onToggleSubtask={onToggleSubtask}
              onDeleteSubtask={onDeleteSubtask}
            />
          ) : !isExtracting && viewMode === 'owners' ? (
            <OwnerView
              tasks={tasks}
              onUpdate={handleUpdateWithFlip}
              onDelete={onDeleteTask}
              onAddSubtask={onAddSubtask}
              onToggleSubtask={onToggleSubtask}
              onDeleteSubtask={onDeleteSubtask}
            />
          ) : !isExtracting ? (
            <ListView
              tasks={tasks}
              deadlineFilter={deadlineFilter}
              onDeadlineFilterChange={setDeadlineFilter}
              onUpdate={handleUpdateWithFlip}
              onDelete={onDeleteTask}
              onAddSubtask={onAddSubtask}
              onToggleSubtask={onToggleSubtask}
              onDeleteSubtask={onDeleteSubtask}
            />
          ) : null}
        </div>
      </div>

      <ConfirmModal
        open={confirmClearOpen}
        title="Clear all action items?"
        description={`This will remove all ${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'} and the meeting summary from this browser. This cannot be undone.`}
        confirmLabel="Clear all"
        onConfirm={handleConfirmClearAll}
        onCancel={() => setConfirmClearOpen(false)}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} onUndo={handleUndo} />
    </section>
  );
}
