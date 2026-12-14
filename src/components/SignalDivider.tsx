import { useEffect, useRef } from 'react';
import { animate } from 'animejs';
import { PALETTE } from '../lib/palette';

/**
 * A section's rule, drawn as a flat trace. The first time it scrolls into view, one pulse runs
 * along it from left to right (anime.js), then the line rests.
 */
export function SignalDivider({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    const pulse = el?.querySelector<SVGSVGElement>('svg');
    if (!el || !pulse || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let run: ReturnType<typeof animate> | null = null;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        run = animate(pulse, {
          translateX: [-140, el.clientWidth],
          opacity: [
            { from: 0, to: 1, duration: 200 },
            { to: 1, duration: 1100 },
            { to: 0, duration: 300 },
          ],
          duration: 1600,
          delay: 250,
          ease: 'inOutSine',
        });
      },
      { rootMargin: '0px 0px -15% 0px' },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      run?.revert();
    };
  }, []);

  return (
    <div ref={ref} aria-hidden="true" className={`relative h-6 overflow-hidden ${className}`}>
      <div className="absolute inset-x-0 top-1/2 h-px bg-rule-strong" />
      <svg viewBox="0 0 140 24" className="signal-pulse absolute top-0 left-0 h-6 w-[140px] opacity-0">
        <defs>
          <linearGradient id="signal-pulse-fade" x1="0" x2="1">
            <stop offset="0" stopColor={PALETTE.gold} stopOpacity="0" />
            <stop offset="0.25" stopColor={PALETTE.gold} />
            <stop offset="0.75" stopColor={PALETTE.gold} />
            <stop offset="1" stopColor={PALETTE.gold} stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* Hides the resting line under the raised part of the pulse */}
        <rect x="47" y="3" width="44" height="10.5" fill={PALETTE.space} />
        <path
          d="M0 12.5H48L50 4Q52 2 54 3.6L56 3H82L84 12.5Q86 15 88 12L90 12.5H140"
          fill="none"
          stroke="url(#signal-pulse-fade)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
