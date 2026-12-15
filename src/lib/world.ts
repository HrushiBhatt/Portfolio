/**
 * The world engine: turns the page into one pixel world that the camera travels through.
 *
 * On large screens with motion allowed ("world" mode), the sections are laid out on a 2D track and
 * scrolling moves a camera along a path through them. Most sections run sideways; a section can
 * instead climb (`data-axis="up"`) or descend (`data-axis="down"`), and a descending section marked
 * `data-land` is made tall enough to come back down to the ground. The camera's turns are rounded,
 * wheel steps glide, and jumps from the nav travel along the path over about a second.
 *
 * Smaller screens ("stack" mode) keep the sections stacked and scroll normally. With reduced
 * motion ("still" mode), nothing moves on its own.
 *
 * Every element marked `data-fx` is animated by its distance from the middle of the screen, along
 * its section's direction of travel, and pulled across it toward its side (`data-side`, or
 * alternating): sideways, cards arc in from above and below; climbing or descending, they slide in
 * from the left and right. An element gets `.is-live` near the middle, and on its first visit it
 * fires a `world:live` event (and pays out its coin, if it carries `data-coin`).
 *
 * Listeners (the landscape, the nav, the sections) get a frame on every move. Nothing here reads
 * layout while moving: positions are measured once, and again when sizes change.
 */
import { collectCoin } from './coins';

export type WorldMode = 'world' | 'stack' | 'still';
export type Axis = 'x' | 'up' | 'down';

/** Matches the `world` layout in global.css. */
export const WORLD_QUERY = '(min-width: 1024px) and (min-height: 680px) and (prefers-reduced-motion: no-preference)';

export interface ZoneInfo {
  id: string;
  axis: Axis;
  /** The section's box on the track (world mode) or the page (stack mode). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Distance along the path where the camera reaches the section, and where it leaves. */
  s0: number;
  s1: number;
  /** How high the camera is when it arrives, in CSS pixels above the ground. */
  entryAltitude: number;
}

export interface Segment {
  s0: number;
  s1: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  axis: Axis;
}

export interface WorldFrame {
  mode: WorldMode;
  /** How far along the path the camera has travelled, in CSS pixels. */
  travel: number;
  /** The path's whole length. */
  length: number;
  /** The camera: the screen's top-left corner on the track (world mode) or the page (stack mode). */
  camera: { x: number; y: number };
  /** How far above the ground the camera is, in CSS pixels. */
  altitude: number;
  /** Which way the camera is going right now. */
  motion: Axis;
  width: number;
  height: number;
  /** Where the camera is among the sections: 2.5 is halfway through the third. */
  zone: number;
  zones: ZoneInfo[];
  path: Segment[];
  /** Last direction of travel along the path: 1 forward, -1 back. */
  dir: number;
  /** Goes up whenever positions are measured again. */
  version: number;
}

type Listener = (frame: WorldFrame) => void;

let latest: WorldFrame = {
  mode: 'still',
  travel: 0,
  length: 1,
  camera: { x: 0, y: 0 },
  altitude: 0,
  motion: 'x',
  width: 1,
  height: 1,
  zone: 0,
  zones: [],
  path: [],
  dir: 1,
  version: 0,
};
const listeners = new Set<Listener>();

/** Calls `listener` on every frame the world moves (and once straight away). Returns an unsubscribe. */
export function onWorldFrame(listener: Listener) {
  listeners.add(listener);
  listener(latest);
  return () => {
    listeners.delete(listener);
  };
}

let travel: ((target: HTMLElement, smooth: boolean) => void) | null = null;
let place: ((el: HTMLElement) => { x: number; y: number }) | null = null;

/** Takes the camera to a section or element, by id or reference. */
export function travelTo(target: string | HTMLElement, smooth = true) {
  const el = typeof target === 'string' ? document.getElementById(target) : target;
  if (!el) return;
  if (travel) travel(el, smooth);
  else el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
}

/** Where an element sits, in the same space as the frame's camera. Measure it again when `version` changes. */
export function placeOf(el: HTMLElement) {
  return place ? place(el) : { x: 0, y: 0 };
}

