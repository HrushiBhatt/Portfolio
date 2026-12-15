import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { animate, random, stagger } from 'animejs';
import { Icon } from '../components/Icon';
import { ObjectiveDialog } from '../components/ObjectiveDialog';
import type { PartSpec } from '../components/Parts';
import { TagList } from '../components/TagList';
import { Tilt } from '../components/Tilt';
import { Zone } from '../components/Zone';
import { profile, skills } from '../data/profile';
import { useOnLive } from '../hooks/useOnLive';
import { imgProps } from '../lib/picture';
import headshot from '../assets/images/headshot.jpg?responsive';
import isuLogo from '../assets/images/isu-logo.png?responsive';

const PARTS: PartSpec[] = [
  { kind: 'golf', x: '14%', y: '72%', size: 46, depth: 0.55, spin: 1.4 },
  { kind: 'disc', x: '36%', y: '6%', size: 92, depth: -0.35, spin: 0.6, tilt: -12 },
  { kind: 'chip', x: '58%', y: '78%', size: 84, depth: 0.4, spin: -0.4 },
  { kind: 'led', x: '79%', y: '9%', size: 30, depth: 0.7, spin: 0.9 },
  { kind: 'resistor', x: '94%', y: '64%', size: 104, depth: -0.2, spin: -0.7, tilt: 30 },
];

/**
 * Who Hrushi is, as a run of panels: a player card with the portrait, the profile's facts, the
 * career objective (each statement opens in full), and the toolbox, whose tools pop into place
 * when you reach it.
 */
export function About() {
  const { education } = profile;
  const [objective, setObjective] = useState<number | null>(null);
  const toolboxRef = useRef<HTMLDivElement>(null);

  useOnLive(toolboxRef, (el) => {
    animate(el.querySelectorAll('.tags li'), {
      scale: [0.2, 1],
      translateY: [24, 0],
      rotate: () => [random(-40, 40), 0],
      delay: stagger(18, { start: 200 }),
      duration: 650,
      ease: 'outBack(2.2)',
    });
  });

  const facts: { label: string; value: ReactNode }[] = [
    {
      label: 'Education',
      value: (
        <span className="flex items-center gap-3">
          <img {...imgProps(isuLogo, '30px')} alt="" loading="lazy" className="h-auto w-[30px] shrink-0" />
          <span>
            <strong className="block font-semibold">{education.degree}</strong>
            <span className="text-ink-faint">
              {education.school}, {education.location}. Graduating {education.graduation}.
            </span>
          </span>
        </span>
      ),
    },
    { label: 'Focus', value: profile.focus.join(', ') },
    { label: 'Seeking', value: profile.seeking },
    { label: 'Off the clock', value: profile.interests.split(' | ').join(', ') },
  ];

  return (
    <Zone id="about" level={3} parts={PARTS}>
      <figure data-fx="swing" data-coin="about-card" className="player-card">
        <Tilt max={9} className="overflow-hidden rounded-[26px]">
          <img
            {...imgProps(headshot, '(min-width: 1024px) 360px, 90vw')}
            alt={`Portrait of ${profile.name}`}
            loading="lazy"
            className="depth-layer aspect-[4/5] w-full scale-[1.08] object-cover object-[50%_30%]"
          />
          <figcaption className="player-plate">
            <span className="display block text-[30px] leading-[0.9]">{profile.name}</span>
            <span className="mt-1 block font-mono text-[12px] tracking-[0.08em] text-ch1">{profile.role.toUpperCase()}</span>
          </figcaption>
        </Tilt>
      </figure>

      <div data-fx="swing" data-coin="about-facts" className="panel about-facts">
        <p className="text-[clamp(21px,1.8vw,27px)] leading-[1.25] font-semibold tracking-[-0.02em]">{profile.summary}.</p>
        <dl className="mt-6 border-t border-ink/10">
          {facts.map((fact) => (
            <div key={fact.label} className="grid gap-1 border-b border-ink/10 py-3 sm:grid-cols-[118px_minmax(0,1fr)] sm:gap-5">
              <dt className="text-[14px] text-ink-faint">{fact.label}</dt>
              <dd className="text-[15px] leading-[1.5]">{fact.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div data-fx="rise" data-side="-1" className="about-quests">
        <h3 className="text-[22px] font-bold">Career objective</h3>
        {profile.objective.map((part, i) => (
          <button
            key={part.label}
            type="button"
            onClick={() => setObjective(i)}
            aria-haspopup="dialog"
            className="quest-card group"
            style={{ '--i': i } as CSSProperties}
          >
            <span className="font-mono text-[12px] tracking-[0.08em] text-ch1">QUEST {String(i + 1).padStart(2, '0')}</span>
            <span className="mt-1 flex items-center justify-between gap-4">
              <span className="text-[20px] font-bold">{part.label}</span>
              <Icon name="arrowRight" size={18} className="text-ink-faint transition-[translate,color] duration-300 ease-out group-hover:translate-x-1 group-hover:text-ch1" />
            </span>
            {part.teaser && <span className="mt-1 block text-[14px] leading-[1.45] text-ink-soft">{part.teaser}</span>}
          </button>
        ))}
      </div>

      <div ref={toolboxRef} data-fx="swing" data-coin="about-toolbox" className="panel toolbox">
        <h3 className="display text-[clamp(34px,3vw,46px)] leading-[0.95]">Toolbox</h3>
        <ul className="toolbox-grid">
          {skills.map((group) => (
            <li key={group.label}>
              <p className="mb-2.5 flex items-center gap-2 text-[15px] font-semibold">
                <Icon name={group.icon} size={16} className="text-ch2" />
                {group.label}
              </p>
              <TagList items={group.items} className="tags" />
            </li>
          ))}
        </ul>
      </div>

      <ObjectiveDialog index={objective} onSelect={setObjective} onClose={() => setObjective(null)} />
    </Zone>
  );
}
