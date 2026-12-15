import { useEffect, useRef } from 'react';
import { animate, random, stagger } from 'animejs';
import { Icon } from '../components/Icon';
import type { PartSpec } from '../components/Parts';
import { TagList } from '../components/TagList';
import { Zone } from '../components/Zone';
import { experience, type ExperienceItem } from '../data/experience';
import { useOnLive } from '../hooks/useOnLive';
import { onWorldFrame, placeOf } from '../lib/world';

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** When a role started, as a count of months, from its period ("June 2025 – July 2025"). */
function started(period: string) {
  const [month = '', year = '0'] = period.split(/\s[–-]\s/)[0].trim().split(/\s+/);
  return Number(year) * 12 + Math.max(MONTHS.indexOf(month.slice(0, 3).toLowerCase()), 0);
}

/** Oldest first, by start date: the timeline reads left to right and finishes at the current roles. */
const ROLES = [...experience].sort((a, b) => started(a.period) - started(b.period));

const PARTS: PartSpec[] = [
  { kind: 'resistor', x: '18%', y: '14%', size: 120, depth: 0.5, spin: 0.8, tilt: -20 },
  { kind: 'led', x: '44%', y: '8%', size: 34, depth: -0.25, spin: -0.6 },
  { kind: 'capacitor', x: '63%', y: '70%', size: 44, depth: 0.7, spin: 1.2 },
  { kind: 'chip', x: '86%', y: '12%', size: 96, depth: 0.3, spin: -0.5, tilt: 12 },
];

/**
 * The roles as checkpoints along a trace, oldest first, so the journey reads left to right and
 * ends at the current roles. The trace fills in as you travel, with a probe pulse at its leading
 * edge, rising into each card like a square wave. Each card swings round as it passes (lib/world),
 * raises its checkpoint flag, and pops its tools into place.
 */
