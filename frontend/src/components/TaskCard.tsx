import { useEffect, useRef, useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import {
  GripVertical,
  Trash2,
  AlertTriangle,
  Calendar,
  User,
  ListChecks,
  Plus,
  X,
} from 'lucide-react';
import { STATUS_OPTIONS } from '../constants';
import type { Task, TaskStatus } from '../types';
import { formatShortDate, isOverdue } from '../utils/dates';

gsap.registerPlugin(useGSAP);

interface TaskCardProps {
  task: Task;
  index: number;
  draggable?: boolean;
  isOverlay?: boolean;
  variant?: 'board' | 'list';
  onUpdate: (id: string, patch: Partial<Pick<Task, 'title' | 'owner' | 'deadline' | 'status'>>) => void;
  onDelete: (id: string) => void;
  onAddSubtask?: (taskId: string, text: string) => void;
  onToggleSubtask?: (taskId: string, subtaskId: string) => void;
  onDeleteSubtask?: (taskId: string, subtaskId: string) => void;
}

const ROTATION_PATTERN = [-0.65, 0.45, -0.35, 0.7, -0.5, 0.4];

export function TaskCard({
  task,
  index,
  draggable = false,
  isOverlay = false,
  variant = 'board',
  onUpdate,
  onDelete,
  onAddSubtask,
  onToggleSubtask,
  onDeleteSubtask,
}: TaskCardProps) {
  const [titleDraft, setTitleDraft] = useState(task.title);
  const [ownerDraft, setOwnerDraft] = useState(task.owner ?? '');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [showChecklist, setShowChecklist] = useState(task.subtasks.length > 0);
  const [subtaskDraft, setSubtaskDraft] = useState('');
  const titleInputRef = useRef<HTMLTextAreaElement | null>(null);
  const strikePathRef = useRef<SVGPathElement | null>(null);
  const cardInnerRef = useRef<HTMLElement | null>(null);
  const prevStatusRef = useRef<TaskStatus>(task.status);

  useEffect(() => {
    if (!isEditingTitle) setTitleDraft(task.title);
  }, [task.title, isEditingTitle]);

  useEffect(() => {
    setOwnerDraft(task.owner ?? '');
  }, [task.owner]);

  useEffect(() => {
    if (isEditingTitle && titleInputRef.current) {
      titleInputRef.current.focus();
      titleInputRef.current.select();
    }
  }, [isEditingTitle]);

  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
    disabled: !draggable || isOverlay,
  });

  const restRotation = variant === 'board' && !isOverlay ? ROTATION_PATTERN[index % ROTATION_PATTERN.length] : 0;
  const overdue = isOverdue(task);
  const missingOwner = !task.owner;
  const missingDeadline = !task.deadline;
  const isCompleted = task.status === 'completed';
  const doneSubtasks = task.subtasks.filter((s) => s.done).length;
  const totalSubtasks = task.subtasks.length;

  // Animate hand-drawn SVG strikethrough on completion toggle.
  useGSAP(
    () => {
      const path = strikePathRef.current;
      if (!path) return;
      const length = path.getTotalLength();
      const wasCompleted = prevStatusRef.current === 'completed';
      prevStatusRef.current = task.status;

      const mm = gsap.matchMedia();
      mm.add(
        {
          reduce: '(prefers-reduced-motion: reduce)',
          motion: '(prefers-reduced-motion: no-preference)',
        },
        (ctx) => {
          const reduce = ctx.conditions?.reduce ?? false;
          gsap.set(path, { strokeDasharray: length });
          if (isCompleted) {
            gsap.fromTo(
              path,
              { strokeDashoffset: wasCompleted || reduce ? 0 : length },
              { strokeDashoffset: 0, duration: reduce ? 0 : 0.42, ease: 'power2.out' },
            );
          } else {
            gsap.to(path, { strokeDashoffset: length, duration: reduce ? 0 : 0.25, ease: 'power2.in' });
          }
        },
      );
    },
    { scope: cardInnerRef, dependencies: [isCompleted] },
  );

  const dragStyle = transform
    ? {
        transform: CSS.Translate.toString(transform),
        zIndex: isDragging ? 40 : undefined,
      }
    : undefined;

  const isNonDragControl = (target: EventTarget | null) => {
    if (!(target instanceof Element)) return false;
    return Boolean(
      target.closest('input, select, textarea, a, label, .task-card__delete, .status-stamp, .checklist-box'),
    );
  };

  // Allow pointer dragging from anywhere on the card surface (including title text),
  // while single-clicks (<5px) still open inline title editing and form controls stay interactive.
  const cardPointerDragProps =
    draggable && !isOverlay && !isEditingTitle
      ? {
          onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
            if (isNonDragControl(e.target)) return;
            listeners?.onPointerDown?.(e);
          },
        }
      : {};

  const commitTitle = () => {
    setIsEditingTitle(false);
    const trimmed = titleDraft.trim();
    if (!trimmed) {
      setTitleDraft(task.title);
      return;
    }
    if (trimmed !== task.title) {
      onUpdate(task.id, { title: trimmed });
    }
  };

  const commitOwner = () => {
    const trimmed = ownerDraft.trim();
    const next = trimmed || null;
    if (next !== task.owner) {
      onUpdate(task.id, { owner: next });
    }
  };

  const handleAddSubtaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = subtaskDraft.trim();
    if (!text || !onAddSubtask) return;
    onAddSubtask(task.id, text);
    setSubtaskDraft('');
  };

  const mergedCardClasses = [
    'task-card',
    `task-card--${variant}`,
    `task-card--status-${task.status}`,
    draggable && !isOverlay && !isEditingTitle ? 'task-card--draggable' : '',
    isDragging ? 'task-card--dragging' : '',
    isOverlay ? 'task-card--overlay' : '',
    overdue ? 'task-card--overdue' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      ref={setNodeRef}
      style={dragStyle}
      className="task-card-slot"
      data-flip-id={`task-${task.id}`}
    >
      <article
        ref={cardInnerRef}
        className={mergedCardClasses}
        style={{ ['--card-rot' as string]: `${restRotation}deg` }}
        {...cardPointerDragProps}
      >
        <div className="task-card__top">
          <div className="task-card__badges">
            {draggable && (
              <button
                type="button"
                className="task-card__drag"
                aria-label={`Drag task: ${task.title}`}
                title="Drag to move column"
                {...attributes}
                {...listeners}
              >
                <GripVertical size={15} strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
            <label className="sr-only" htmlFor={`status-${variant}-${task.id}`}>
              Status for {task.title}
            </label>
            <select
              id={`status-${variant}-${task.id}`}
              className={`status-stamp status-stamp--${task.status}`}
              value={task.status}
              onChange={(e) => onUpdate(task.id, { status: e.target.value as TaskStatus })}
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {overdue && (
              <span className="overdue-stamp" aria-label="Overdue task">
                Overdue
              </span>
            )}
          </div>
          <button
            type="button"
            className="task-card__delete"
            onClick={() => onDelete(task.id)}
            aria-label={`Delete task: ${task.title}`}
            title="Delete task"
          >
            <Trash2 size={14} strokeWidth={1.7} aria-hidden="true" />
          </button>
        </div>

        <div className="task-card__body">
          {isEditingTitle ? (
            <textarea
              ref={titleInputRef}
              className="task-card__title-input"
              value={titleDraft}
              rows={2}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  commitTitle();
                } else if (e.key === 'Escape') {
                  setTitleDraft(task.title);
                  setIsEditingTitle(false);
                }
              }}
              aria-label="Edit task title"
            />
          ) : (
            <button
              type="button"
              className={`task-card__title-btn ${isCompleted ? 'is-completed' : ''}`}
              onClick={() => setIsEditingTitle(true)}
              title="Click to edit title"
            >
              <span className="task-card__title-wrap">
                <span className="task-card__title-text">{task.title}</span>
                <svg
                  className="task-card__strike-svg"
                  viewBox="0 0 220 12"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    ref={strikePathRef}
                    d="M2 7.5 C 48 4.2, 112 8.8, 168 5.4 C 192 4.1, 208 6.8, 218 5.8"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </button>
          )}
        </div>

        <div className="task-card__meta">
          <label className="margin-field">
            <span className="margin-field__label">
              <User size={11} strokeWidth={1.8} aria-hidden="true" />
              Owner
            </span>
            <input
              type="text"
              className={`margin-field__input ${missingOwner ? 'is-missing' : ''}`}
              value={ownerDraft}
              placeholder="Unassigned"
              onChange={(e) => setOwnerDraft(e.target.value)}
              onBlur={commitOwner}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              }}
              aria-label={`Owner for ${task.title}`}
            />
          </label>

          <label className="margin-field">
            <span className="margin-field__label">
              <Calendar size={11} strokeWidth={1.8} aria-hidden="true" />
              Due
            </span>
            <input
              type="date"
              className={`margin-field__input margin-field__input--mono ${missingDeadline ? 'is-missing' : ''} ${overdue ? 'is-overdue' : ''}`}
              value={task.deadline ?? ''}
              onChange={(e) => onUpdate(task.id, { deadline: e.target.value || null })}
              aria-label={`Deadline for ${task.title}`}
            />
          </label>
        </div>

        {(missingOwner || missingDeadline || (task.deadline && variant === 'list')) && (
          <div className="task-card__flags">
            {missingOwner && (
              <span className="flag-chip">
                <AlertTriangle size={11} strokeWidth={1.9} aria-hidden="true" />
                No owner
              </span>
            )}
            {missingDeadline && (
              <span className="flag-chip">
                <AlertTriangle size={11} strokeWidth={1.9} aria-hidden="true" />
                No deadline
              </span>
            )}
            {task.deadline && variant === 'list' && !overdue && (
              <span className="date-note">{formatShortDate(task.deadline)}</span>
            )}
          </div>
        )}

        {!isOverlay && onAddSubtask && (
          <div className="checklist-box">
            <button
              type="button"
              className="checklist-toggle"
              onClick={() => setShowChecklist((prev) => !prev)}
              aria-expanded={showChecklist}
            >
              <ListChecks size={13} strokeWidth={1.75} aria-hidden="true" />
              <span>
                {totalSubtasks > 0
                  ? `Checklist ${doneSubtasks}/${totalSubtasks}`
                  : 'Add checklist'}
              </span>
            </button>

            {showChecklist && (
              <div className="checklist-panel">
                {totalSubtasks > 0 && (
                  <ul className="checklist-items">
                    {task.subtasks.map((st) => (
                      <li key={st.id} className="checklist-item">
                        <label className="checklist-item__label">
                          <input
                            type="checkbox"
                            className="checklist-item__check"
                            checked={st.done}
                            onChange={() => onToggleSubtask?.(task.id, st.id)}
                          />
                          <span className={st.done ? 'is-done' : ''}>{st.text}</span>
                        </label>
                        <button
                          type="button"
                          className="checklist-item__del"
                          onClick={() => onDeleteSubtask?.(task.id, st.id)}
                          aria-label={`Remove step: ${st.text}`}
                        >
                          <X size={12} strokeWidth={1.8} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <form className="checklist-add" onSubmit={handleAddSubtaskSubmit}>
                  <input
                    type="text"
                    className="checklist-add__input"
                    placeholder="Add step…"
                    value={subtaskDraft}
                    onChange={(e) => setSubtaskDraft(e.target.value)}
                    aria-label={`Add checklist step for ${task.title}`}
                  />
                  <button
                    type="submit"
                    className="checklist-add__btn"
                    disabled={!subtaskDraft.trim()}
                    aria-label="Add step"
                  >
                    <Plus size={13} strokeWidth={1.9} />
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {task.sourceSnippet && task.sourceSnippet !== 'Added manually' && (
          <p className="task-card__snippet" title={task.sourceSnippet}>
            “{task.sourceSnippet}”
          </p>
        )}
      </article>
    </div>
  );
}
