import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Icon } from '../components/Icon';
import type { PartSpec } from '../components/Parts';
import { ProjectDialog } from '../components/ProjectDialog';
import { ProjectMedia } from '../components/ProjectMedia';
import { Tilt } from '../components/Tilt';
import { Zone } from '../components/Zone';
import { projects, type Project } from '../data/projects';
import { collectCoin, hasCoin } from '../lib/coins';
import { createRunner } from '../lib/pixelArt';

const PARTS: PartSpec[] = [
  { kind: 'controller', x: '10%', y: '10%', size: 110, depth: 0.45, spin: 0.4, tilt: -14 },
  { kind: 'diode', x: '38%', y: '74%', size: 96, depth: -0.3, spin: 1 },
  { kind: 'led', x: '61%', y: '6%', size: 32, depth: 0.6, spin: -0.8 },
  { kind: 'crystal', x: '83%', y: '72%', size: 70, depth: 0.35, spin: 0.7 },
];

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

/**
 * Each project is a stage. Sideways (lib/world), the cards ride the world's track and swing round
 * as they pass the middle. Stacked, they sit in a row to swipe, turning in 3D as they slide, with a
 * map of the stages below where the runner walks to the current one. Select a card for the write-up.
 */
export function Projects() {
  const [active, setActive] = useState<Project | null>(null);
  const [stage, setStage] = useState(0);
  const [, setCoins] = useState(0);
  const trackRef = useRef<HTMLOListElement>(null);
  const runnerRef = useRef<HTMLCanvasElement>(null);
  const n = projects.length;

  // A link like /cicada (or the older /#cicada) opens that project on arrival. Not during the
  // first render: the prerendered page has no dialog open, and hydration must match it.
  useEffect(() => {
    const slug = location.pathname.replaceAll('/', '') || location.hash.slice(1);
    const linked = projects.find((project) => project.slug === slug);
    if (!linked) return;
    const frame = requestAnimationFrame(() => setActive(linked));
    return () => cancelAnimationFrame(frame);
  }, []);

  // The swipe row (stacked layout): turn each card by its distance from the row's middle
  useEffect(() => {
    const track = trackRef.current;
    const sprite = runnerRef.current;
    if (!track || !sprite) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cards = Array.from(track.children) as HTMLElement[];
    const frames = cards.map((card) => card.firstElementChild as HTMLElement);
    const runner = createRunner(sprite, 0.08);
    let frame = 0;

    const update = () => {
      frame = 0;
      if (document.documentElement.dataset.world === 'world') {
        frames.forEach((f) => (f.style.transform = ''));
        return;
      }
      const step = cards.length > 1 ? cards[1].offsetLeft - cards[0].offsetLeft : 1;
      const first = cards[0];
      const at = clamp((track.scrollLeft + track.clientWidth / 2 - (first.offsetLeft + first.offsetWidth / 2)) / step, 0, n - 1);
      frames.forEach((card, i) => {
        const d = i - at;
        const far = Math.min(Math.abs(d), 2);
        card.style.transform = still ? '' : `perspective(1400px) rotateY(${clamp(-d * 16, -40, 40).toFixed(2)}deg) translateZ(${(-far * 80).toFixed(1)}px)`;
      });
      track.parentElement?.style.setProperty('--stage', (at / (n - 1)).toFixed(4));
      if (!still) runner.step(at);
      const nearest = Math.round(at);
      if (Math.abs(at - nearest) < 0.2 && collectCoin(`project-${nearest}`)) setCoins((c) => c + 1);
      setStage(nearest);
    };
    const request = () => {
      frame ||= requestAnimationFrame(update);
    };

    update();
    track.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    return () => {
      track.removeEventListener('scroll', request);
      window.removeEventListener('resize', request);
      cancelAnimationFrame(frame);
      runner.dispose();
    };
  }, [n]);

  /** Swipe row: brings a stage's card to the middle. */
  const goTo = (i: number) => {
    const track = trackRef.current;
    if (!track) return;
    const card = track.children[i] as HTMLElement;
    const smooth = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    track.scrollTo({ left: card.offsetLeft - (track.clientWidth - card.offsetWidth) / 2, behavior: smooth });
  };

  const open = (project: Project) => {
    history.replaceState(null, '', `/${project.slug}`);
    setActive(project);
  };

  const close = () => {
    history.replaceState(null, '', '/');
    setActive(null);
  };

  return (
    <Zone id="projects" level={2} lede="Select a stage to read the full write-up." parts={PARTS}>
      <div className="stage" style={{ '--stage': 0 } as CSSProperties}>
        <ol ref={trackRef} className="stage-track">
          {projects.map((project, i) => (
            <li key={project.slug} data-fx="swing" data-fx-only="world" data-coin={`project-${i}`} className="stage-card @container">
              <div className="stage-frame">
                <Tilt max={5} className="rounded-[28px]">
                  <article className="group relative grid overflow-hidden rounded-[28px] bg-panel shadow-[0_40px_80px_-40px_rgb(0_0_0/0.9)] ring-1 ring-ink/10 @min-[640px]:min-h-[min(420px,54svh)] @min-[640px]:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
                    {/* On hover, a trace routes itself around the board's edge */}
                    <svg aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-visible">
                      <rect
                        width="100%"
                        height="100%"
                        rx="28"
                        pathLength={1}
                        fill="none"
                        strokeWidth={3}
                        className="stroke-ch1 [stroke-dasharray:1] [stroke-dashoffset:1] transition-[stroke-dashoffset] duration-1000 ease-out group-focus-within:[stroke-dashoffset:0] group-hover:[stroke-dashoffset:0]"
                      />
                    </svg>
                    <div className="relative">
                      <ProjectMedia
                        project={project}
                        sizes="(min-width: 1024px) 520px, 90vw"
                        className="aspect-[16/10] h-full @min-[640px]:aspect-auto"
                        imageClassName="depth-layer scale-[1.06]"
                      />
                      <span className="stage-badge">STAGE {String(i + 1).padStart(2, '0')}</span>
                    </div>

                    <div className="flex flex-col p-[clamp(22px,2.6vw,38px)]">
                      <p className="text-[14px] font-medium text-ink-faint">
                        {project.category}
                        {project.timeframe && <span className="block">{project.timeframe}</span>}
                      </p>

                      <h3 className="display mt-3 text-[clamp(30px,2.8vw,42px)] leading-[0.92]">
                        {/* The button stretches over the whole plate, so anywhere on it opens the project */}
                        <button
                          type="button"
                          onClick={() => open(project)}
                          aria-haspopup="dialog"
                          className="text-left after:absolute after:inset-0 after:rounded-[28px] after:content-['']"
                        >
                          {project.title}
                        </button>
                      </h3>
                      <p className="mt-3 text-[16px] leading-[1.45] text-ink-soft">{project.blurb}</p>

                      <p className="mt-auto flex items-center justify-between gap-4 pt-6 text-[15px] font-semibold">
                        <span>Read the write-up</span>
                        <span
                          aria-hidden="true"
                          className="grid size-11 shrink-0 place-items-center rounded-full bg-ink text-space transition-[background-color,rotate] duration-300 ease-out group-hover:-rotate-45 group-hover:bg-ch1 group-hover:text-space"
                        >
                          <Icon name="arrowRight" size={18} />
                        </span>
                      </p>
                    </div>
                  </article>
                </Tilt>
              </div>
            </li>
          ))}
        </ol>

        {/* The swipe row's map: one stop per stage, a gold trace to the current one, and the runner */}
        <nav aria-label="Project stages" className="stage-map">
          <span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-ink/25" />
          <span aria-hidden="true" className="absolute top-1/2 left-0 h-[2px] w-[calc(var(--stage)*100%)] -translate-y-1/2 bg-ch1" />
          <canvas ref={runnerRef} aria-hidden="true" className="stage-runner" />
          <ol className="relative flex justify-between">
            {projects.map((project, i) => (
              <li key={project.slug}>
                <button
                  type="button"
                  onClick={() => goTo(i)}
                  aria-label={`Stage ${i + 1}: ${project.title}`}
                  aria-current={i === stage ? 'step' : undefined}
                  className="grid size-7 place-items-center"
                >
                  <span
                    aria-hidden="true"
                    className={`size-3 rotate-45 rounded-[2px] transition-[background-color,scale] duration-300 ease-out ${
                      i === stage ? 'scale-125 bg-ch1' : hasCoin(`project-${i}`) ? 'bg-ch1/70' : 'bg-space ring-2 ring-ink/40'
                    }`}
                  />
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </div>
      <ProjectDialog project={active} onClose={close} />
    </Zone>
  );
}
