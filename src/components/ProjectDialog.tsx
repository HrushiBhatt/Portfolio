import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Project } from '../data/projects';
import { linkTarget } from '../lib/links';
import { Icon } from './Icon';
import { ProjectMedia } from './ProjectMedia';
import { SocialLogo } from './SocialLogo';
import { TagList } from './TagList';

interface ProjectDialogProps {
  /** The project to show, or null when closed. */
  project: Project | null;
  onClose: () => void;
}

/**
 * The full write-up for one project. A native <dialog>: focus trapping, Esc to close and focus
 * return come for free; `.modal` (global.css) fades it in and back out.
 */
export function ProjectDialog({ project, onClose }: ProjectDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  // The dialog's content only renders in the browser, after a project is chosen
  const reducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Keeps the last project on screen while the dialog fades out
  const [shown, setShown] = useState(project);
  if (project && project !== shown) setShown(project);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (project && !dialog.open) {
      dialog.showModal();
      dialog.scrollTop = 0;
    } else if (!project && dialog.open) {
      dialog.close();
    }
  }, [project]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="project-dialog-title"
      onClose={onClose}
      // A click on the dialog element itself (not its content) is a click on the backdrop
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
      className="modal m-auto max-h-[calc(100dvh-32px)] w-[min(860px,calc(100vw-24px))] max-w-none overflow-y-auto overscroll-contain rounded-[28px] border-0 bg-panel p-0 text-ink shadow-[0_40px_120px_-30px_rgb(12_24_40/0.6)] sm:max-h-[calc(100dvh-64px)]"
    >
      {shown && (
        <article>
          <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-rule bg-panel/90 py-3 pr-3.5 pl-[clamp(20px,4vw,44px)] backdrop-blur-md">
            <p className="text-[15px] font-medium text-ink-faint">{shown.category}</p>
            <button
              type="button"
              onClick={() => ref.current?.close()}
              aria-label="Close project details"
              className="grid size-10 place-items-center rounded-full bg-ink/[0.06] transition-colors duration-200 hover:bg-ink hover:text-space"
            >
              <Icon name="close" size={16} />
            </button>
          </div>

          <ProjectMedia project={shown} sizes="860px" className="aspect-[16/9] sm:aspect-[5/2]" />

          <div className="px-[clamp(20px,4vw,44px)] pt-8 pb-10">
            <h2 id="project-dialog-title" className="display text-[clamp(36px,5vw,56px)] leading-[0.92]">
              {shown.title}
            </h2>
            <p className="mt-4 max-w-[60ch] text-[18px] leading-[1.5] text-ink-soft">{shown.tagline}</p>

            <dl className="mt-7 grid gap-4 border-y border-rule py-5 sm:grid-cols-3 sm:gap-6">
              {[
                ['Role', shown.role],
                ['Team', shown.team],
                ['When', shown.timeframe],
              ]
                .filter((item): item is [string, string] => Boolean(item[1]))
                .map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-[14px] text-ink-faint">{label}</dt>
                    <dd className="mt-0.5 text-[16px] font-semibold">{value}</dd>
                  </div>
                ))}
            </dl>

            <Block title="Overview">
              <p className="max-w-[68ch] text-[17px] leading-[1.6] text-ink-soft">{shown.summary}</p>
            </Block>

            {shown.metrics && (
              <Block title="Results">
                <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {shown.metrics.map((metric) => (
                    <div key={metric.label} className="flex flex-col-reverse justify-end gap-1.5 rounded-2xl bg-space px-4 py-3.5">
                      <dt className="text-[14px] leading-[1.35] text-ink-faint">{metric.label}</dt>
                      <dd className="text-[21px] leading-[1.1] font-bold tracking-[-0.015em]">{metric.value}</dd>
                    </div>
                  ))}
                </dl>
              </Block>
            )}

            <Block title="What I built">
              <ol className="grid">
                {shown.highlights.map((highlight) => (
                  <li key={highlight} className="border-b border-rule py-3.5 text-[17px] leading-[1.6] text-ink-soft first:pt-0 last:border-0">
                    <Highlight text={highlight} />
                  </li>
                ))}
              </ol>
            </Block>

            {shown.sections?.map((section) => (
              <Block key={section.title} title={section.title}>
                {section.paragraphs?.map((paragraph) => (
                  <p key={paragraph} className="text-[17px] leading-[1.6] text-ink-soft">
                    {paragraph}
                  </p>
                ))}
                {section.images?.map((image) => (
                  <figure key={image.alt} className="mb-4">
                    <a href={image.src} target="_blank" rel="noreferrer" className="block cursor-zoom-in">
                      <img
                        src={image.src}
                        width={image.width}
                        height={image.height}
                        alt={image.alt}
                        loading="lazy"
                        decoding="async"
                        className="h-auto w-full rounded-2xl bg-white ring-1 ring-rule"
                      />
                    </a>
                    <figcaption className="mt-2 text-[15px] leading-[1.5] text-ink-faint">{image.caption}</figcaption>
                  </figure>
                ))}
                {section.videos && (
                  <div className="mb-4 grid grid-cols-2 gap-3">
                    {section.videos.map((video) => (
                      <figure key={video.src}>
                        <div className="grid aspect-[2/3] place-items-center overflow-hidden rounded-2xl bg-[#141414]">
                          <video
                            src={video.src}
                            width={video.width}
                            height={video.height}
                            aria-label={video.alt}
                            // Plays like an animated image; still, with controls, for reduced motion
                            autoPlay={!reducedMotion}
                            controls={reducedMotion}
                            muted
                            loop
                            playsInline
                            preload="metadata"
                            className="h-full w-auto max-w-full object-contain"
                          />
                        </div>
                        <figcaption className="mt-2 text-[15px] leading-[1.5] text-ink-faint">{video.caption}</figcaption>
                      </figure>
                    ))}
                  </div>
                )}
                {section.items && <Pointers items={section.items} />}
              </Block>
            ))}

            {shown.challenges && (
              <Block title="Hard problems">
                <Pointers items={shown.challenges} />
              </Block>
            )}

            <Block title="Stack">
              <TagList items={shown.tech} />
            </Block>

            {(shown.githubUrl || shown.links?.length) && (
              <div className="mt-10 flex flex-wrap gap-2">
                {shown.githubUrl && (
                  <LinkButton href={shown.githubUrl}>
                    <SocialLogo name="github" size={14} /> GitHub
                  </LinkButton>
                )}
                {shown.links?.map((link) => (
                  <LinkButton key={link.url} href={link.url}>
                    {link.label}
                  </LinkButton>
                ))}
              </div>
            )}
          </div>
        </article>
      )}
    </dialog>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10 grid gap-4">
      <h3 className="text-[22px] font-bold tracking-[-0.015em]">{title}</h3>
      {children}
    </section>
  );
}

function Pointers({ items }: { items: string[] }) {
  return (
    <ul className="grid gap-3 text-[17px] leading-[1.6] text-ink-soft">
      {items.map((item) => (
        <li key={item} className="relative pl-5 before:absolute before:top-[0.62em] before:left-0 before:size-[6px] before:rounded-[1px] before:bg-ch1 before:content-['']">
          <Highlight text={item} />
        </li>
      ))}
    </ul>
  );
}

function LinkButton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      {...linkTarget(href)}
      className="group inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[15px] font-semibold text-space transition-colors duration-200 hover:bg-ch2"
    >
      {children}
      <Icon
        name="arrowUpRight"
        size={14}
        className="transition-[translate] duration-200 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
      />
    </a>
  );
}

/** Write-up points often open with a short name and a colon ("Timer engine: ..."); set that name in bold. */
function Highlight({ text }: { text: string }) {
  const match = /^([^:]{2,48}): (.+)$/s.exec(text);
  if (!match) return <>{text}</>;
  return (
    <>
      <strong className="font-semibold text-ink">{match[1]}.</strong> {match[2][0].toUpperCase() + match[2].slice(1)}
    </>
  );
}
