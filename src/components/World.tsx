import { useEffect, useRef, type ReactNode } from 'react';
import { onWorldFrame, startWorld, type WorldFrame } from '../lib/world';
import { createWorldScene } from '../lib/worldScene';

/**
 * The page as one world (lib/world): a screen-sized view holding the pixel landscape behind
 * everything and the track of sections in front of it. On large screens the view stays pinned and
 * scrolling carries the track sideways; elsewhere the sections stack and the landscape travels
 * behind them.
 */
export function World({ children }: { children: ReactNode }) {
  const worldRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const world = worldRef.current;
    const track = trackRef.current;
    if (!world || !track) return;
    return startWorld(world, track);
  }, []);

  return (
    <div ref={worldRef} className="world">
      <div className="world-view">
        <Backdrop />
        <main id="main" ref={trackRef} className="world-track">
          {children}
        </main>
      </div>
    </div>
  );
}

/** The pixel landscape (lib/worldScene), redrawn every frame while the tab is showing. */
function Backdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const scene = createWorldScene(canvas);
    if (!scene) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const start = performance.now();
    let frame: WorldFrame | null = null;
    let raf = 0;

    const draw = () => {
      if (frame) scene.draw(frame, still ? 0 : (performance.now() - start) / 1000);
    };
    const resize = () => {
      scene.resize(window.innerWidth, window.innerHeight, window.innerWidth < 768 ? 3 : 4);
      draw();
    };
    const loop = () => {
      raf = requestAnimationFrame(loop);
      draw();
    };
    const run = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (!still && document.visibilityState === 'visible') raf = requestAnimationFrame(loop);
    };

    const unsubscribe = onWorldFrame((next) => {
      frame = next;
      if (still) draw();
    });
    resize();
    run();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', run);
    return () => {
      unsubscribe();
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', run);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="world-backdrop" />;
}
