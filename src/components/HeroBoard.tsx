import { useEffect, useRef } from 'react';
import { animate } from 'animejs';
import { onWorldFrame } from '../lib/world';

/** Below this width the board is left out: the hero needs the room, and phones the battery. */
const MIN_WIDTH = 1024;

/**
 * The hero's 3D circuit board (lib/pcbScene). three.js loads as its own chunk once the page is up,
 * so it never holds back the first paint. The board swings in (anime.js), then follows the pointer
 * and the scroll position, and stops drawing while off screen. With reduced motion it renders once,
 * at rest.
 */
export function HeroBoard({ className = '' }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || window.innerWidth < MIN_WIDTH) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let cancelled = false;
    let cleanup = () => {};

    (async () => {
      const [{ createBoardScene }] = await Promise.all([import('../lib/pcbScene'), document.fonts.ready]);
      if (cancelled) return;
      const scene = createBoardScene(canvas);
      if (!scene) return;

      const state = { enter: still ? 1 : 0 };
      const pointer: [number, number] = [0, 0];
      const target: [number, number] = [0, 0];
      let raf = 0;
      let last = 0;
      let time = 0;
      // How far the camera has travelled away from the title screen, 0 to 1 (lib/world)
      let away = 0;
      const unsubscribe = onWorldFrame((frame) => {
        const span = frame.mode === 'world' ? frame.width : frame.height;
        away = Math.min(Math.max(frame.travel / span, 0), 1);
      });
      const draw = () => scene.render(time, pointer, away, state.enter);
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop);
        const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
        last = now;
        time += dt;
        pointer[0] += (target[0] - pointer[0]) * Math.min(dt * 4, 1);
        pointer[1] += (target[1] - pointer[1]) * Math.min(dt * 4, 1);
        draw();
      };

      const resize = () => {
        const rect = canvas.getBoundingClientRect();
        scene.resize(Math.max(1, rect.width), Math.max(1, rect.height));
        if (!raf) draw();
      };
      const sizeObserver = new ResizeObserver(resize);
      sizeObserver.observe(canvas);
      resize();

      canvas.classList.add('is-ready');
      const entrance = still ? null : animate(state, { enter: [0, 1], duration: 2200, delay: 200, ease: 'outQuart' });

      const viewObserver = new IntersectionObserver(([entry]) => {
        cancelAnimationFrame(raf);
        raf = 0;
        last = 0;
        if (entry.isIntersecting && !still) raf = requestAnimationFrame(loop);
      });
      viewObserver.observe(canvas);

      const onPointer = (e: PointerEvent) => {
        target[0] = (e.clientX / window.innerWidth) * 2 - 1;
        target[1] = (e.clientY / window.innerHeight) * 2 - 1;
      };
      window.addEventListener('pointermove', onPointer, { passive: true });
      if (still) window.addEventListener('scroll', draw, { passive: true });

      cleanup = () => {
        cancelAnimationFrame(raf);
        entrance?.revert();
        sizeObserver.disconnect();
        viewObserver.disconnect();
        window.removeEventListener('pointermove', onPointer);
        window.removeEventListener('scroll', draw);
        unsubscribe();
        scene.dispose();
      };
    })();

    return () => {
      cancelled = true;
      cleanup();
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className={`board-canvas pointer-events-none ${className}`} />;
}
