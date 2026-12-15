import { useEffect, useRef, type ReactNode } from 'react';
import { animate, random, scrambleText, splitText, stagger } from 'animejs';
import { SECTIONS, type SectionId } from '../lib/sections';
import { Parts, type PartSpec } from './Parts';

interface ZoneProps {
  id: SectionId;
  /** Shown as WORLD 1-n above the heading. */
  level: number;
  /** One plain sentence under the heading, when the section needs a word of direction. */
  lede?: ReactNode;
  /** Floating hardware for this zone. */
  parts?: PartSpec[];
  /** Heading text, when it isn't the section's name. */
  title?: string;
  /** Content after the row, e.g. a footer. */
  after?: ReactNode;
  /** Which way the camera travels through it on large screens (lib/world): sideways, climbing or descending. */
  axis?: 'x' | 'up' | 'down';
  /** A descending section that comes all the way back down to the ground. */
  land?: boolean;
  children: ReactNode;
  className?: string;
}

const LED_COLS = 14;
const LED_ROWS = 4;

/**
 * A section of the world (lib/world): its intro, then its content in a row, or a column for
 * sections the camera climbs or descends through (stacked on smaller screens). The intro plays the first time you reach it: the level label decodes out of block
 * characters, the heading's letters fall into place and bounce, and an LED matrix ripples out from
 * its centre (all anime.js).
 */
export function Zone({ id, level, lede, parts, title, after, axis = 'x', land, children, className = '' }: ZoneProps) {
  const label = title ?? SECTIONS.find((s) => s.id === id)?.label ?? '';
  const introRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const intro = introRef.current;
    if (!intro || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const title = intro.querySelector<HTMLElement>('[data-title]');
    const tag = intro.querySelector<HTMLElement>('[data-tag]');
    const dots = intro.querySelectorAll<HTMLElement>('.led');
    if (!title || !tag) return;

    // The letters wait above, out of sight, until the intro is reached
    const split = splitText(title, { chars: true });
    split.chars.forEach((char) => {
      char.style.display = 'inline-block';
      char.style.opacity = '0';
    });

    const play = () => {
      animate(split.chars, {
        opacity: [0, 1],
        translateY: ['-160%', '0%'],
        rotate: () => [random(-40, 40), 0],
        duration: 1100,
        delay: stagger(55, { start: 150 }),
        ease: 'outBounce',
      });
      animate(tag, { innerHTML: scrambleText({ chars: 'shades', cursor: '█' }), duration: 900 });
      animate(dots, {
        scale: [{ to: 2.1, duration: 240 }, { to: 1, duration: 600 }],
        backgroundColor: [{ to: '#ffcf5a', duration: 240 }, { to: '#6ff0d0', duration: 600 }],
        delay: stagger(28, { grid: [LED_COLS, LED_ROWS], from: 'center' }),
        ease: 'outQuad',
      });
    };
    intro.addEventListener('world:live', play, { once: true });
    return () => {
      intro.removeEventListener('world:live', play);
      split.revert();
    };
  }, []);

  return (
    <section
      id={id}
      data-zone
      data-axis={axis === 'x' ? undefined : axis}
      data-land={land || undefined}
      aria-labelledby={`${id}-title`}
      className={`zone zone-${id} ${className}`}
    >
      {parts && <Parts items={parts} />}
      <div className="zone-row">
        <header ref={introRef} data-fx="float" data-depth="0.25" data-live="0.48" data-side={axis === 'x' ? undefined : -1} className="zone-intro">
          <span aria-hidden="true" className="led-matrix">
            {Array.from({ length: LED_COLS * LED_ROWS }, (_, i) => (
              <span key={i} className="led" />
            ))}
          </span>
          <p data-tag className="zone-tag">
            WORLD 1-{level}
          </p>
          <h2 id={`${id}-title`} data-title className="zone-title display">
            {label}
          </h2>
          {lede && <p className="zone-lede">{lede}</p>}
        </header>
        {children}
      </div>
      {after}
    </section>
  );
}
