import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { pingHealth } from './api/extract';
import { STORAGE_KEYS } from './constants';
import { Footer } from './components/Footer';
import { Hero } from './components/Hero';
import { HowItWorks } from './components/HowItWorks';
import { Navbar } from './components/Navbar';
import { Workspace } from './components/Workspace';
import { useTasksStore } from './store/useTasksStore';
import type { Theme } from './types';
import { isOverdue } from './utils/dates';

function getInitialTheme(): Theme {
  const attr = document.documentElement.getAttribute('data-theme');
  if (attr === 'light' || attr === 'dark') return attr;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function App() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const {
    tasks,
    summary,
    lastDeleted,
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
  } = useTasksStore();

  // Wake Render free-tier backend quietly on page load.
  useEffect(() => {
    pingHealth();
  }, []);

  // Apply and persist theme choice.
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const scrollToSection = useCallback((sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const focusNotesInput = useCallback(() => {
    const el = textareaRef.current;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      window.setTimeout(() => el.focus({ preventScroll: true }), 420);
    } else {
      scrollToSection('workspace');
    }
  }, [scrollToSection]);

  const openCount = useMemo(
    () => tasks.filter((t) => t.status !== 'completed').length,
    [tasks],
  );
  const overdueCount = useMemo(
    () => tasks.filter((t) => isOverdue(t)).length,
    [tasks],
  );

  return (
    <div className="app-shell">
      <div className="paper-grain" aria-hidden="true" />
      <Navbar
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onNavigate={scrollToSection}
      />

      <main>
        <Hero onStart={() => scrollToSection('workspace')} />
        <HowItWorks />
        <Workspace
          tasks={tasks}
          summary={summary}
          lastDeleted={lastDeleted}
          textareaRef={textareaRef}
          onAddExtracted={addExtracted}
          onAddManual={addManual}
          onUpdateTask={updateTask}
          onAddSubtask={addSubtask}
          onToggleSubtask={toggleSubtask}
          onDeleteSubtask={deleteSubtask}
          onDeleteTask={deleteTask}
          onUndoDelete={undoDelete}
          onClearLastDeleted={clearLastDeleted}
          onClearSummary={clearSummary}
          onRestoreBackup={restoreBackup}
          onClearAll={clearAll}
        />
      </main>

      <Footer
        openCount={openCount}
        overdueCount={overdueCount}
        onFocusNotes={focusNotesInput}
      />
    </div>
  );
}

export default App;
