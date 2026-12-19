import { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { RotateCcw, X, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { ToastMessage } from '../types';

gsap.registerPlugin(useGSAP);

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
  onUndo: () => void;
}

export function Toast({ toast, onDismiss, onUndo }: ToastProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useGSAP(
    () => {
      if (!toast || !containerRef.current) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          containerRef.current,
          { y: 18, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.28, ease: 'power3.out' },
        );
      });
    },
    { dependencies: [toast?.id] },
  );

  if (!toast) return null;

  return (
    <div
      ref={containerRef}
      className={`toast toast--${toast.kind}`}
      role={toast.kind === 'error' ? 'alert' : 'status'}
      aria-live={toast.kind === 'error' ? 'assertive' : 'polite'}
    >
      <span className="toast__icon" aria-hidden="true">
        {toast.kind === 'error' ? (
          <AlertCircle size={16} strokeWidth={1.75} />
        ) : toast.kind === 'undo' ? (
          <RotateCcw size={15} strokeWidth={1.75} />
        ) : (
          <CheckCircle2 size={16} strokeWidth={1.75} />
        )}
      </span>
      <span className="toast__text">{toast.text}</span>
      {toast.kind === 'undo' && (
        <button type="button" className="toast__action" onClick={onUndo}>
          {toast.undoLabel ?? 'Undo'}
        </button>
      )}
      <button type="button" className="toast__close" onClick={onDismiss} aria-label="Dismiss notification">
        <X size={15} strokeWidth={1.75} />
      </button>
    </div>
  );
}
