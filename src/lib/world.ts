/**
 * The world engine: turns the page into one side-scrolling world.
 *
 * On large screens with motion allowed ("world" mode), the sections sit side by side on a track
 * inside a screen-sized view that stays pinned while the page scrolls; scrolling (wheel, trackpad,
 * keys, scrollbar) carries the track sideways. Smaller screens ("stack" mode) keep the sections
 * stacked and scroll normally. With reduced motion ("still" mode), nothing moves on its own.
 *
 * In both moving modes, every element marked `data-fx` is animated by its distance from the middle
 * of the screen: cards swing round and sink back, headings lag behind for parallax, small parts
 * drift and spin. An element gets `.is-live` while it sits near the middle, and on its first visit
 * it fires a `world:live` event (and pays out its coin, if it carries `data-coin`).
 *
 * Listeners (the backdrop, the nav) get a frame on every move: where the camera is, and how far
 * along the zones (`data-zone` sections) it has travelled.
 */
import { collectCoin } from './coins';

export type WorldMode = 'world' | 'stack' | 'still';

/** Matches the `world` layout in global.css. */
export const WORLD_QUERY = '(min-width: 1024px) and (min-height: 680px) and (prefers-reduced-motion: no-preference)';

export interface WorldFrame {
  mode: WorldMode;
  /** How far the camera has travelled, in CSS pixels: sideways in world mode, down the page otherwise. */
  camera: number;
  /** The whole distance the camera can travel. */
  length: number;
  width: number;
  height: number;
  /** Where the camera is among the zones: 2.5 is halfway through the third. */
  zone: number;
  /** Each zone's start and size along the direction of travel. */
  zones: { id: string; start: number; size: number }[];
  /** Last direction of travel: 1 forward, -1 back. */
  dir: number;
}

type Listener = (frame: WorldFrame) => void;

let latest: WorldFrame = { mode: 'still', camera: 0, length: 1, width: 1, height: 1, zone: 0, zones: [], dir: 1 };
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

/** Takes the camera to a section or element, by id or reference. */
export function travelTo(target: string | HTMLElement, smooth = true) {
  const el = typeof target === 'string' ? document.getElementById(target) : target;
  if (!el) return;
  if (travel) travel(el, smooth);
  else el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
}

type Fx = 'swing' | 'rise' | 'drift' | 'float' | 'pop';

