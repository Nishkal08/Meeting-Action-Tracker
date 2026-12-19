import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { BookOpen, ClipboardList, Menu, ArrowRight, X } from 'lucide-react';
import type { Theme } from '../types';
import { ThemeToggle } from './ThemeToggle';

gsap.registerPlugin(ScrollTrigger, useGSAP);

interface NavbarProps {
  theme: Theme;
  onToggleTheme: () => void;
  onNavigate: (sectionId: string) => void;
}

type ActiveSection = 'how-it-works' | 'workspace';

export function Navbar({ theme, onToggleTheme, onNavigate }: NavbarProps) {
  const navWrapRef = useRef<HTMLDivElement | null>(null);
  const pillRef = useRef<HTMLElement | null>(null);
  const indicatorRef = useRef<HTMLSpanElement | null>(null);
  const linkRefs = useRef<Record<ActiveSection, HTMLButtonElement | null>>({
    'how-it-works': null,
    workspace: null,
  });
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const sheetTl = useRef<gsap.core.Timeline | null>(null);

  const [isCompact, setIsCompact] = useState(false);
  const [activeSection, setActiveSection] = useState<ActiveSection>('how-it-works');
  const [menuOpen, setMenuOpen] = useState(false);

  // Track scroll depth to shrink the floating pill and detect active section.
  useEffect(() => {
    const onScroll = () => {
      setIsCompact(window.scrollY > 120);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      const setTriggers = () => {
        const howEl = document.getElementById('how-it-works');
        const workEl = document.getElementById('workspace');
        if (howEl) {
          ScrollTrigger.create({
            trigger: howEl,
            start: 'top 55%',
            end: 'bottom 45%',
            onEnter: () => setActiveSection('how-it-works'),
            onEnterBack: () => setActiveSection('how-it-works'),
          });
        }
        if (workEl) {
          ScrollTrigger.create({
            trigger: workEl,
            start: 'top 55%',
            end: 'bottom 40%',
            onEnter: () => setActiveSection('workspace'),
            onEnterBack: () => setActiveSection('workspace'),
          });
        }
      };

      mm.add('(prefers-reduced-motion: no-preference)', setTriggers);
      mm.add('(prefers-reduced-motion: reduce)', setTriggers);
    },
    { scope: navWrapRef },
  );

  // Slide active-section indicator cleanly inside the pill, synced on resize and compact toggle.
  useEffect(() => {
    const updateIndicator = (instant = false) => {
      const indicator = indicatorRef.current;
      const target = linkRefs.current[activeSection];
      if (!indicator || !target) return;
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      gsap.to(indicator, {
        x: target.offsetLeft,
        width: target.offsetWidth,
        opacity: 1,
        duration: instant || reduce ? 0 : 0.28,
        ease: 'power3.out',
        overwrite: 'auto',
      });
    };

    updateIndicator(false);
    // Re-measure after the compact label CSS transition settles so indicator never drifts.
    const timer = window.setTimeout(() => updateIndicator(false), 260);
    const onResize = () => updateIndicator(true);
    window.addEventListener('resize', onResize);

    const observer = new ResizeObserver(() => updateIndicator(true));
    const linksContainer = indicatorRef.current?.parentElement;
    if (linksContainer) observer.observe(linksContainer);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', onResize);
      observer.disconnect();
    };
  }, [activeSection, isCompact]);

  // Reusable mobile sheet open/close timeline.
  useGSAP(
    () => {
      if (!sheetRef.current) return;
      const tl = gsap.timeline({ paused: true });
      tl.fromTo(
        sheetRef.current,
        { opacity: 0, y: -10, scale: 0.98, display: 'none' },
        { opacity: 1, y: 0, scale: 1, display: 'flex', duration: 0.24, ease: 'power3.out' },
      );
      sheetTl.current = tl;
    },
    { scope: navWrapRef },
  );

  useEffect(() => {
    const tl = sheetTl.current;
    if (!tl) return;
    if (menuOpen) {
      tl.play();
    } else {
      tl.reverse();
    }
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const handleNavClick = (sectionId: string) => {
    setMenuOpen(false);
    onNavigate(sectionId);
  };

  return (
    <div ref={navWrapRef} className="floating-nav-wrap">
      <a href="#workspace" className="skip-link">
        Skip to action tracker
      </a>

      <header
        ref={pillRef}
        className={`floating-pill ${isCompact ? 'is-compact' : ''}`}
        aria-label="Primary navigation"
      >
        <button
          type="button"
          className="pill-brand"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Ledger home"
        >
          <span className="pill-brand__monogram" aria-hidden="true">
            L
          </span>
          <span className="pill-brand__word">Ledger</span>
        </button>

        <nav className="pill-links" aria-label="Page sections">
          <span ref={indicatorRef} className="pill-indicator" aria-hidden="true" />
          <button
            ref={(el) => {
              linkRefs.current['how-it-works'] = el;
            }}
            type="button"
            className={`pill-link ${activeSection === 'how-it-works' ? 'is-active' : ''}`}
            onClick={() => handleNavClick('how-it-works')}
            aria-label="How it works"
            title="How it works"
          >
            <BookOpen size={15} strokeWidth={1.7} aria-hidden="true" />
            <span className="pill-link__label">How it works</span>
          </button>

          <button
            ref={(el) => {
              linkRefs.current.workspace = el;
            }}
            type="button"
            className={`pill-link ${activeSection === 'workspace' ? 'is-active' : ''}`}
            onClick={() => handleNavClick('workspace')}
            aria-label="Tracker"
            title="Tracker"
          >
            <ClipboardList size={15} strokeWidth={1.7} aria-hidden="true" />
            <span className="pill-link__label">Tracker</span>
          </button>
        </nav>

        <div className="pill-actions">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          <button
            type="button"
            className="pill-cta"
            onClick={() => handleNavClick('workspace')}
          >
            <span className="pill-cta__label">Open tracker</span>
            <ArrowRight size={14} strokeWidth={1.85} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="pill-menu-btn"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-sheet"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {menuOpen ? <X size={18} strokeWidth={1.8} /> : <Menu size={18} strokeWidth={1.8} />}
          </button>
        </div>
      </header>

      <div
        id="mobile-nav-sheet"
        ref={sheetRef}
        className="mobile-sheet"
        style={{ display: 'none' }}
        role="menu"
      >
        <button
          type="button"
          className="mobile-sheet__item"
          role="menuitem"
          onClick={() => handleNavClick('how-it-works')}
        >
          <BookOpen size={16} strokeWidth={1.7} aria-hidden="true" />
          <span>How it works</span>
        </button>
        <button
          type="button"
          className="mobile-sheet__item"
          role="menuitem"
          onClick={() => handleNavClick('workspace')}
        >
          <ClipboardList size={16} strokeWidth={1.7} aria-hidden="true" />
          <span>Tracker</span>
        </button>
        <button
          type="button"
          className="mobile-sheet__cta"
          role="menuitem"
          onClick={() => handleNavClick('workspace')}
        >
          <span>Open tracker</span>
          <ArrowRight size={15} strokeWidth={1.85} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
