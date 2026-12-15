import type { CSSProperties, ReactNode } from 'react';

/**
 * Hardware (and a few of Hrushi's interests) floating in the world: resistors, capacitors, LEDs,
 * chips, a frisbee, a controller. Each drifts at its own depth and spins as the world passes
 * (`data-fx="drift"`, lib/world). Purely decorative.
 */
export type PartKind = 'resistor' | 'capacitor' | 'led' | 'chip' | 'diode' | 'crystal' | 'disc' | 'controller' | 'golf';

const ART: Record<PartKind, { box: string; body: ReactNode }> = {
  resistor: {
    box: '0 0 120 40',
    body: (
      <>
        <path d="M0 20h26M94 20h26" stroke="#c9c9d1" strokeWidth="4" strokeLinecap="round" />
        <rect x="24" y="8" width="72" height="24" rx="12" fill="#efd3a4" />
        <rect x="38" y="8" width="7" height="24" fill="#ff5d73" />
        <rect x="52" y="8" width="7" height="24" fill="#8f7bb3" />
        <rect x="66" y="8" width="7" height="24" fill="#2a2a30" />
        <rect x="82" y="8" width="5" height="24" fill="#ffcf5a" />
      </>
    ),
  },
  capacitor: {
    box: '0 0 50 90',
    body: (
      <>
        <path d="M17 64v26M33 64v22" stroke="#c9c9d1" strokeWidth="4" strokeLinecap="round" />
        <rect x="6" y="4" width="38" height="62" rx="8" fill="#3a1a63" />
        <rect x="32" y="4" width="8" height="62" fill="#8f7bb3" />
        <rect x="6" y="4" width="38" height="8" rx="4" fill="#d7d9de" />
      </>
    ),
  },
  led: {
    box: '0 0 40 80',
    body: (
      <>
        <path d="M14 52v28M26 52v22" stroke="#c9c9d1" strokeWidth="4" strokeLinecap="round" />
        <path d="M6 22a14 14 0 0 1 28 0v28H6z" fill="#6ff0d0" />
        <rect x="3" y="46" width="34" height="8" rx="2" fill="#6ff0d0" />
        <path d="M12 16a8 8 0 0 1 8-6" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" opacity=".7" />
      </>
    ),
  },
  chip: {
    box: '0 0 100 64',
    body: (
      <>
        {Array.from({ length: 7 }, (_, i) => (
          <g key={i} fill="#d7d9de">
            <rect x={14 + i * 11} y="0" width="5" height="10" />
            <rect x={14 + i * 11} y="54" width="5" height="10" />
          </g>
        ))}
        <rect x="6" y="8" width="88" height="48" rx="4" fill="#17171a" />
        <circle cx="16" cy="18" r="4" fill="#3a3a42" />
        <rect x="30" y="27" width="40" height="4" rx="2" fill="#ffcf5a" opacity=".8" />
        <rect x="30" y="35" width="26" height="3" rx="1.5" fill="#86868f" />
      </>
    ),
  },
  diode: {
    box: '0 0 100 30',
    body: (
      <>
        <path d="M0 15h28M72 15h28" stroke="#c9c9d1" strokeWidth="4" strokeLinecap="round" />
        <rect x="26" y="5" width="48" height="20" rx="10" fill="#ff5d73" />
        <rect x="60" y="5" width="7" height="20" fill="#f4f4f5" />
      </>
    ),
  },
  crystal: {
    box: '0 0 80 60',
    body: (
      <>
        <path d="M28 44v16M52 44v16" stroke="#c9c9d1" strokeWidth="4" strokeLinecap="round" />
        <rect x="4" y="4" width="72" height="42" rx="21" fill="#d7d9de" />
        <rect x="12" y="12" width="56" height="26" rx="13" fill="none" stroke="#a4a6ad" strokeWidth="3" />
      </>
    ),
  },
  disc: {
    box: '0 0 100 44',
    body: (
      <>
        <ellipse cx="50" cy="26" rx="48" ry="17" fill="#c8c8d0" />
        <ellipse cx="50" cy="20" rx="48" ry="17" fill="#f4f4f5" />
        <ellipse cx="50" cy="20" rx="26" ry="8" fill="none" stroke="#6ff0d0" strokeWidth="4" />
      </>
    ),
  },
  controller: {
    box: '0 0 120 70',
    body: (
      <>
        <path d="M30 8h60c16 0 26 14 28 34 2 18-10 26-20 18L84 48H36L22 60C12 68 0 60 2 42 4 22 14 8 30 8z" fill="#3a1a63" />
        <path d="M28 26h8v-8h8v8h8v8h-8v8h-8v-8h-8z" fill="#f4f4f5" />
        <circle cx="84" cy="24" r="6" fill="#ff5d73" />
        <circle cx="96" cy="34" r="6" fill="#ffcf5a" />
      </>
    ),
  },
  golf: {
    box: '0 0 60 60',
    body: (
      <>
        <circle cx="30" cy="30" r="27" fill="#f6f6f6" />
        {[
          [20, 18],
          [32, 14],
          [42, 22],
          [16, 30],
          [28, 28],
          [40, 34],
          [22, 42],
          [34, 44],
        ].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="2.6" fill="#d2d2d8" />
        ))}
      </>
    ),
  },
};

export interface PartSpec {
  kind: PartKind;
  /** Position in the zone, as CSS lengths (percentages of the zone). */
  x: string;
  y: string;
  /** Width in CSS pixels. */
  size: number;
  /** Parallax: positive drifts ahead of the world, negative lags behind it. */
  depth: number;
  /** Spin with travel: 1 is a half turn across the screen; negative spins the other way. */
  spin?: number;
  /** Starting angle, degrees. */
  tilt?: number;
}

export function Parts({ items }: { items: PartSpec[] }) {
  return (
    <div aria-hidden="true" className="parts">
      {items.map((part, i) => {
        const art = ART[part.kind];
        return (
          <span
            key={i}
            data-fx="drift"
            data-depth={part.depth}
            data-spin={part.spin ?? 1}
            className={`part part-${part.kind}`}
            style={{ left: part.x, top: part.y, width: part.size } as CSSProperties}
          >
            <svg viewBox={art.box} style={{ rotate: `${part.tilt ?? 0}deg` }}>
              {art.body}
            </svg>
          </span>
        );
      })}
    </div>
  );
}