type Fx = 'swing' | 'rise' | 'drift' | 'float' | 'pop';

interface Item {
  el: HTMLElement;
  fx: Fx;
  /** Only animate in this mode (`data-fx-only`), e.g. where a stacked layout moves the object itself. */
  only: WorldMode | null;
  /** How close to the middle (in screens) counts as reached, from `data-live`. */
  reach: number;
  /** Parallax strength (float, drift), from `data-depth`. */
  depth: number;
  /** Which side it leans to across the direction of travel: -1 or 1. */
  side: number;
  axis: Axis;
  x: number;
  y: number;
  w: number;
  h: number;
  live: boolean;
  seen: boolean;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
const f1 = (v: number) => v.toFixed(1);
const f2 = (v: number) => v.toFixed(2);

/** An element's offset inside `ancestor` (which must be positioned), ignoring transforms. */
function offsetWithin(el: HTMLElement, ancestor: HTMLElement) {
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = el;
  while (node && node !== ancestor) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return { x, y };
}

/** The page's top edge to `el`'s, ignoring transforms. */
function pageTop(el: HTMLElement) {
  let y = 0;
  let node: HTMLElement | null = el;
  while (node) {
    y += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return y;
}

/**
 * Writes an object's motion. `d` is how far ahead of the middle it is along the direction of travel
 * (0 in the middle, ±0.5 at the screen's edge); `dy` is its plain vertical offset, for tilting.
 */
function applyFx(item: Item, d: number, dy: number, mode: WorldMode, vw: number, vh: number) {
  const { el, fx, depth, side, axis } = item;
  const ad = Math.min(Math.abs(d), 1.4);
  const s = el.style;
  const across = ad * ad * side;

  if (mode === 'world' && axis === 'x') {
    switch (fx) {
      case 'swing':
        // Turned toward the middle and sunk back, arcing away above or below as it leaves
        s.transform = `perspective(1300px) translate3d(0, ${f1(across * 150)}px, ${f1(-ad * 300)}px) rotateY(${f2(clamp(-d * 54, -60, 60))}deg) rotateX(${f2(-across * 22)}deg)`;
        s.opacity = clamp(1.2 - ad * 1.15, 0, 1).toFixed(3);
        break;
      case 'rise':
        // Up out of the ground, or down from the sky, as it reaches the middle
        s.transform = `translate3d(0, ${f1(Math.pow(ad, 1.6) * 340 * side)}px, 0) rotate(${f2(d * 14)}deg) scale(${(1 - ad * 0.25).toFixed(3)})`;
        s.opacity = clamp(1.25 - ad * 1.3, 0, 1).toFixed(3);
        break;
      case 'float':
        s.transform = `perspective(900px) translate3d(${f1(d * (depth || 0.25) * vw)}px, ${f1(across * 80)}px, 0) rotateY(${f2(-d * 30)}deg)`;
        s.opacity = clamp(1.35 - ad * 1.5, 0, 1).toFixed(3);
        break;
      case 'drift': {
        const spin = (Number(el.dataset.spin) || 1) * d * 260;
        s.transform = `translate3d(${f1(d * (depth || 0.4) * vw)}px, ${f1(Math.sin(d * 3) * 30 * side)}px, 0) rotate(${f1(spin)}deg)`;
        break;
      }
      case 'pop':
        s.transform = `scale(${(1 - ad * 0.35).toFixed(3)})`;
        s.opacity = clamp(1.3 - ad * 1.4, 0, 1).toFixed(3);
        break;
    }
    return;
  }

  if (mode === 'world') {
    // Climbing or descending: the same objects tip over the top like a rolodex and swing out sideways
    switch (fx) {
      case 'swing':
        s.transform = `perspective(1300px) translate3d(${f1(across * 220)}px, 0, ${f1(-ad * 280)}px) rotateX(${f2(clamp(dy * 56, -62, 62))}deg) rotateY(${f2(across * 26)}deg)`;
        s.opacity = clamp(1.2 - ad * 1.15, 0, 1).toFixed(3);
        break;
      case 'rise':
        s.transform = `translate3d(${f1(Math.pow(ad, 1.6) * 420 * side)}px, 0, 0) rotate(${f2(dy * -16 * side)}deg) scale(${(1 - ad * 0.22).toFixed(3)})`;
        s.opacity = clamp(1.25 - ad * 1.3, 0, 1).toFixed(3);
        break;
      case 'float':
        s.transform = `perspective(900px) translate3d(${f1(across * 120)}px, ${f1(dy * (depth || 0.25) * vh)}px, 0) rotateX(${f2(dy * 34)}deg)`;
        s.opacity = clamp(1.35 - ad * 1.5, 0, 1).toFixed(3);
        break;
      case 'drift': {
        const spin = (Number(el.dataset.spin) || 1) * d * 260;
        s.transform = `translate3d(${f1(Math.sin(d * 3) * 60 * side)}px, ${f1(dy * (depth || 0.4) * vh)}px, 0) rotate(${f1(spin)}deg)`;
        break;
      }
      case 'pop':
        s.transform = `scale(${(1 - ad * 0.35).toFixed(3)})`;
        s.opacity = clamp(1.3 - ad * 1.4, 0, 1).toFixed(3);
        break;
    }
    return;
  }

  // Stacked: the page scrolls down, so objects tilt in depth and swing out sideways
  switch (fx) {
    case 'swing':
      s.transform = `perspective(1000px) translate3d(${f1(across * 120)}px, 0, ${f1(-ad * 140)}px) rotateX(${f2(clamp(d * 26, -32, 32))}deg) rotateY(${f2(across * 18)}deg)`;
      s.opacity = clamp(1.25 - ad * 1.05, 0, 1).toFixed(3);
      break;
    case 'rise':
      s.transform = `translate3d(${f1(d * side * -140)}px, 0, 0) rotate(${f2(d * -8)}deg)`;
      s.opacity = clamp(1.3 - ad * 1.1, 0, 1).toFixed(3);
      break;
    case 'float':
      s.transform = `translate3d(${f1(d * -90)}px, ${f1(d * (depth || 0.25) * vh * 0.4)}px, 0)`;
      break;
    case 'drift':
      s.transform = `translate3d(${f1(d * 60)}px, ${f1(d * (depth || 0.4) * vh)}px, 0) rotate(${f1(d * 300)}deg)`;
      break;
    case 'pop':
      s.transform = `scale(${(1 - ad * 0.3).toFixed(3)})`;
      break;
  }
}

function clearFx(item: Item) {
  item.el.style.transform = '';
  item.el.style.opacity = '';
}

/** "+100" floating up from a card the first time you reach it. */
function scorePop(el: HTMLElement) {
  const pop = document.createElement('span');
  pop.className = 'score-pop';
  pop.setAttribute('aria-hidden', 'true');
  pop.textContent = '+100';
  el.append(pop);
  pop.addEventListener('animationend', () => pop.remove());
}

/** The camera's position at distance `s` along straight segments. */
function along(path: Segment[], s: number) {
  if (!path.length) return { x: 0, y: 0, axis: 'x' as Axis };
  let seg = path[path.length - 1];
  for (const candidate of path) {
    if (s <= candidate.s1) {
      seg = candidate;
      break;
    }
  }
  const t = seg.s1 > seg.s0 ? clamp((s - seg.s0) / (seg.s1 - seg.s0), 0, 1) : 0;
  return { x: seg.x0 + (seg.x1 - seg.x0) * t, y: seg.y0 + (seg.y1 - seg.y0) * t, axis: seg.axis };
}

/**
 * Starts the engine on the page's world (the tall outer box) and its track (the sections).
 * Returns a stop function.
 */
export function startWorld(world: HTMLElement, track: HTMLElement) {
  const worldQuery = window.matchMedia(WORLD_QUERY);
  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let mode: WorldMode = 'still';
  let items: Item[] = [];
  let zones: ZoneInfo[] = [];
  let path: Segment[] = [];
  /** Where the path turns, and how widely each turn is rounded. */
  let corners: { s: number; r: number }[] = [];
  let length = 0;
  let worldTop = 0;
  /** The ground's camera height on the track (world mode): altitude is measured from here. */
  let groundY = 0;
  let travelled = 0;
  let dir = 1;
  let raf = 0;
  let last = 0;
  let version = 0;
  /** A timed trip along the path, for jumps from the nav and keys. */
  let glide: { from: number; to: number; start: number; duration: number; scroll: number } | null = null;

  /** The camera at distance `s`, with the path's turns rounded into curves. */
  const cameraAt = (s: number) => {
    for (const c of corners) {
      if (Math.abs(s - c.s) < c.r) {
        const a = along(path, c.s - c.r);
        const b = along(path, c.s);
        const e = along(path, c.s + c.r);
        const t = (s - (c.s - c.r)) / (2 * c.r);
        const u = 1 - t;
        return { x: u * u * a.x + 2 * u * t * b.x + t * t * e.x, y: u * u * a.y + 2 * u * t * b.y + t * t * e.y, axis: t < 0.5 ? a.axis : e.axis };
      }
    }
    return along(path, s);
  };

  const layoutWorld = (vw: number, vh: number) => {
    const els = Array.from(track.querySelectorAll<HTMLElement>('[data-zone]'));
    els.forEach((el) => {
      el.style.minHeight = '';
      el.style.left = '';
      el.style.top = '';
    });

    // Lay the sections out: each starts one screen to the right of where the last one left off
    zones = [];
    path = [];
    let x = 0;
    let y = 0; // the camera's height on the track; 0 is the ground, negative is up
    let s = 0;
    let prevExitX = 0;
    let top = 0;
    let bottom = 0;
    const tops: number[] = [];
    els.forEach((el, i) => {
      const axis = (el.dataset.axis as Axis | undefined) ?? 'x';
      if (axis === 'down' && el.hasAttribute('data-land') && y < 0) el.style.minHeight = `${-y + vh}px`;
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      if (i > 0 && x > prevExitX) {
        path.push({ s0: s, s1: s + (x - prevExitX), x0: prevExitX, y0: y, x1: x, y1: y, axis: 'x' });
        s += x - prevExitX;
      }
      const entry = { x, y };
      let zoneTop = y;
      let exit = { x: x + Math.max(w - vw, 0), y };
      if (axis === 'up') {
        zoneTop = y - Math.max(h - vh, 0);
        exit = { x, y: zoneTop };
      } else if (axis === 'down') {
        exit = { x, y: y + Math.max(h - vh, 0) };
      }
      const s0 = s;
      const run = Math.abs(exit.x - entry.x) + Math.abs(exit.y - entry.y);
      if (run > 0) {
        path.push({ s0: s, s1: s + run, x0: entry.x, y0: entry.y, x1: exit.x, y1: exit.y, axis });
        s += run;
      }
      zones.push({ id: el.id, axis, x, y: zoneTop, w, h, s0, s1: s, entryAltitude: -y });
      tops.push(zoneTop);
      top = Math.min(top, zoneTop);
      bottom = Math.max(bottom, zoneTop + h);
      prevExitX = exit.x;
      x += w;
      y = exit.y;
    });

    // Shift everything down so the highest section starts at the track's top edge
    groundY = -top;
    els.forEach((el, i) => {
      el.style.left = `${zones[i].x}px`;
      el.style.top = `${tops[i] + groundY}px`;
      zones[i].y += groundY;
    });
    path = path.map((seg) => ({ ...seg, y0: seg.y0 + groundY, y1: seg.y1 + groundY }));
    track.style.width = `${x}px`;
    track.style.height = `${bottom - top}px`;
    length = s;

    // Round each turn, by up to a third of the screen
    corners = [];
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1];
      const b = path[i];
      if ((a.axis === 'x') !== (b.axis === 'x')) {
        const r = Math.min(Math.min(vw, vh) * 0.32, (a.s1 - a.s0) / 2, (b.s1 - b.s0) / 2);
        if (r > 4) corners.push({ s: b.s0, r });
      }
    }

    world.style.height = `${length + vh}px`;
    worldTop = pageTop(world);
  };

