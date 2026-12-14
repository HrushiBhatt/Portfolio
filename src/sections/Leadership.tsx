import { Section } from '../components/Section';
import { leadership } from '../data/leadership';
import { revealDelay } from '../hooks/useReveal';

/** Each role beside its organisation's logo, kept to a couple of lines. */
export function Leadership() {
  return (
    <Section id="leadership" lede="Outside the classroom.">
      <ul className="grid gap-x-[clamp(32px,5vw,80px)] gap-y-12 md:grid-cols-2">
        {leadership.map((item, i) => (
          <li key={item.org} data-reveal style={revealDelay(i * 100)} className="flex items-start gap-5">
            <img
              src={item.logo}
              alt={`${item.org} logo`}
              width={88}
              height={88}
              loading="lazy"
              decoding="async"
              className="size-[72px] shrink-0 rounded-2xl bg-white object-contain p-1.5 ring-1 ring-rule sm:size-[88px]"
            />
            <div className="min-w-0">
              <p className="text-[15px] text-ink-faint">{item.period}</p>
              <h3 className="mt-1 text-[clamp(22px,2.2vw,28px)] leading-[1.1] font-bold tracking-[-0.02em]">{item.title}</h3>
              <p className="mt-1.5 text-[16px] font-semibold text-ch2">{item.org}</p>
              <ul className="mt-4 grid gap-2 text-[17px] leading-[1.55] text-ink-soft">
                {item.bullets.map((bullet) => (
                  <li key={bullet} className="relative pl-5 before:absolute before:top-[0.62em] before:left-0 before:size-[6px] before:rounded-[1px] before:bg-ink/35 before:content-['']">
                    {bullet}
                  </li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}
