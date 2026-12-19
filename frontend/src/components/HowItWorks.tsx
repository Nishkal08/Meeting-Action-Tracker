import { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const STEPS = [
  {
    num: '01',
    label: 'Paste',
    title: 'Drop in the raw minutes',
    body: 'Bullets, half-sentences, pasted Slack recaps, or messy transcripts. Decisions stay out of your task list; only explicit commitments are read.',
  },
  {
    num: '02',
    label: 'Extract',
    title: 'Pull owners and dates honestly',
    body: 'Structured extraction resolves relative dates like “Friday” or “tomorrow” against the meeting date. When an owner or deadline is missing, it stays blank and flagged—never invented.',
  },
  {
    num: '03',
    label: 'Track',
    title: 'Move cards until they’re crossed off',
    body: 'Edit inline, drag between columns or filter by status in list view. Progress counts tick up automatically and persist right in your browser.',
  },
];

export function HowItWorks() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      // Pinned + scrubbed editorial scroll story on desktop when motion is allowed.
      mm.add('(min-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
        const cards = gsap.utils.toArray<HTMLElement>('.story-step');
        gsap.set(cards, { opacity: 0.24, y: 24 });
        gsap.set(cards[0], { opacity: 1, y: 0 });
        gsap.set(progressBarRef.current, { scaleX: 0.33, transformOrigin: 'left center' });

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top top',
            end: '+=1200',
            scrub: 0.55,
            pin: true,
            anticipatePin: 1,
          },
        });

        tl.to(cards[0], { opacity: 0.3, y: -10, duration: 0.4 })
          .to(cards[1], { opacity: 1, y: 0, duration: 0.6 }, '<0.1')
          .to(progressBarRef.current, { scaleX: 0.67, duration: 0.6 }, '<')
          .to(cards[1], { opacity: 0.3, y: -10, duration: 0.4 })
          .to(cards[2], { opacity: 1, y: 0, duration: 0.6 }, '<0.1')
          .to(progressBarRef.current, { scaleX: 1, duration: 0.6 }, '<');
      });

      // Mobile / reduced motion: clean natural scroll visibility.
      mm.add('(max-width: 899px) and (prefers-reduced-motion: no-preference)', () => {
        gsap.from('.story-step', {
          y: 22,
          opacity: 0,
          duration: 0.55,
          stagger: 0.12,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 78%',
            once: true,
          },
        });
      });
    },
    { scope: sectionRef },
  );

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      className="story-section"
      aria-labelledby="how-heading"
    >
      <div className="story-section__inner">
        <div className="story-section__head">
          <p className="section-kicker">How it works</p>
          <h2 id="how-heading" className="section-title">
            Three quiet steps from notes to follow-through.
          </h2>
          <div className="story-progress" aria-hidden="true">
            <div ref={progressBarRef} className="story-progress__fill" />
          </div>
        </div>

        <ol className="story-steps">
          {STEPS.map((step) => (
            <li key={step.num} className="story-step">
              <div className="story-step__meta">
                <span className="story-step__num">{step.num}</span>
                <span className="story-step__label">{step.label}</span>
              </div>
              <h3 className="story-step__title">{step.title}</h3>
              <p className="story-step__body">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