  const layoutStack = (vh: number) => {
    world.style.height = '';
    track.style.transform = '';
    track.style.width = '';
    track.style.height = '';
    track.querySelectorAll<HTMLElement>('[data-zone]').forEach((el) => {
      el.style.minHeight = '';
      el.style.left = '';
      el.style.top = '';
    });
    length = Math.max(document.documentElement.scrollHeight - vh, 1);
    worldTop = 0;
    groundY = 0;
    const trackTop = pageTop(track);
    zones = Array.from(track.querySelectorAll<HTMLElement>('[data-zone]')).map((el) => {
      const top = trackTop + offsetWithin(el, track).y;
      return { id: el.id, axis: 'x', x: top, y: 0, w: el.offsetHeight, h: el.offsetHeight, s0: top, s1: top + el.offsetHeight, entryAltitude: 0 };
    });
    path = [{ s0: 0, s1: length, x0: 0, y0: 0, x1: length, y1: 0, axis: 'x' }];
    corners = [];
  };

  const measure = () => {
    const next: WorldMode = reduceQuery.matches ? 'still' : worldQuery.matches ? 'world' : 'stack';
    if (next !== mode) items.forEach(clearFx);
    mode = next;
    document.documentElement.dataset.world = mode;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    if (mode === 'world') layoutWorld(vw, vh);
    else layoutStack(vh);

    place = (el) => {
      const o = offsetWithin(el, track);
      return mode === 'world' ? o : { x: o.x, y: o.y + pageTop(track) };
    };

    // Objects: where each sits, which way its section runs, and which side it leans to
    const previous = new Map(items.map((item) => [item.el, item]));
    const counts = new Map<string, number>();
    items = Array.from(track.querySelectorAll<HTMLElement>('[data-fx]')).map((el) => {
      const before = previous.get(el);
      const zoneEl = el.closest<HTMLElement>('[data-zone]');
      const zone = zones.find((z) => z.id === zoneEl?.id);
      const n = counts.get(zone?.id ?? '') ?? 0;
      counts.set(zone?.id ?? '', n + 1);
      const pos = place!(el);
      return {
        el,
        fx: el.dataset.fx as Fx,
        only: (el.dataset.fxOnly as WorldMode | undefined) ?? null,
        reach: Number(el.dataset.live) || 0,
        depth: Number(el.dataset.depth) || 0,
        side: Number(el.dataset.side) || (n % 2 ? 1 : -1),
        axis: mode === 'world' ? (zone?.axis ?? 'x') : 'x',
        x: pos.x,
        y: pos.y,
        w: el.offsetWidth,
        h: el.offsetHeight,
        live: before?.live ?? false,
        seen: before?.seen ?? false,
      };
    });
    version++;
  };

