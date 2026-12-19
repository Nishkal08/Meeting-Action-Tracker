import { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import type { Theme } from '../types';

gsap.registerPlugin(useGSAP);

interface ThemeToggleProps {
  theme: Theme;
  onToggle: () => void;
}

export function ThemeToggle({ theme, onToggle }: ThemeToggleProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const isFirstRender = useRef(true);

  useGSAP(
    () => {
      if (!svgRef.current) return;
      const isDark = theme === 'dark';
      const mm = gsap.matchMedia();

      mm.add(
        {
          reduceMotion: '(prefers-reduced-motion: reduce)',
          motion: '(prefers-reduced-motion: no-preference)',
        },
        (context) => {
          const reduce = context.conditions?.reduceMotion ?? false;
          const dur = isFirstRender.current || reduce ? 0 : 0.42;

          gsap.to(svgRef.current, {
            rotate: isDark ? 40 : 90,
            duration: dur,
            ease: 'power2.out',
          });
          gsap.to('.toggle-mask-circle', {
            attr: { cx: isDark ? 12 : 30, cy: isDark ? 4 : 0 },
            duration: dur,
            ease: 'power2.out',
          });
          gsap.to('.toggle-center-circle', {
            attr: { r: isDark ? 9 : 5 },
            duration: dur,
            ease: 'power2.out',
          });
          gsap.to('.toggle-rays', {
            opacity: isDark ? 0 : 1,
            scale: isDark ? 0.5 : 1,
            transformOrigin: 'center center',
            duration: dur * 0.85,
            ease: 'power2.out',
          });
        },
      );

      isFirstRender.current = false;
    },
    { scope: svgRef, dependencies: [theme] },
  );

  const label = theme === 'dark' ? 'Switch to light paper theme' : 'Switch to dark ink theme';

  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={onToggle}
      aria-label={label}
      title={label}
      aria-pressed={theme === 'dark'}
    >
      <svg
        ref={svgRef}
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <mask id="theme-moon-mask">
          <rect x="0" y="0" width="24" height="24" fill="white" />
          <circle className="toggle-mask-circle" cx={theme === 'dark' ? 12 : 30} cy={theme === 'dark' ? 4 : 0} r="9" fill="black" />
        </mask>
        <circle
          className="toggle-center-circle"
          cx="12"
          cy="12"
          r={theme === 'dark' ? 9 : 5}
          fill="currentColor"
          mask="url(#theme-moon-mask)"
        />
        <g className="toggle-rays" stroke="currentColor" style={{ opacity: theme === 'dark' ? 0 : 1 }}>
          <line x1="12" y1="1.5" x2="12" y2="3.5" />
          <line x1="12" y1="20.5" x2="12" y2="22.5" />
          <line x1="4.5" y1="4.5" x2="5.9" y2="5.9" />
          <line x1="18.1" y1="18.1" x2="19.5" y2="19.5" />
          <line x1="1.5" y1="12" x2="3.5" y2="12" />
          <line x1="20.5" y1="12" x2="22.5" y2="12" />
          <line x1="4.5" y1="19.5" x2="5.9" y2="18.1" />
          <line x1="18.1" y1="5.9" x2="19.5" y2="4.5" />
        </g>
      </svg>
    </button>
  );
}