interface Item {
  el: HTMLElement;
  fx: Fx;
  /** Only animate in this mode (`data-fx-only`), e.g. where a stacked layout moves the object itself. */
  only: WorldMode | null;
  /** How close to the middle (in screens) counts as reached, from `data-live`. */
  reach: number;
  /** Parallax strength (float, drift) or spin (drift), from `data-depth`. */
  depth: number;
  start: number;
  size: number;
  live: boolean;
  seen: boolean;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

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

/** Writes an object's motion for being `d` screens from the middle (0 in the middle, ±0.5 at the edges). */
function applyFx(item: Item, d: number, mode: WorldMode, span: number) {
  const { el, fx, depth } = item;
  const ad = Math.min(Math.abs(d), 1.4);
  const s = el.style;
  if (mode === 'world') {
    switch (fx) {
      case 'swing':
        // Cards: turned toward the middle, sunk back and lowered as they leave it
        s.transform = `perspective(1300px) translate3d(0, ${(ad * ad * 110).toFixed(1)}px, ${(-ad * 300).toFixed(1)}px) rotateY(${clamp(-d * 54, -60, 60).toFixed(2)}deg)`;
        s.opacity = clamp(1.2 - ad * 1.15, 0, 1).toFixed(3);
        break;
      case 'rise':
        // Up out of the ground as it reaches the middle, back down as it goes
        s.transform = `translate3d(0, ${(Math.pow(ad, 1.6) * 340).toFixed(1)}px, 0) rotate(${(d * 14).toFixed(2)}deg) scale(${(1 - ad * 0.25).toFixed(3)})`;
        s.opacity = clamp(1.25 - ad * 1.3, 0, 1).toFixed(3);
        break;
      case 'float':
        // Headings: travel a little faster than the world, like a nearer layer, and tip back in 3D
        // toward the edges (moving ahead, they never drift over the cards beside them)
        s.transform = `perspective(900px) translate3d(${(d * (depth || 0.25) * span).toFixed(1)}px, 0, 0) rotateY(${(-d * 30).toFixed(2)}deg)`;
        s.opacity = clamp(1.35 - ad * 1.5, 0, 1).toFixed(3);
        break;
      case 'drift': {
        // Floating parts: their own depth, and a spin as the world passes
        const spin = (Number(el.dataset.spin) || 1) * d * 260;
        s.transform = `translate3d(${(d * (depth || 0.4) * span).toFixed(1)}px, ${(Math.sin(d * 3) * 26).toFixed(1)}px, 0) rotate(${spin.toFixed(1)}deg)`;
        break;
      }
      case 'pop':
        s.transform = `scale(${(1 - ad * 0.35).toFixed(3)})`;
        s.opacity = clamp(1.3 - ad * 1.4, 0, 1).toFixed(3);
        break;
    }
  } else {
    // Stacked: the same objects move across and in depth as the page scrolls down
    switch (fx) {
      case 'swing':
        s.transform = `perspective(1000px) translate3d(${(d * -36).toFixed(1)}px, 0, ${(-ad * 140).toFixed(1)}px) rotateX(${clamp(d * 26, -32, 32).toFixed(2)}deg) rotateY(${(d * 10).toFixed(2)}deg)`;
        s.opacity = clamp(1.25 - ad * 1.05, 0, 1).toFixed(3);
        break;
      case 'rise':
        s.transform = `translate3d(${(d * (Number(el.dataset.side) || 1) * -140).toFixed(1)}px, 0, 0) rotate(${(d * -8).toFixed(2)}deg)`;
        s.opacity = clamp(1.3 - ad * 1.1, 0, 1).toFixed(3);
        break;
      case 'float':
        s.transform = `translate3d(${(d * -90).toFixed(1)}px, ${(d * (depth || -0.3) * span * 0.4).toFixed(1)}px, 0)`;
        break;
      case 'drift':
        s.transform = `translate3d(${(d * 60).toFixed(1)}px, ${(d * (depth || 0.4) * span).toFixed(1)}px, 0) rotate(${(d * 300).toFixed(1)}deg)`;
        break;
      case 'pop':
        s.transform = `scale(${(1 - ad * 0.3).toFixed(3)})`;
        break;
    }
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

/**
 * Starts the engine on the page's world (the tall outer box) and its track (the row of zones).
 * Returns a stop function.
 */
export function startWorld(world: HTMLElement, track: HTMLElement) {
  const worldQuery = window.matchMedia(WORLD_QUERY);
  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let mode: WorldMode = 'still';
  let items: Item[] = [];
  let zones: WorldFrame['zones'] = [];
  let length = 0;
  let worldTop = 0;
  let camera = 0;
  let dir = 1;
  let raf = 0;
  let last = 0;

  const measure = () => {
    const next: WorldMode = reduceQuery.matches ? 'still' : worldQuery.matches ? 'world' : 'stack';
    if (next !== mode) items.forEach(clearFx);
    mode = next;
    document.documentElement.dataset.world = mode;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    if (mode === 'world') {
      length = Math.max(track.scrollWidth - vw, 0);
      world.style.height = `${length + vh}px`;
      worldTop = pageTop(world);
    } else {
      world.style.height = '';
      track.style.transform = '';
      length = Math.max(document.documentElement.scrollHeight - vh, 1);
      worldTop = 0;
    }

    const along = (el: HTMLElement) => {
      const o = offsetWithin(el, track);
      return mode === 'world' ? o.x : o.y + pageTop(track);
    };
    const sizeOf = (el: HTMLElement) => (mode === 'world' ? el.offsetWidth : el.offsetHeight);

    zones = Array.from(track.querySelectorAll<HTMLElement>('[data-zone]')).map((el) => ({ id: el.id, start: along(el), size: sizeOf(el) }));
    const previous = new Map(items.map((item) => [item.el, item]));
    items = Array.from(track.querySelectorAll<HTMLElement>('[data-fx]')).map((el) => {
      const before = previous.get(el);
      return {
        el,
        fx: el.dataset.fx as Fx,
        only: (el.dataset.fxOnly as WorldMode | undefined) ?? null,
        reach: Number(el.dataset.live) || 0,
        depth: Number(el.dataset.depth) || 0,
        start: along(el),
        size: sizeOf(el),
        live: before?.live ?? false,
        seen: before?.seen ?? false,
      };
    });
  };

  const target = () => (mode === 'world' ? clamp(window.scrollY - worldTop, 0, length) : window.scrollY);

  const frame = (now: number) => {
    raf = 0;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
    last = now;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const goal = target();
    const diff = goal - camera;
    if (Math.abs(diff) > 0.01) dir = diff > 0 ? 1 : -1;
    // Sideways travel eases toward the scroll position, so a mouse wheel's steps glide
    camera = mode === 'world' && Math.abs(diff) > 0.4 ? camera + diff * (1 - Math.exp(-dt * 11)) : goal;

    if (mode === 'world') track.style.transform = `translate3d(${(-camera).toFixed(2)}px, 0, 0)`;

    const span = mode === 'world' ? vw : vh;
    for (const item of items) {
      const d = (item.start + item.size / 2 - camera - span / 2) / span;
      if (mode !== 'still' && (!item.only || item.only === mode)) {
        // Off-screen objects stop updating once they are well out of sight
        if (Math.abs(d) < 1.6 || item.live) applyFx(item, d, mode, span);
      } else if (item.only && item.only !== mode && item.el.style.transform) {
        clearFx(item);
      }
      const live = mode === 'still' || Math.abs(d) < (item.reach || (mode === 'world' ? 0.3 : 0.34));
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

    // Which zone the middle of the screen is in, and how far through it
    const mid = camera + span * 0.5;
    let zone = 0;
    for (let i = 0; i < zones.length; i++) {
      if (mid >= zones[i].start) zone = i + clamp((mid - zones[i].start) / Math.max(zones[i].size, 1), 0, 0.999);
    }
    if (camera >= length - 2) zone = Math.max(zone, zones.length - 0.5);

    latest = { mode, camera, length, width: vw, height: vh, zone, zones, dir };
    listeners.forEach((listener) => listener(latest));

    if (mode === 'world' && Math.abs(target() - camera) > 0.4) raf = requestAnimationFrame(frame);
  };

  const request = () => {
    raf ||= requestAnimationFrame(frame);
  };

  const remeasure = () => {
    measure();
    request();
  };

  travel = (el, smooth) => {
    const behavior: ScrollBehavior = smooth && mode !== 'still' ? 'smooth' : 'auto';
    if (mode === 'world') {
      const isZone = el.hasAttribute('data-zone');
      const x = offsetWithin(el, track).x;
      const to = isZone ? x : x + el.offsetWidth / 2 - window.innerWidth / 2;
      window.scrollTo({ top: worldTop + clamp(to, 0, length), behavior });
    } else {
      window.scrollTo({ top: Math.max(pageTop(el) - (el.hasAttribute('data-zone') ? 0 : 96), 0), behavior });
    }
  };

  // In-page links travel instead of jumping (in world mode the browser can't find them sideways)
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

  // Sideways gestures and arrow keys move through the world too
  const onWheel = (e: WheelEvent) => {
    if (mode !== 'world' || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    window.scrollBy(0, e.deltaX);
  };
  const onKey = (e: KeyboardEvent) => {
    if (mode !== 'world' || e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const t = e.target as HTMLElement;
    if (t.closest('input, textarea, select, [contenteditable], dialog[open]')) return;
    e.preventDefault();
    window.scrollBy({ top: (e.key === 'ArrowRight' ? 1 : -1) * window.innerWidth * 0.6, behavior: 'smooth' });
  };

  // Tabbing onto something off to the side travels to it
  const onFocus = (e: FocusEvent) => {
    if (mode !== 'world') return;
    const el = e.target as HTMLElement;
    if (!track.contains(el)) return;
    const x = offsetWithin(el, track).x - camera;
    if (x < window.innerWidth * 0.08 || x + el.offsetWidth > window.innerWidth * 0.92) travelTo(el);
  };

  measure();
  camera = target();
  // Arriving with a section in the address (#projects): start there
  const hashed = location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null;
  if (hashed?.hasAttribute('data-zone') && document.documentElement.dataset.world === 'world') travelTo(hashed, false);
  request();

  const sizeObserver = new ResizeObserver(remeasure);
  sizeObserver.observe(track);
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
    delete document.documentElement.dataset.world;
  };
}