export function Experience() {
  const timelineRef = useRef<HTMLDivElement>(null);
  const baseRef = useRef<SVGSVGElement>(null);
  const liveRef = useRef<SVGSVGElement>(null);
  const clipRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const probeRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const timeline = timelineRef.current;
    const baseSvg = baseRef.current;
    const liveSvg = liveRef.current;
    const clip = clipRef.current;
    const inner = innerRef.current;
    const probe = probeRef.current;
    if (!timeline || !baseSvg || !liveSvg || !clip || !inner || !probe) return;
    const cards = Array.from(timeline.querySelectorAll<HTMLElement>('.role-card'));
    const PAD = 100;
    let sideways = false;
    let size = { w: 1, h: 1 };
    let place = { x: 0, y: 0 };
    let placed = -1;
    /** Points along the trace, in order, for placing the probe. */
    let samples: { x: number; y: number }[] = [];

    // Route the trace through the cards: along the bottom (sideways) or down the left (stacked)
    const route = () => {
      sideways = document.documentElement.dataset.world === 'world';
      const w = timeline.offsetWidth;
      const h = timeline.offsetHeight;
      size = { w, h };
      placed = -1;
      const points: [number, number][] = [];
      if (sideways) {
        const rail = h + 30;
        points.push([-60, rail]);
        for (const card of cards) {
          const x = card.offsetLeft + 44;
          const bottom = card.offsetTop + card.offsetHeight - 6;
          points.push([x, rail], [x, bottom], [x + 56, bottom], [x + 56, rail]);
        }
        points.push([w + 80, rail]);
      } else {
        const rail = 10;
        points.push([rail, 0]);
        for (const card of cards) {
          const y = card.offsetTop + 36;
          points.push([rail, y], [card.offsetLeft + 6, y], [card.offsetLeft + 6, y + 48], [rail, y + 48]);
        }
        points.push([rail, h]);
      }
      const d = points.map(([x, y], i) => `${i ? 'L' : 'M'} ${x} ${y}`).join(' ');
      // Both layers cover the timeline plus a margin, so the rail can run past its edges
      for (const svg of [baseSvg, liveSvg]) {
        svg.setAttribute('viewBox', `${-PAD} ${-PAD} ${w + 2 * PAD} ${h + 2 * PAD}`);
        svg.style.width = `${w + 2 * PAD}px`;
        svg.style.height = `${h + 2 * PAD}px`;
        svg.querySelector('path')?.setAttribute('d', d);
      }
      samples = [];
      for (let i = 1; i < points.length; i++) {
        const [x0, y0] = points[i - 1];
        const [x1, y1] = points[i];
        const steps = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 6));
        for (let k = 0; k < steps; k++) samples.push({ x: x0 + ((x1 - x0) * k) / steps, y: y0 + ((y1 - y0) * k) / steps });
      }
    };

    const sizeObserver = new ResizeObserver(route);
    sizeObserver.observe(timeline);
    route();

    // The trace fills in as you travel: the clip slides open one way while the trace inside slides
    // the other, so only transforms change (nothing repaints)
    const unsubscribe = onWorldFrame((frame) => {
      if (frame.mode === 'still') {
        clip.style.transform = '';
        inner.style.transform = '';
        probe.style.opacity = '0';
        return;
      }
      if (sideways !== (frame.mode === 'world')) route();
      if (placed !== frame.version) {
        place = placeOf(timeline);
        placed = frame.version;
      }
      const span = sideways ? size.w + 2 * PAD : size.h + 2 * PAD;
      const edge = sideways ? frame.camera.x + frame.width * 0.62 - place.x : frame.camera.y + frame.height * 0.62 - place.y;
      const shown = Math.min(Math.max(edge + PAD, 0), span);
      const hidden = shown - span;
      clip.style.transform = sideways ? `translate3d(${hidden.toFixed(1)}px, 0, 0)` : `translate3d(0, ${hidden.toFixed(1)}px, 0)`;
      inner.style.transform = sideways ? `translate3d(${(-hidden).toFixed(1)}px, 0, 0)` : `translate3d(0, ${(-hidden).toFixed(1)}px, 0)`;

      // The probe rides the trace's leading edge
      const reach = shown - PAD;
      let point = samples[0];
      for (const sample of samples) {
        if ((sideways ? sample.x : sample.y) > reach) break;
        point = sample;
      }
      const moving = shown > 0 && shown < span;
      probe.style.opacity = moving && point ? '1' : '0';
      if (point) probe.style.transform = `translate3d(${point.x.toFixed(1)}px, ${point.y.toFixed(1)}px, 0)`;
    });

    return () => {
      sizeObserver.disconnect();
      unsubscribe();
    };
  }, []);

  return (
    <Zone id="experience" level={1} parts={PARTS}>
      <div ref={timelineRef} className="timeline">
        <div aria-hidden="true" className="timeline-trace">
          <svg ref={baseRef} className="trace-layer">
            <path className="trace-base" />
          </svg>
          <div ref={clipRef} className="trace-clip">
            <div ref={innerRef} className="trace-inner">
              <svg ref={liveRef} className="trace-layer">
                <path className="trace-live" />
              </svg>
            </div>
          </div>
          <span ref={probeRef} className="trace-probe" />
        </div>
        <ol className="timeline-list">
          {ROLES.map((role, i) => (
            <RoleCard key={`${role.company}-${role.period}`} role={role} index={i} />
          ))}
        </ol>
      </div>
    </Zone>
  );
}

function RoleCard({ role, index }: { role: ExperienceItem; index: number }) {
  const ref = useRef<HTMLLIElement>(null);
  const current = role.period.includes('Present');

  // Reaching the card: its tools pop into place
  useOnLive(ref, (el) => {
    animate(el.querySelectorAll('.tags li'), {
      scale: [0.3, 1],
      translateY: [18, 0],
      rotate: () => [random(-30, 30), 0],
      delay: stagger(45, { start: 250 }),
      duration: 700,
      ease: 'outBack(2)',
    });
  });

  return (
    <li ref={ref} data-fx="swing" data-coin={`role-${index}`} className={`role-card panel ${current ? 'is-current' : ''}`}>
      <span aria-hidden="true" className="checkpoint">
        <span className="checkpoint-flag" />
      </span>
      <p className="card-meta">
        {role.period.replace(' – ', ' - ')}
        {current && (
          <span className="inline-flex items-center gap-2 font-semibold text-ch1-soft">
            <span className="status-dot" />
            Current
          </span>
        )}
      </p>
      <h3 className="card-title">{role.title}</h3>
      <p className="card-org">
        <span className="font-semibold text-ch2">{role.company}</span>
        <span className="inline-flex items-center gap-1 text-ink-faint">
          <Icon name="mapPin" size={14} /> {role.location}
        </span>
      </p>

      <ul className="card-list">
        {role.what.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>

      <p className="card-callout">{role.impact}</p>

      <TagList items={role.stack} className="tags card-foot" />
    </li>
  );
}
