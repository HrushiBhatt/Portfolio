import { useEffect, useRef, type ReactNode } from 'react';

interface TiltProps {
  children: ReactNode;
  /** Largest lean, in degrees. */
  max?: number;
  className?: string;
}

/**
 * Leans its content toward the pointer in 3D, with a soft glare that follows it. Children can use
 * the `--px` / `--py` CSS variables (-0.5 to 0.5) to shift inner layers for parallax depth.
 * Mouse only; still for reduced motion.
 */
export function Tilt({ children, max = 6, className = '' }: TiltProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    let px = 0;
    let py = 0;

    const apply = () => {
      frame = 0;
      el.style.setProperty('--rx', `${(-py * max).toFixed(2)}deg`);
      el.style.setProperty('--ry', `${(px * max).toFixed(2)}deg`);
      el.style.setProperty('--px', px.toFixed(3));
      el.style.setProperty('--py', py.toFixed(3));
      el.style.setProperty('--gx', `${((px + 0.5) * 100).toFixed(1)}%`);
      el.style.setProperty('--gy', `${((py + 0.5) * 100).toFixed(1)}%`);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const rect = el.getBoundingClientRect();
      px = (e.clientX - rect.left) / rect.width - 0.5;
      py = (e.clientY - rect.top) / rect.height - 0.5;
      el.classList.add('is-tilting');
      frame ||= requestAnimationFrame(apply);
    };
    const onLeave = () => {
      px = 0;
      py = 0;
      el.classList.remove('is-tilting');
      frame ||= requestAnimationFrame(apply);
    };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      cancelAnimationFrame(frame);
    };
  }, [max]);

  return (
    <div ref={ref} className={`tilt ${className}`}>
      {children}
      <span aria-hidden="true" className="tilt-glare" />
    </div>
  );
}
