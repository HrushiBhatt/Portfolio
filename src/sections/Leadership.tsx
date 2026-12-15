import { useEffect, useRef, useState } from 'react';
import { animate, createDraggable } from 'animejs';
import type { PartSpec } from '../components/Parts';
import { Zone } from '../components/Zone';
import { leadership, type LeadershipItem } from '../data/leadership';
import { useOnLive } from '../hooks/useOnLive';

const PARTS: PartSpec[] = [
  { kind: 'disc', x: '22%', y: '8%', size: 84, depth: 0.6, spin: 1.2, tilt: 10 },
  { kind: 'capacitor', x: '52%', y: '76%', size: 40, depth: -0.3, spin: -1 },
  { kind: 'resistor', x: '74%', y: '10%', size: 110, depth: 0.4, spin: 0.6, tilt: -24 },
];

/**
 * Leadership: each role's logo spins round like an unlocked badge when you reach it. Beside them, a
 * field where the frisbee can be picked up and thrown (anime.js draggable): it flies on, spinning,
 * and bounces off the field's edges.
 */
export function Leadership() {
  return (
    <Zone id="leadership" level={4} lede="Outside the classroom." parts={PARTS}>
      {leadership.map((item, i) => (
        <LeadershipCard key={item.org} item={item} index={i} />
      ))}
      <ThrowField />
    </Zone>
  );
}

function LeadershipCard({ item, index }: { item: LeadershipItem; index: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useOnLive(ref, (el) => {
    animate(el.querySelectorAll('.badge'), { rotateY: [0, 360], scale: [{ to: 1.18, duration: 350 }, { to: 1, duration: 650 }], duration: 1000, ease: 'outBack' });
  });

  return (
    <div ref={ref} data-fx="swing" data-coin={`lead-${index}`} className="panel lead-card">
      <span className="badge">
        <img src={item.logo} alt={`${item.org} logo`} width={88} height={88} loading="lazy" decoding="async" className="size-full object-contain" />
      </span>
      <p className="mt-5 font-mono text-[13px] text-ink-faint">{item.period}</p>
      <h3 className="mt-2 text-[clamp(22px,2vw,28px)] leading-[1.1] font-bold tracking-[-0.02em]">{item.title}</h3>
      <p className="mt-1.5 text-[15px] font-semibold text-ch2">{item.org}</p>
      <ul className="mt-4 grid gap-1.5 text-[15px] leading-[1.5] text-ink-soft">
        {item.bullets.map((bullet) => (
          <li key={bullet} className="relative pl-4 before:absolute before:top-[0.6em] before:left-0 before:size-[5px] before:rounded-[1px] before:bg-ink/35 before:content-['']">
            {bullet}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A small pitch with a frisbee to throw. Counts the throws. */
function ThrowField() {
  const fieldRef = useRef<HTMLDivElement>(null);
  const discRef = useRef<HTMLButtonElement>(null);
  const bodyRef = useRef<HTMLSpanElement>(null);
  const [throws, setThrows] = useState(0);

  useEffect(() => {
    const field = fieldRef.current;
    const disc = discRef.current;
    if (!field || !disc) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let spin = 0;
    let lastX = 0;
    const draggable = createDraggable(disc, {
      container: field,
      containerPadding: 6,
      releaseContainerFriction: 0.6,
      releaseStiffness: still ? 400 : 40,
      releaseDamping: 14,
      velocityMultiplier: 1.6,
      cursor: { onHover: 'grab', onGrab: 'grabbing' },
      onUpdate: (d) => {
        // The faster it travels, the faster it spins
        spin += (d.x - lastX) * 2.4;
        lastX = d.x;
        if (bodyRef.current) bodyRef.current.style.rotate = `${spin.toFixed(1)}deg`;
      },
      onRelease: (d) => {
        if (d.velocity > 0.5) setThrows((t) => t + 1);
      },
    });
    return () => {
      draggable.revert();
    };
  }, []);

  // Keyboard: a throw across the field and back
  const toss = () => {
    const field = fieldRef.current;
    const body = bodyRef.current;
    if (!field || !body) return;
    setThrows((t) => t + 1);
    const across = Math.max(field.clientWidth - body.offsetWidth - 24, 0);
    animate(body, {
      x: [{ to: across, duration: 700 }, { to: 0, duration: 900 }],
      y: [{ to: -50, duration: 350 }, { to: 0, duration: 350 }, { to: -24, duration: 450 }, { to: 0, duration: 450 }],
      rotate: [0, 1440],
      ease: 'inOutSine',
    });
  };

  return (
    <div data-fx="rise" data-side="1" className="panel throw-field">
      <p className="font-mono text-[12px] tracking-[0.08em] text-ch1">MINI-GAME</p>
      <h3 className="mt-1 text-[22px] font-bold">Throw the disc</h3>
      <p className="mt-1 text-[14px] text-ink-soft">Drag it and let go. {throws > 0 && <span className="text-ch1-soft">Throws: {throws}</span>}</p>
      <div ref={fieldRef} className="field">
        <span aria-hidden="true" className="field-line left-[18%]" />
        <span aria-hidden="true" className="field-line right-[18%]" />
        <button ref={discRef} type="button" className="disc" aria-label="Throw the frisbee" onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), toss())}>
          {/* Seen from above: the decal shows the spin */}
          <span ref={bodyRef} className="disc-body">
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <circle cx="50" cy="50" r="47" fill="#f4f4f5" />
              <circle cx="50" cy="50" r="47" fill="none" stroke="#c8c8d0" strokeWidth="4" />
              <circle cx="50" cy="50" r="30" fill="none" stroke="#6ff0d0" strokeWidth="5" />
              <path d="M50 22a28 28 0 0 1 24 14" stroke="#ff5d73" strokeWidth="6" strokeLinecap="round" fill="none" />
              <circle cx="50" cy="50" r="6" fill="#ffcf5a" />
            </svg>
          </span>
        </button>
      </div>
    </div>
  );
}
