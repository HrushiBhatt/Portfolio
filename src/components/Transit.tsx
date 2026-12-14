import { useEffect, useRef } from 'react';
import { createPixelWorld } from '../lib/pixelWorld';

interface TransitProps {
  /** Which level this is, 1 to 5, in page order. */
  level: number;
  /** The section it leads into, shown in the level's HUD. */
  label: string;
}

/** Size of one pixel-art dot, in CSS pixels: smaller on phones so more of the city fits. */
const dotSize = (width: number) => (width < 768 ? 3 : 4);
const dotRows = (width: number) => (width < 768 ? 56 : 64);

/**
 * A pixel-art level between two sections (lib/pixelWorld), played by scrolling: the city rises out
 * of the trace and the runner crosses it as the level passes up the screen. Only draws while on
 * screen. With reduced motion, it shows the finished city with the runner halfway across.
 */
export function Transit({ level, label }: TransitProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const world = createPixelWorld(canvas, level, label);
    if (!world) return;

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    const startTime = performance.now();

    const progress = () => {
      const rect = wrap.getBoundingClientRect();
      return Math.min(Math.max((window.innerHeight - rect.top) / (window.innerHeight + rect.height), 0), 1);
    };
    const draw = (now: number) => world.draw(still ? 0.62 : progress(), still ? 0 : (now - startTime) / 1000);

    const resize = () => {
      const width = wrap.clientWidth;
      const dot = dotSize(width);
      const cols = Math.ceil(width / dot);
      const rows = dotRows(width);
      world.resize(cols, rows);
      canvas.style.width = `${cols * dot}px`;
      canvas.style.height = `${rows * dot}px`;
      draw(performance.now());
    };
    const sizeObserver = new ResizeObserver(resize);
    sizeObserver.observe(wrap);
    resize();

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      draw(now);
    };
    const viewObserver = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (entry.isIntersecting && !still) raf = requestAnimationFrame(loop);
    });
    viewObserver.observe(wrap);

    return () => {
      cancelAnimationFrame(raf);
      sizeObserver.disconnect();
      viewObserver.disconnect();
    };
  }, [level, label]);

  return (
    <div ref={wrapRef} aria-hidden="true" className="relative h-[168px] overflow-hidden md:h-[256px]">
      <canvas ref={canvasRef} className="absolute bottom-0 left-0 block [image-rendering:pixelated]" />
    </div>
  );
}
