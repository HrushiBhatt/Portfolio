import { useEffect, useRef, type ReactNode } from 'react';
import { animate, stagger } from 'animejs';
import { PALETTE } from '../lib/palette';
import { SECTIONS, type SectionId } from '../lib/sections';
import { SignalDivider } from './SignalDivider';

interface SectionProps {
  id: SectionId;
  /** One plain sentence beside the heading, when the section needs a word of direction. */
  lede?: ReactNode;
  children: ReactNode;
  className?: string;
}

const TILE_COLS = 16;
const TILE_ROWS = 4;

/**
 * A content section: a large heading over a trace (which pulses once as it scrolls in), then the
 * content. The heading reveals itself through a retro tile wipe: a grid of screen-coloured tiles
 * that flash gold and drop away in a diagonal sweep (anime.js grid stagger).
 */
export function Section({ id, lede, children, className = '' }: SectionProps) {
  const label = SECTIONS.find((s) => s.id === id)?.label;
  const maskRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mask = maskRef.current;
    if (!mask || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const tiles = mask.querySelectorAll('span');
    let wipe: ReturnType<typeof animate> | null = null;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        // Each tile flashes gold, then drops away a moment later, sweeping from the top left
        const grid = { grid: [TILE_COLS, TILE_ROWS] as [number, number], from: 'first' as const };
        wipe = animate(tiles, {
          backgroundColor: [{ to: PALETTE.gold, duration: 1, delay: stagger(30, grid) }],
          opacity: [{ to: 0, duration: 1, delay: stagger(30, { ...grid, start: 110 }) }],
          onComplete: () => mask.remove(),
        });
      },
      { rootMargin: '0px 0px -20% 0px' },
    );
    observer.observe(mask);
    return () => {
      observer.disconnect();
      wipe?.pause();
    };
  }, []);

  return (
    <section id={id} aria-labelledby={`${id}-title`} className={`shell py-[clamp(72px,9vw,128px)] ${className}`}>
      <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4 pb-3">
        <div className="relative">
          <h2 id={`${id}-title`} className="display text-[clamp(52px,7.4vw,112px)] leading-[0.86]">
            {label}
          </h2>
          {/* Covers the heading until the wipe plays; only shown when scripts run (global.css) */}
          <div ref={maskRef} aria-hidden="true" className="tile-mask absolute -inset-1">
            {Array.from({ length: TILE_COLS * TILE_ROWS }, (_, i) => (
              <span key={i} className="bg-space" />
            ))}
          </div>
        </div>
        {lede && (
          <p data-reveal className="max-w-[34ch] pb-1 text-[16px] leading-[1.5] text-ink-soft">
            {lede}
          </p>
        )}
      </header>
      <SignalDivider className="mb-[clamp(40px,5vw,72px)]" />
      {children}
    </section>
  );
}
