import { useEffect, useId, useRef } from 'react';
import { animate } from 'animejs';
import { PALETTE } from '../lib/palette';
import { createScopeRenderer, SCOPE_PULSE_EVENT, type ScopeVariant } from '../lib/scopeRenderer';

interface ScopeProps {
  variant: ScopeVariant;
  /** What the hero's UART line transmits, decoded byte by byte. */
  message?: string;
  className?: string;
}

const COLORS = { ch1: PALETTE.gold, ch2: PALETTE.mint, tick: PALETTE.tick, label: PALETTE.mintDim, background: PALETTE.space };

/**
 * An oscilloscope screen filling its (positioned) parent: a graticule, the live traces
 * (lib/scopeRenderer), and, for the hero, the readouts along the bottom. The traces sweep in from the
 * left the first time the scope is seen (anime.js), and stop drawing while it's off screen. With
 * reduced motion, it shows one still frame.
 */
export function Scope({ variant, message = '', className = '' }: ScopeProps) {
  const id = useId();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const freqRef = useRef<HTMLSpanElement>(null);
  const hero = variant === 'hero';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const scope = createScopeRenderer(canvas, variant, COLORS, message);
    if (!scope) return;

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const state = { reveal: still ? 1 : 0 };
    let raf = 0;
    let last = 0;
    let visible = false;
    let revealed = still;
    let lastReadout = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      scope.frame(dt, state.reveal);
      if (freqRef.current && now - lastReadout > 160) {
        lastReadout = now;
        freqRef.current.textContent = `${scope.frequency().toFixed(2)} kHz`;
      }
    };
    const start = () => {
      if (!raf && !still) {
        last = 0;
        raf = requestAnimationFrame(loop);
      }
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      scope.resize(rect.width, rect.height);
      if (still) scope.still();
    };
    const sizeObserver = new ResizeObserver(resize);
    sizeObserver.observe(canvas);
    resize();

    // Sweep the traces in from the left the first time the scope comes into view
    let sweep: ReturnType<typeof animate> | null = null;
    const viewObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !document.hidden) start();
      else stop();
      if (visible && !revealed) {
        revealed = true;
        sweep = animate(state, { reveal: [0, 1], duration: 1600, delay: hero ? 300 : 0, ease: 'inOutQuart' });
      }
    });
    viewObserver.observe(canvas);

    const onPointer = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const inside = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
      if (e.pointerType === 'mouse') scope.point(inside ? e.clientX - rect.left : null, inside ? e.clientY - rect.top : null);
    };
    // On touch, a tap sends a pulse from where it landed
    const onTap = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') return;
      const rect = canvas.getBoundingClientRect();
      if (e.clientY >= rect.top && e.clientY <= rect.bottom) scope.pulse(hero ? 44 : 30, e.clientX - rect.left);
    };
    const onPulse = () => {
      if (!hero) scope.pulse(46);
    };
    const onLeave = () => scope.point(null, null);
    const onVisibility = () => (document.hidden || !visible ? stop() : start());

    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('pointerdown', onTap, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    window.addEventListener(SCOPE_PULSE_EVENT, onPulse);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      stop();
      sweep?.revert();
      sizeObserver.disconnect();
      viewObserver.disconnect();
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('pointerdown', onTap);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener(SCOPE_PULSE_EVENT, onPulse);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [variant, message, hero]);

  return (
    <div aria-hidden="true" className={`pointer-events-none ${className}`}>
      {/* Graticule: major divisions, fading out toward the edges */}
      <svg className="scope-graticule absolute inset-0 h-full w-full">
        <defs>
          <pattern id={`${id}-grid`} width="80" height="80" patternUnits="userSpaceOnUse">
            <path d="M80 0H0V80" fill="none" stroke="rgb(244 244 245 / 0.06)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${id}-grid)`} />
      </svg>

      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {hero && (
        <div className="shell absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-between gap-x-8 gap-y-1 pb-4 font-mono text-[11.5px] text-ink-faint">
          <p className="flex flex-wrap items-center gap-x-6 gap-y-1">
            <span className="inline-flex items-center gap-2">
              <span className="size-2 rounded-[2px] bg-ch1" /> CH1 200 mV/div
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="size-2 rounded-[2px] bg-ch2" /> CH2 UART 115200 8N1
            </span>
          </p>
          <p className="flex items-center gap-x-6">
            <span>H 50 µs/div</span>
            <span>
              f <span ref={freqRef}>1.00 kHz</span>
            </span>
            <span className="hidden sm:inline">Trig ↑ CH1</span>
          </p>
        </div>
      )}
    </div>
  );
}
