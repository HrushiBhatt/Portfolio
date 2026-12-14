import { useState, type ReactNode } from 'react';
import { Icon } from '../components/Icon';
import { ObjectiveDialog } from '../components/ObjectiveDialog';
import { Section } from '../components/Section';
import { TagList } from '../components/TagList';
import { Tilt } from '../components/Tilt';
import { profile, skills } from '../data/profile';
import { revealDelay } from '../hooks/useReveal';
import { imgProps } from '../lib/picture';
import headshot from '../assets/images/headshot.jpg?responsive';
import isuLogo from '../assets/images/isu-logo.png?responsive';

export function About() {
  const { education } = profile;
  // Which career objective statement is open, if any
  const [objective, setObjective] = useState<number | null>(null);

  const facts: { label: string; value: ReactNode }[] = [
    {
      label: 'Education',
      value: (
        <span className="flex items-center gap-3.5">
          <img {...imgProps(isuLogo, '34px')} alt="" loading="lazy" className="h-auto w-[34px] shrink-0" />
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
    <Section id="about">
      <div className="grid gap-x-[clamp(40px,6vw,96px)] gap-y-12 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <figure data-reveal className="max-w-[420px]">
          <Tilt max={8} className="overflow-hidden rounded-[28px]">
            <img
              {...imgProps(headshot, '(min-width: 768px) 420px, 90vw')}
              alt={`Portrait of ${profile.name}`}
              loading="lazy"
              className="depth-layer aspect-[4/5] w-full scale-[1.08] object-cover object-[50%_30%]"
            />
          </Tilt>
        </figure>

        <div>
          <p data-reveal className="text-[clamp(26px,2.7vw,38px)] leading-[1.2] font-semibold tracking-[-0.02em]">
            {profile.summary}.
          </p>

          <dl data-reveal className="mt-10 border-t border-rule">
            {facts.map((fact) => (
              <div key={fact.label} className="grid gap-1 border-b border-rule py-4 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-6">
                <dt className="text-[15px] text-ink-faint">{fact.label}</dt>
                <dd className="text-[17px] leading-[1.5]">{fact.value}</dd>
              </div>
            ))}
          </dl>

          <h3 data-reveal className="mt-12 text-[22px] font-bold">
            Career objective
          </h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {profile.objective.map((part, i) => (
              <button
                key={part.label}
                type="button"
                onClick={() => setObjective(i)}
                aria-haspopup="dialog"
                data-reveal
                style={revealDelay(i * 80)}
                className="group flex items-start gap-4 rounded-[20px] bg-panel p-5 text-left ring-1 ring-rule transition-[box-shadow,translate] duration-300 ease-out hover:-translate-y-0.5 hover:ring-ink/40"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[18px] font-bold">{part.label}</span>
                  <span className="mt-1 block text-[15px] leading-[1.45] text-ink-soft">{part.teaser}</span>
                </span>
                <Icon
                  name="arrowRight"
                  size={18}
                  className="mt-1 text-ink-faint transition-[translate,color] duration-300 ease-out group-hover:translate-x-1 group-hover:text-ch1"
                />
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-[clamp(72px,9vw,120px)]">
        <h3 data-reveal className="display text-[clamp(36px,4vw,56px)] leading-[0.95]">
          Toolbox
        </h3>
        <ul className="mt-8 grid gap-x-10 gap-y-8 border-t border-rule-strong pt-8 sm:grid-cols-2 lg:grid-cols-3">
          {skills.map((group, i) => (
            <li key={group.label} data-reveal style={revealDelay((i % 3) * 80)}>
              <p className="mb-3 flex items-center gap-2.5 text-[17px] font-semibold">
                <Icon name={group.icon} size={18} className="text-ch2" />
                {group.label}
              </p>
              <TagList items={group.items} />
            </li>
          ))}
        </ul>
      </div>

      <ObjectiveDialog index={objective} onSelect={setObjective} onClose={() => setObjective(null)} />
    </Section>
  );
}
