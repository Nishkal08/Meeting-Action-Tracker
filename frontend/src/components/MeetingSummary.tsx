import { useState } from 'react';
import { CheckSquare, ChevronDown, ChevronUp, GitCommitHorizontal, HelpCircle, X } from 'lucide-react';
import type { MeetingSummaryData } from '../types';

interface MeetingSummaryProps {
  summary: MeetingSummaryData;
  onDismiss: () => void;
}

export function MeetingSummary({ summary, onDismiss }: MeetingSummaryProps) {
  const [expanded, setExpanded] = useState(true);

  const hasContent =
    summary.actionCount > 0 || summary.decisions.length > 0 || summary.openQuestions.length > 0;
  if (!hasContent) return null;

  return (
    <section className="summary-sheet" aria-label="Meeting summary">
      <div className="summary-sheet__head">
        <div className="summary-sheet__title-wrap">
          <h3 className="summary-sheet__title">Meeting summary</h3>
          {summary.meetingDate && <span className="mono-meta">{summary.meetingDate}</span>}
        </div>
        <div className="summary-sheet__controls">
          <button
            type="button"
            className="summary-sheet__icon-btn"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            aria-label={expanded ? 'Collapse meeting summary' : 'Expand meeting summary'}
          >
            {expanded ? <ChevronUp size={16} strokeWidth={1.75} /> : <ChevronDown size={16} strokeWidth={1.75} />}
          </button>
          <button
            type="button"
            className="summary-sheet__icon-btn"
            onClick={onDismiss}
            aria-label="Dismiss meeting summary"
            title="Dismiss summary"
          >
            <X size={15} strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {expanded && (
        <div className="summary-grid">
          <div className="summary-col">
            <h4 className="summary-col__label">
              <GitCommitHorizontal size={13} strokeWidth={1.8} aria-hidden="true" />
              <span>Key decisions</span>
              <span className="summary-col__count">{summary.decisions.length}</span>
            </h4>
            {summary.decisions.length === 0 ? (
              <p className="summary-col__empty">No explicit decisions noted.</p>
            ) : (
              <ul className="summary-list">
                {summary.decisions.map((item, idx) => (
                  <li key={`${idx}-${item.slice(0, 12)}`}>{item}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="summary-col">
            <h4 className="summary-col__label">
              <CheckSquare size={13} strokeWidth={1.8} aria-hidden="true" />
              <span>Action items</span>
              <span className="summary-col__count">{summary.actionCount}</span>
            </h4>
            <p className="summary-col__highlight">
              <span className="summary-big-num">{summary.actionCount}</span>{' '}
              {summary.actionCount === 1 ? 'task added' : 'tasks added'} to your ledger below.
            </p>
          </div>

          <div className="summary-col">
            <h4 className="summary-col__label">
              <HelpCircle size={13} strokeWidth={1.8} aria-hidden="true" />
              <span>Unresolved questions</span>
              <span className="summary-col__count">{summary.openQuestions.length}</span>
            </h4>
            {summary.openQuestions.length === 0 ? (
              <p className="summary-col__empty">No open questions detected.</p>
            ) : (
              <ul className="summary-list">
                {summary.openQuestions.map((item, idx) => (
                  <li key={`${idx}-${item.slice(0, 12)}`}>{item}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
