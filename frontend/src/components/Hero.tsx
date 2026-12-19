import { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { ArrowDown } from 'lucide-react';

gsap.registerPlugin(useGSAP);

interface HeroProps {
  onStart: () => void;
}

export function Hero({ onStart }: HeroProps) {
  const heroRef = useRef<HTMLElement | null>(null);
  const ctaRef = useRef<HTMLButtonElement | null>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        // Staggered editorial headline & copy reveal
        gsap.from('.hero-word', {
          y: 28,
          opacity: 0,
          duration: 0.72,
          stagger: 0.055,
          ease: 'power3.out',
          clearProps: 'transform',
        });

        gsap.from('.hero-fade', {
          y: 16,
          opacity: 0,
          duration: 0.6,
          delay: 0.25,
          stagger: 0.09,
          ease: 'power2.out',
          clearProps: 'transform',
        });

        // Looping visual: messy note lines resolve into structured index cards
        const loopTl = gsap.timeline({ repeat: -1, repeatDelay: 1.4 });
        loopTl
          .fromTo(
            '.demo-line',
            { opacity: 0.35, x: -6 },
            { opacity: 1, x: 0, duration: 0.45, stagger: 0.14, ease: 'power2.out' },
          )
          .fromTo(
            '.demo-card',
            { opacity: 0, y: 18, rotate: -1.6 },
            {
              opacity: 1,
              y: 0,
              rotate: (i: number) => (i % 2 === 0 ? -0.6 : 0.65),
              duration: 0.55,
              stagger: 0.18,
              ease: 'power3.out',
            },
            '-=0.1',
          )
          .to('.demo-card', {
            opacity: 0.25,
            y: -6,
            duration: 0.4,
            delay: 2.2,
            stagger: 0.08,
            ease: 'power2.in',
          })
          .to('.demo-line', { opacity: 0.35, duration: 0.35, ease: 'power2.in' }, '<');
      });
    },
    { scope: heroRef },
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
    gsap.to(btn, { x: 0, y: 0, duration: 0.38, ease: 'power3.out' });
  };

  return (
    <section ref={heroRef} className="hero" aria-labelledby="hero-heading">
      <div className="hero__inner">
        <div className="hero__copy">
          <p className="hero__eyebrow hero-fade">Minutes to action, on one sheet</p>
          <h1 id="hero-heading" className="hero__title">
            <span className="hero-word-clip">
              <span className="hero-word">Paste</span>
            </span>{' '}
            <span className="hero-word-clip">
              <span className="hero-word">what</span>
            </span>{' '}
            <span className="hero-word-clip">
              <span className="hero-word">was</span>
            </span>{' '}
            <span className="hero-word-clip">
              <span className="hero-word">said.</span>
            </span>
            <br />
            <span className="hero-word-clip">
              <span className="hero-word hero-word--accent">Get</span>
            </span>{' '}
            <span className="hero-word-clip">
              <span className="hero-word hero-word--accent">what’s</span>
            </span>{' '}
            <span className="hero-word-clip">
              <span className="hero-word hero-word--accent">owed.</span>
            </span>
          </h1>
          <p className="hero__subtitle hero-fade">
            Drop rough meeting notes into the ledger. Owners and deadlines are pulled verbatim where stated, missing fields are flagged, and every commitment stays visible until it’s crossed off.
          </p>
          <div className="hero__actions hero-fade">
            <button
              ref={ctaRef}
              type="button"
              className="btn btn--primary btn--lg"
              onClick={onStart}
              onMouseMove={handleMagneticMove}
              onMouseLeave={handleMagneticLeave}
            >
              <span>Start tracking</span>
              <ArrowDown size={16} strokeWidth={1.85} aria-hidden="true" />
            </button>
            <span className="hero__note">No account. Saved locally in your browser.</span>
          </div>
        </div>

        <div className="hero__visual hero-fade" aria-hidden="true">
          <div className="paper-specimen">
            <div className="paper-specimen__header">
              <span className="mono-meta">product-sync.txt</span>
              <span className="mono-meta">19 Dec 2026</span>
            </div>
            <div className="paper-specimen__lines">
              <div className="demo-line">
                <span className="demo-line__mark">–</span>
                <span>Aarav will finalize pricing copy by Friday.</span>
              </div>
              <div className="demo-line">
                <span className="demo-line__mark">–</span>
                <span>Someone should check landing page analytics.</span>
              </div>
              <div className="demo-line demo-line--muted">
                <span className="demo-line__mark">·</span>
                <span>We agreed to postpone mobile release.</span>
              </div>
            </div>
          </div>

          <div className="specimen-cards">
            <div className="demo-card">
              <div className="demo-card__row">
                <span className="demo-card__stamp">To Do</span>
                <span className="mono-meta">25 Dec</span>
              </div>
              <div className="demo-card__title">Finalize pricing page copy</div>
              <div className="demo-card__owner">Owner: Aarav</div>
            </div>

            <div className="demo-card demo-card--flagged">
              <div className="demo-card__row">
                <span className="demo-card__flag">No owner</span>
                <span className="demo-card__flag">No deadline</span>
              </div>
              <div className="demo-card__title">Look into landing page analytics</div>
              <div className="demo-card__owner">Flagged for follow-up</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
