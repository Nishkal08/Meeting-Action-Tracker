import { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { ArrowUp, ArrowUpRight } from 'lucide-react';
import { GITHUB_REPO_URL } from '../constants';

gsap.registerPlugin(ScrollTrigger, useGSAP);

interface FooterProps {
  openCount: number;
  overdueCount: number;
  onFocusNotes: () => void;
}

export function Footer({ openCount, overdueCount, onFocusNotes }: FooterProps) {
  const footerRef = useRef<HTMLElement | null>(null);
  const ctaRef = useRef<HTMLButtonElement | null>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.footer-reveal-line', {
          y: 26,
          opacity: 0,
          duration: 0.65,
          stagger: 0.1,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: footerRef.current,
            start: 'top 82%',
            once: true,
          },
        });
      });
    },
    { scope: footerRef },
  );

  const handleMagneticMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const btn = ctaRef.current;
    if (!btn || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = btn.getBoundingClientRect();
    const x = (e.clientX - rect.left - rect.width / 2) * 0.18;
    const y = (e.clientY - rect.top - rect.height / 2) * 0.22;
    gsap.to(btn, { x, y, duration: 0.25, ease: 'power2.out' });
  };

  const handleMagneticLeave = () => {
    const btn = ctaRef.current;
    if (!btn) return;
    gsap.to(btn, { x: 0, y: 0, duration: 0.36, ease: 'power3.out' });
  };

  const statusLine =
    openCount > 0 || overdueCount > 0
      ? `${openCount} open${overdueCount > 0 ? `, ${overdueCount} overdue` : ''}`
      : null;

  return (
    <footer ref={footerRef} className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__cta-band">
          <h2 className="site-footer__headline">
            <span className="footer-reveal-clip">
              <span className="footer-reveal-line">Paste your next</span>
            </span>{' '}
            <span className="footer-reveal-clip">
              <span className="footer-reveal-line">meeting.</span>
            </span>
          </h2>
          <p className="site-footer__sub footer-reveal-line">
            Keep owners, dates, and loose ends on one clean sheet.
          </p>
          <div className="footer-reveal-line">
            <button
              ref={ctaRef}
              type="button"
              className="btn btn--primary btn--lg"
              onClick={onFocusNotes}
              onMouseMove={handleMagneticMove}
              onMouseLeave={handleMagneticLeave}
            >
              <span>Go to meeting notes</span>
              <ArrowUpRight size={16} strokeWidth={1.85} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="site-footer__bottom">
          <div className="site-footer__col">
            <span className="site-footer__brand">Ledger</span>
            <span className="site-footer__sep" aria-hidden="true">·</span>
            <span>Built for the TCULES assessment</span>
            {statusLine && (
              <>
                <span className="site-footer__sep" aria-hidden="true">·</span>
                <span className="mono-meta">{statusLine}</span>
              </>
            )}
          </div>

          <div className="site-footer__links">
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="footer-text-link"
            >
              GitHub
              <ArrowUpRight size={12} strokeWidth={1.8} aria-hidden="true" />
            </a>
            <button
              type="button"
              className="footer-text-link"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            >
              Back to top
              <ArrowUp size={12} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