  const target = () => (mode === 'world' ? clamp(window.scrollY - worldTop, 0, length) : window.scrollY);

  const frame = (now: number) => {
    const p0 = performance.now();
    raf = 0;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
    last = now;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const goal = target();

    let next = goal;
    if (mode === 'world') {
      if (glide && Math.abs(window.scrollY - glide.scroll) > 2) glide = null; // the reader took over
      if (glide) {
        const t = clamp((now - glide.start) / glide.duration, 0, 1);
        const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
        next = glide.from + (glide.to - glide.from) * e;
        if (t >= 1) glide = null;
      } else if (Math.abs(goal - travelled) > 0.3) {
        // Wheel steps and scrollbar jumps ease in quickly rather than snapping
        next = travelled + (goal - travelled) * (1 - Math.exp(-dt * 16));
      }
    }
    if (Math.abs(next - travelled) > 0.01) dir = next > travelled ? 1 : -1;
    travelled = next;

    const cam = mode === 'world' ? cameraAt(travelled) : { x: travelled, y: window.scrollY, axis: 'x' as Axis };
    if (mode === 'world') track.style.transform = `translate3d(${f2(-cam.x)}px, ${f2(-cam.y)}px, 0)`;

    for (const item of items) {
      const dx = (item.x + item.w / 2 - cam.x - vw / 2) / vw;
      const dy = (item.y + item.h / 2 - cam.y - vh / 2) / vh;
      const d = mode !== 'world' ? dy : item.axis === 'x' ? dx : item.axis === 'down' ? dy : -dy;
      const cross = mode !== 'world' ? 0 : item.axis === 'x' ? dy : dx;
      if (mode !== 'still' && (!item.only || item.only === mode)) {
        // Objects well out of sight stop updating
        if ((Math.abs(d) < 1.6 && Math.abs(cross) < 1.4) || item.live) applyFx(item, d, dy, mode, vw, vh);
      } else if (item.only && item.only !== mode && item.el.style.transform) {
        clearFx(item);
      }
      const reach = item.reach || (mode === 'world' ? 0.3 : 0.34);
      const live = mode === 'still' || (Math.abs(d) < reach && Math.abs(cross) < 0.75);
      if (live !== item.live) {
        item.live = live;
        item.el.classList.toggle('is-live', live);
        if (live && !item.seen && mode !== 'still') {
          item.seen = true;
          item.el.dispatchEvent(new CustomEvent('world:live'));
          const coin = item.el.dataset.coin;
          if (coin && collectCoin(coin)) scorePop(item.el);
        }
      }
    }

    // Which section the camera is in. Sideways, each owns the path from halfway along the walk into
    // it; stacked, from where its top edge crosses the middle of the screen.
    const lead = mode === 'world' ? vw / 2 : 0;
    const at = mode === 'world' ? travelled : travelled + vh / 2;
    let zone = 0;
    zones.forEach((z, i) => {
      const from = i === 0 ? 0 : z.s0 - lead;
      const to = i + 1 < zones.length ? zones[i + 1].s0 - lead : Math.max(z.s1, from + 1);
      if (at >= from) zone = i + clamp((at - from) / Math.max(to - from, 1), 0, 0.999);
    });
    if (travelled >= length - 2) zone = Math.max(zone, zones.length - 0.5);

    latest = {
      mode,
      travel: travelled,
      length,
      camera: { x: cam.x, y: cam.y },
      altitude: mode === 'world' ? groundY - cam.y : 0,
      motion: mode === 'world' ? cam.axis : 'x',
      width: vw,
      height: vh,
      zone,
      zones,
      path,
      dir,
      version,
    };
    const p1 = performance.now();
    listeners.forEach((listener) => listener(latest));
    const w = window as unknown as { __engine: number[]; __listen: number[] };
    (w.__engine ??= []).push(p1 - p0);
    (w.__listen ??= []).push(performance.now() - p1);

    // (Reuses the scroll position read at the start: reading it again after the writes would force a style pass)
    if (mode === 'world' && (glide || Math.abs(goal - travelled) > 0.3)) raf = requestAnimationFrame(frame);
  };

