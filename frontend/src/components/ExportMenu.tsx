import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Copy, Download, FileSpreadsheet, Upload } from 'lucide-react';

interface ExportMenuProps {
  hasTasks: boolean;
  onExportCsv: () => void;
  onCopySummary: () => void;
  onExportBackup: () => void;
  onRestoreBackup: (file: File) => void;
}

export function ExportMenu({
  hasTasks,
  onExportCsv,
  onCopySummary,
  onExportBackup,
  onRestoreBackup,
}: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onRestoreBackup(file);
    }
    e.target.value = '';
    setOpen(false);
  };

  return (
    <div ref={wrapRef} className="export-menu">
      <button
        type="button"
        className="btn btn--ghost btn--sm"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Download size={13} strokeWidth={1.8} aria-hidden="true" />
        <span>Export</span>
        <ChevronDown size={13} strokeWidth={1.8} aria-hidden="true" />
      </button>

      {open && (
        <div className="export-popover" role="menu">
          <button
            type="button"
            className="export-popover__item"
            role="menuitem"
            onClick={() => {
              onCopySummary();
              setOpen(false);
            }}
          >
            <Copy size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Copy follow-up summary</span>
          </button>

          <button
            type="button"
            className="export-popover__item"
            role="menuitem"
            disabled={!hasTasks}
            onClick={() => {
              onExportCsv();
              setOpen(false);
            }}
          >
            <FileSpreadsheet size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Download tasks as CSV</span>
          </button>

          <div className="export-popover__divider" role="separator" />

          <button
            type="button"
            className="export-popover__item"
            role="menuitem"
            onClick={() => {
              onExportBackup();
              setOpen(false);
            }}
          >
            <Download size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Save backup (.json)</span>
          </button>

          <button
            type="button"
            className="export-popover__item"
            role="menuitem"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Restore backup (.json)</span>
          </button>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="sr-only"
        onChange={handleFileChange}
        aria-label="Restore backup JSON file"
      />
    </div>
  );
}
