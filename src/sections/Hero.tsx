import { useEffect, useRef } from 'react';
import { HeroBoard } from '../components/HeroBoard';
import { Scope } from '../components/Scope';
import { profile } from '../data/profile';
import { useHeroEntrance } from '../hooks/useHeroEntrance';
import { onWorldFrame } from '../lib/world';

/**
 * The title screen, and the first zone of the world: an oscilloscope screen under a midnight sky,
 * with a 3D circuit board floating above it. CH1 rings up as the pointer nears it; CH2 is a UART
 * line whose decoder spells out the name and role.
 */
export function Hero() {
  const ref = useRef<HTMLElement>(null);
  const nameRef = useRef<HTMLHeadingElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  useHeroEntrance(ref);

  // The name's extruded depth falls away from the pointer, as if the pointer were the light
  useEffect(() => {
    const name = nameRef.current;
    if (!name || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const current = [1, 1];
    const target = [1, 1];
    const tick = () => {
      current[0] += (target[0] - current[0]) * 0.12;
      current[1] += (target[1] - current[1]) * 0.12;
      name.style.setProperty('--ex', current[0].toFixed(3));
      name.style.setProperty('--ey', current[1].toFixed(3));
      frame = Math.abs(target[0] - current[0]) + Math.abs(target[1] - current[1]) > 0.01 ? requestAnimationFrame(tick) : 0;
    };
    const onPointer = (e: PointerEvent) => {
      const rect = name.getBoundingClientRect();
      const dx = (rect.left + rect.width / 2 - e.clientX) / (rect.width / 2);
      const dy = (rect.top + rect.height / 2 - e.clientY) / (window.innerHeight / 2);
      target[0] = Math.max(-1, Math.min(1, dx));
      target[1] = Math.max(-1, Math.min(1, dy * 1.4));
      frame ||= requestAnimationFrame(tick);
    };
    window.addEventListener('pointermove', onPointer, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointer);
      cancelAnimationFrame(frame);
    };
  }, []);
  // Leaving the title screen: the words fall back into the world and away to the left, the board
  // drifts off to the right (driven by the camera, so it works sideways and stacked alike)
  useEffect(() => {
    const copy = copyRef.current;
    const board = boardRef.current;
    if (!copy || !board) return;
    return onWorldFrame((frame) => {
      if (frame.mode === 'still') return;
      const span = frame.mode === 'world' ? frame.width : frame.height;
      const p = Math.min(Math.max(frame.camera / (span * 0.85), 0), 1);
      const e = p * p * (3 - 2 * p);
      copy.style.transform = e
        ? `perspective(1200px) translate3d(${(-e * 140).toFixed(1)}px, ${(e * 40).toFixed(1)}px, ${(-e * 420).toFixed(1)}px) rotateY(${(e * 22).toFixed(2)}deg)`
        : '';
      copy.style.opacity = e ? (1 - e * 0.95).toFixed(3) : '';
      board.style.transform = e ? `translate3d(${(e * 220).toFixed(1)}px, ${(-e * 60).toFixed(1)}px, 0) rotate(${(e * 8).toFixed(2)}deg)` : '';
    });
  }, []);
  const [first, ...rest] = profile.name.split(' ');

  return (
    <section
      ref={ref}
      id="top"
      data-zone
      aria-labelledby="hero-title"
      className="zone zone-top relative isolate flex min-h-[max(660px,100svh)] flex-col overflow-hidden world:min-h-0 world:w-screen"
    >
      <div aria-hidden="true" className="scope-glow absolute inset-0 -z-10" />
      <Scope
        variant="hero"
        message={`${profile.name} / ${profile.role} / `}
        className="absolute inset-0 -z-10 world:bottom-[17svh]"
      />
      <div ref={boardRef} className="pointer-events-none absolute top-[8vh] right-0 -z-10 hidden h-[62vh] w-[47vw] lg:block">
        <HeroBoard className="absolute inset-0 h-full w-full" />
      </div>

      <div ref={copyRef} className="shell origin-left pt-[clamp(112px,17vh,180px)]">
        <p
          data-enter
          className="inline-flex items-center gap-2.5 rounded-full bg-panel/80 px-3.5 py-1.5 text-[14px] font-semibold text-ink ring-1 ring-ink/10"
        >
          <span className="status-dot" />
          Open to full-time roles from {profile.education.graduation}
        </p>

        <h1 ref={nameRef} id="hero-title" data-split data-enter className="extrude display mt-6 text-[clamp(68px,23vw,124px)] leading-[0.84] text-ink sm:text-[clamp(68px,12.6vw,200px)]">
          {first} <br className="sm:hidden" />
          {rest.join(' ')}
        </h1>

        <p data-enter className="mt-7 max-w-[36ch] text-[clamp(19px,1.7vw,23px)] leading-[1.4] font-medium text-ink-soft">
          {profile.summary}.
        </p>

        <div data-enter className="mt-8 flex flex-wrap items-center gap-3">
          <a
            href="#projects"
            className="inline-flex h-12 items-center rounded-full bg-ink px-6 text-[16px] font-semibold text-space transition-[background-color,translate] duration-300 ease-out hover:-translate-y-0.5 hover:bg-ch1 hover:text-space"
          >
            See my projects
          </a>
          <a
            href={`mailto:${profile.email}`}
            className="inline-flex h-12 items-center rounded-full bg-panel/80 px-6 text-[16px] font-semibold text-ink ring-1 ring-ink/15 transition-[background-color,translate] duration-300 ease-out hover:-translate-y-0.5 hover:bg-panel"
          >
            Email me
          </a>
        </div>

        <p data-enter className="start-prompt mt-10">
          Scroll to start
          <span aria-hidden="true" className="start-arrows">
            <span>▸</span>
            <span>▸</span>
            <span>▸</span>
          </span>
        </p>
      </div>
    </section>
  );
}
