import { useRef, type CSSProperties } from 'react';
import { Icon } from '../components/Icon';
import { Section } from '../components/Section';
import { TagList } from '../components/TagList';
import { experience } from '../data/experience';
import { useScrollProgress } from '../hooks/useScrollProgress';

/** A timeline, newest first. The line fills in as you read down it; current roles show a live light. */
export function Experience() {
  const list = useRef<HTMLOListElement>(null);
  useScrollProgress(list);

  return (
    <Section id="experience">
      <ol ref={list} className="relative grid gap-[clamp(48px,6vw,80px)]" style={{ '--progress': 0 } as CSSProperties}>
        {/* The track and its fill, behind the markers */}
        <span aria-hidden="true" className="absolute top-2 bottom-2 left-[7px] w-px bg-rule-strong md:left-[calc(200px+7px)]" />
        <span
          aria-hidden="true"
          className="absolute top-2 bottom-2 left-[6px] w-[3px] origin-top scale-y-(--progress) rounded-full bg-ch1 md:left-[calc(200px+6px)]"
        />

        {experience.map((role) => {
          const current = role.period.includes('Present');
          return (
            <li key={`${role.company}-${role.period}`} data-reveal className="relative grid gap-x-10 pl-10 md:grid-cols-[200px_minmax(0,1fr)] md:pl-0">
              <span
                aria-hidden="true"
                className={`absolute top-[7px] left-0 grid size-[15px] place-items-center rounded-full md:left-[200px] ${
                  current ? 'bg-space ring-2 ring-ch1' : 'bg-space ring-2 ring-ink/30'
                }`}
              >
                {current && <span className="status-dot" />}
              </span>

              <p className="mb-2 text-[15px] leading-[1.5] font-medium text-ink-faint md:mb-0 md:pt-0.5 md:pr-12">
                {role.period.replace(' – ', ' - ')}
                {current && <span className="mt-1 block font-semibold text-ch1-soft">Current</span>}
              </p>

              <div className="max-w-[728px] md:pl-12">
                <h3 className="text-[clamp(24px,2.4vw,32px)] leading-[1.1] font-bold tracking-[-0.025em]">{role.title}</h3>
                <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[16px]">
                  <span className="font-semibold text-ch2">{role.company}</span>
                  <span className="inline-flex items-center gap-1.5 text-ink-faint">
                    <Icon name="mapPin" size={15} /> {role.location}
                  </span>
                </p>

                <ul className="mt-5 grid gap-2 text-[17px] leading-[1.55] text-ink-soft">
                  {role.what.map((point) => (
                    <li key={point} className="relative pl-5 before:absolute before:top-[0.62em] before:left-0 before:size-[6px] before:rounded-[1px] before:bg-ink/35 before:content-['']">
                      {point}
                    </li>
                  ))}
                </ul>

                <p className="mt-5 border-l-[3px] border-ch1 py-0.5 pl-4 text-[17px] leading-[1.5] font-semibold">
                  {role.impact}
                </p>

                <TagList items={role.stack} className="mt-6" />
              </div>
            </li>
          );
        })}
      </ol>
    </Section>
  );
}
