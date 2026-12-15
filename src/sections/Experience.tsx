import { useEffect, useRef } from 'react';
import { animate, random, stagger } from 'animejs';
import { Icon } from '../components/Icon';
import type { PartSpec } from '../components/Parts';
import { TagList } from '../components/TagList';
import { Zone } from '../components/Zone';
import { experience, type ExperienceItem } from '../data/experience';
import { useOnLive } from '../hooks/useOnLive';
import { onWorldFrame } from '../lib/world';

const PARTS: PartSpec[] = [
  { kind: 'resistor', x: '18%', y: '14%', size: 120, depth: 0.5, spin: 0.8, tilt: -20 },
  { kind: 'led', x: '44%', y: '8%', size: 34, depth: -0.25, spin: -0.6 },
  { kind: 'capacitor', x: '63%', y: '70%', size: 44, depth: 0.7, spin: 1.2 },
  { kind: 'chip', x: '86%', y: '12%', size: 96, depth: 0.3, spin: -0.5, tilt: 12 },
];

/**
 * The roles as checkpoints along a trace, newest first. The trace draws itself as you travel and a
 * probe pulse runs along it; it rises into each card like a square wave. Each card swings round as
 * it passes (lib/world), raises its checkpoint flag, and pops its tools into place.
 */
export function Experience() {
  const timelineRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const baseRef = useRef<SVGPathElement>(null);
  const liveRef = useRef<SVGPathElement>(null);
  const probeRef = useRef<SVGCircleElement>(null);

  useEffect(() => {
    const timeline = timelineRef.current;
    const svg = svgRef.current;
    const base = baseRef.current;
    const live = liveRef.current;
    const probe = probeRef.current;
    if (!timeline || !svg || !base || !live || !probe) return;
    const cards = Array.from(timeline.querySelectorAll<HTMLElement>('.role-card'));
    let sideways = false;
    let length = 0;

    // Route the trace through the cards: along the bottom (sideways) or down the left (stacked)
    const route = () => {
      sideways = document.documentElement.dataset.world === 'world';
      const w = timeline.offsetWidth;
      const h = timeline.offsetHeight;
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      let d: string;
      if (sideways) {
        const rail = h + 30;
        d = `M -60 ${rail}`;
        for (const card of cards) {
          const x = card.offsetLeft + 44;
          const bottom = card.offsetTop + card.offsetHeight - 6;
          d += ` L ${x} ${rail} L ${x} ${bottom} L ${x + 56} ${bottom} L ${x + 56} ${rail}`;
        }
        d += ` L ${w + 80} ${rail}`;
      } else {
        const rail = 10;
        d = `M ${rail} 0`;
        for (const card of cards) {
          const y = card.offsetTop + 36;
          d += ` L ${rail} ${y} L ${card.offsetLeft + 6} ${y} L ${card.offsetLeft + 6} ${y + 48} L ${rail} ${y + 48}`;
        }
        d += ` L ${rail} ${h}`;
      }
      base.setAttribute('d', d);
      live.setAttribute('d', d);
      length = live.getTotalLength();
    };

    const sizeObserver = new ResizeObserver(route);
    sizeObserver.observe(timeline);
    route();

    const unsubscribe = onWorldFrame((frame) => {
      if (frame.mode === 'still') {
        live.style.strokeDashoffset = '0';
        probe.style.opacity = '0';
        return;
      }
      if (sideways !== (frame.mode === 'world')) route();
      const rect = timeline.getBoundingClientRect();
      const p = sideways
        ? (frame.width * 0.62 - rect.left) / Math.max(rect.width, 1)
        : (frame.height * 0.62 - rect.top) / Math.max(rect.height, 1);
      const k = Math.min(Math.max(p, 0), 1);
      live.style.strokeDashoffset = String(1 - k);
      const point = live.getPointAtLength(k * length);
      probe.setAttribute('cx', point.x.toFixed(1));
      probe.setAttribute('cy', point.y.toFixed(1));
      probe.style.opacity = k > 0 && k < 1 ? '1' : '0';
    });

    return () => {
      sizeObserver.disconnect();
      unsubscribe();
    };
  }, []);

  return (
    <Zone id="experience" level={1} parts={PARTS}>
      <div ref={timelineRef} className="timeline">
        <svg ref={svgRef} aria-hidden="true" className="timeline-trace">
          <path ref={baseRef} className="trace-base" />
          <path ref={liveRef} pathLength={1} className="trace-live" />
          <circle ref={probeRef} r="7" className="trace-probe" />
        </svg>
        <ol className="timeline-list">
          {experience.map((role, i) => (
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
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[13px] text-ink-faint">
        {role.period.replace(' – ', ' - ')}
        {current && (
          <span className="inline-flex items-center gap-2 font-semibold text-ch1-soft">
            <span className="status-dot" />
            Current
          </span>
        )}
      </p>
      <h3 className="mt-3 text-[clamp(21px,1.9vw,27px)] leading-[1.12] font-bold tracking-[-0.02em]">{role.title}</h3>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px]">
        <span className="font-semibold text-ch2">{role.company}</span>
        <span className="inline-flex items-center gap-1 text-ink-faint">
          <Icon name="mapPin" size={14} /> {role.location}
        </span>
      </p>

      <ul className="mt-4 grid gap-1.5 text-[15px] leading-[1.5] text-ink-soft">
        {role.what.map((point) => (
          <li key={point} className="relative pl-4 before:absolute before:top-[0.6em] before:left-0 before:size-[5px] before:rounded-[1px] before:bg-ink/35 before:content-['']">
            {point}
          </li>
        ))}
      </ul>

      <p className="mt-4 border-l-[3px] border-ch1 py-0.5 pl-3.5 text-[15px] leading-[1.45] font-semibold">{role.impact}</p>

      <TagList items={role.stack} className="tags mt-4" />
    </li>
  );
}