  const request = () => {
    raf ||= requestAnimationFrame(frame);
  };

  const remeasure = () => {
    measure();
    request();
  };

  /** Where along the path the camera should be to show `el` (the start of a section, or the element centred). */
  const travelFor = (el: HTMLElement) => {
    const zoneEl = el.closest<HTMLElement>('[data-zone]');
    const zone = zones.find((z) => z.id === zoneEl?.id);
    if (!zone) return 0;
    if (el === zoneEl) return zone.s0;
    const seg = path.find((p) => p.s0 === zone.s0 && p.axis === zone.axis) ?? path.find((p) => p.s0 === zone.s0);
    if (!seg) return zone.s0;
    const p = place!(el);
    const cx = p.x + el.offsetWidth / 2 - window.innerWidth / 2;
    const cy = p.y + el.offsetHeight / 2 - window.innerHeight / 2;
    const along = seg.axis === 'x' ? cx - seg.x0 : seg.axis === 'up' ? seg.y0 - cy : cy - seg.y0;
    return seg.s0 + clamp(along, 0, seg.s1 - seg.s0);
  };

  travel = (el, smooth) => {
    if (mode !== 'world') {
      const behavior: ScrollBehavior = smooth && mode !== 'still' ? 'smooth' : 'instant';
      window.scrollTo({ top: Math.max(pageTop(el) - (el.hasAttribute('data-zone') ? 0 : 96), 0), behavior });
      return;
    }
    const to = clamp(travelFor(el), 0, length);
    window.scrollTo({ top: worldTop + to, behavior: 'instant' });
    if (smooth && Math.abs(to - travelled) > 2) {
      // Travel there along the path, faster for longer trips
      const distance = Math.abs(to - travelled);
      glide = { from: travelled, to, start: performance.now(), duration: clamp(500 + distance * 0.09, 650, 1500), scroll: window.scrollY };
    } else {
      travelled = to;
      glide = null;
    }
    request();
  };

