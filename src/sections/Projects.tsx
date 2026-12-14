import { useEffect, useState, type CSSProperties } from 'react';
import { Icon } from '../components/Icon';
import { ProjectDialog } from '../components/ProjectDialog';
import { ProjectMedia } from '../components/ProjectMedia';
import { Section } from '../components/Section';
import { Tilt } from '../components/Tilt';
import { projects, type Project } from '../data/projects';

/**
 * One plate per project. On larger screens the plates stack as you scroll, each sliding over the
 * last; select one for the full write-up.
 */
export function Projects() {
  const [active, setActive] = useState<Project | null>(null);

  // A link like /cicada (or the older /#cicada) opens that project on arrival. Not during the
  // first render: the prerendered page has no dialog open, and hydration must match it.
  useEffect(() => {
    const slug = location.pathname.replaceAll('/', '') || location.hash.slice(1);
    const linked = projects.find((project) => project.slug === slug);
    if (!linked) return;
    const frame = requestAnimationFrame(() => setActive(linked));
    return () => cancelAnimationFrame(frame);
  }, []);

  const open = (project: Project) => {
    history.replaceState(null, '', `/${project.slug}`);
    setActive(project);
  };

  const close = () => {
    history.replaceState(null, '', '/');
    setActive(null);
  };

  return (
    <Section id="projects" lede="Select a project to read the full write-up.">
      <ol className="grid gap-6">
        {projects.map((project, i) => (
          <li
            key={project.slug}
            className="[@media(min-width:900px)_and_(min-height:760px)]:sticky [@media(min-width:900px)_and_(min-height:760px)]:mb-[12vh]"
            style={{ top: `calc(88px + ${i * 16}px)` } as CSSProperties}
          >
            <Tilt max={5} className="rounded-[28px]">
              <article className="group relative grid overflow-hidden rounded-[28px] bg-panel shadow-[0_40px_80px_-50px_rgb(0_0_0/0.9)] ring-1 ring-rule min-[900px]:min-h-[400px] min-[900px]:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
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
                <ProjectMedia
                  project={project}
                  sizes="(min-width: 900px) 640px, 100vw"
                  className="aspect-[16/10] min-[900px]:aspect-auto"
                  imageClassName="depth-layer scale-[1.06]"
                />

                <div className="flex flex-col p-[clamp(24px,3.2vw,44px)]">
                  <p className="text-[15px] font-medium text-ink-faint">
                    {project.category}
                    {project.timeframe && <span className="block">{project.timeframe}</span>}
                  </p>

                  <h3 className="display mt-4 text-[clamp(34px,3.6vw,50px)] leading-[0.92]">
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
                  <p className="mt-4 text-[18px] leading-[1.45] text-ink-soft">{project.blurb}</p>

                  <p className="mt-auto flex items-center justify-between gap-4 pt-8 text-[15px] font-semibold">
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
          </li>
        ))}
      </ol>
      <ProjectDialog project={active} onClose={close} />
    </Section>
  );
}