  // In-page links travel instead of jumping (in world mode the browser can't find them on the track)
  const onClick = (e: MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = (e.target as Element).closest?.('a[href^="#"]');
    const id = link?.getAttribute('href')?.slice(1);
    if (!id || id === 'main') return;
    const el = id === 'top' ? track.querySelector<HTMLElement>('[data-zone]') : document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    travelTo(el);
  };

  // Sideways gestures and arrow keys move along the path too
  const onWheel = (e: WheelEvent) => {
    if (mode !== 'world' || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    window.scrollBy({ top: e.deltaX, behavior: 'instant' });
  };
  const onKey = (e: KeyboardEvent) => {
    if (mode !== 'world' || e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const t = e.target as HTMLElement;
    if (t.closest('input, textarea, select, [contenteditable], dialog[open]')) return;
    e.preventDefault();
    glide = null;
    window.scrollBy({ top: (e.key === 'ArrowRight' ? 1 : -1) * window.innerWidth * 0.6, behavior: 'instant' });
  };

  // Tabbing onto something off screen travels to it
  const onFocus = (e: FocusEvent) => {
    if (mode !== 'world') return;
    const el = e.target as HTMLElement;
    if (!track.contains(el)) return;
    const p = place!(el);
    const sx = p.x - latest.camera.x;
    const sy = p.y - latest.camera.y;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (sx < vw * 0.06 || sx + el.offsetWidth > vw * 0.94 || sy < 64 || sy + el.offsetHeight > vh * 0.9) travelTo(el);
  };

  measure();
  travelled = target();
  // Arriving with a section in the address (#projects): start there
  const hashed = location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null;
  if (hashed?.hasAttribute('data-zone') && document.documentElement.dataset.world === 'world') travelTo(hashed, false);
  request();

  const sizeObserver = new ResizeObserver(remeasure);
  track.querySelectorAll('[data-zone]').forEach((el) => sizeObserver.observe(el));
  window.addEventListener('resize', remeasure);
  window.addEventListener('load', remeasure);
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('wheel', onWheel, { passive: true });
  window.addEventListener('keydown', onKey);
  document.addEventListener('click', onClick);
  track.addEventListener('focusin', onFocus);
  worldQuery.addEventListener('change', remeasure);
  reduceQuery.addEventListener('change', remeasure);
  document.fonts?.ready.then(remeasure);

  return () => {
    cancelAnimationFrame(raf);
    sizeObserver.disconnect();
    window.removeEventListener('resize', remeasure);
    window.removeEventListener('load', remeasure);
    window.removeEventListener('scroll', request);
    window.removeEventListener('wheel', onWheel);
    window.removeEventListener('keydown', onKey);
    document.removeEventListener('click', onClick);
    track.removeEventListener('focusin', onFocus);
    worldQuery.removeEventListener('change', remeasure);
    reduceQuery.removeEventListener('change', remeasure);
    items.forEach(clearFx);
    travel = null;
    place = null;
    delete document.documentElement.dataset.world;
  };
}
