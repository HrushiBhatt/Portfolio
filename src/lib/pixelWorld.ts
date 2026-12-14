import { PALETTE } from './palette';
import { COIN, drawArt, drawText, RUN_A, RUN_B, SPRITE_H, SPRITE_W, STAND, textWidth } from './pixelArt';

/**
 * The pixel-art levels between sections, drawn on a small canvas that CSS scales up with crisp pixels.
 *
 * Scrolling plays them: as a level crosses the screen, the scope's CH1 trace along the ground climbs
 * into square-wave steps that become a city's rooftops, and a small character runs across them,
 * collecting coins. Each level has its own landmark from Hrushi's work and life (see LEVELS).
 *
 * All coordinates are in canvas pixels ("dots"); one dot is 3 or 4 CSS pixels.
 */

export interface PixelWorld {
  resize: (width: number, height: number) => void;
  /** Draws the level with `progress` 0 (just entering the bottom of the screen) to 1 (leaving the top). */
  draw: (progress: number, time: number) => void;
}

type Prop = 'node' | 'pipeIn' | 'pipeOut' | 'chip' | 'frisbee' | 'car' | 'tower';

type Sky = 'sunset' | 'dusk' | 'night' | 'dawn';

interface LevelConfig {
  seed: number;
  /** Time of day: the page runs from sunset to dawn, one level at a time. */
  sky: Sky;
  props: Prop[];
  /** Open ground kept free of buildings, as [start, end] fractions of the width. */
  lots: [number, number][];
  /** Where the coins hang, as fractions of the width. */
  coins: number[];
}

/** One level per section the page leads into, in order. */
const LEVELS: Record<number, LevelConfig> = {
  1: { seed: 11, sky: 'sunset', props: ['node'], lots: [], coins: [0.22, 0.4, 0.62, 0.8] },
  2: { seed: 23, sky: 'dusk', props: ['pipeIn'], lots: [[0.84, 0.94]], coins: [0.18, 0.36, 0.55, 0.72] },
  3: { seed: 37, sky: 'night', props: ['pipeOut', 'chip'], lots: [[0.02, 0.12], [0.46, 0.62]], coins: [0.28, 0.54, 0.74, 0.88] },
  4: { seed: 41, sky: 'night', props: ['frisbee', 'car'], lots: [], coins: [0.2, 0.34, 0.68, 0.84] },
  5: { seed: 53, sky: 'dawn', props: ['tower'], lots: [[0.8, 0.94]], coins: [0.16, 0.34, 0.52, 0.68] },
};

const C = {
  bg: PALETTE.space,
  ground: '#0e0e10',
  tick: PALETTE.tick,
  far: '#2a1146',
  farWindow: '#4a2a5e',
  building: ['#1a0b30', '#1e0d36', '#160929'],
  windowGold: '#b8873a',
  windowMint: '#2f7d74',
  windowBright: PALETTE.gold,
  trace: PALETTE.gold,
  traceDim: PALETTE.goldDim,
  ch2: PALETTE.mint,
  ch2Dark: PALETTE.mintDim,
  white: PALETTE.ink,
  faint: PALETTE.inkFaint,
  star: '#d9cdf2',
  red: PALETTE.coral,
  redDark: PALETTE.coralDark,
  grey: PALETTE.lavender,
  chip: '#2a1746',
};

/** Sky bands from the top of each level down to the horizon. The top band is the page colour. */
const SKIES: Record<Sky, string[]> = {
  sunset: [PALETTE.space, '#2a0f4a', '#4a1663', '#7a1f6e', '#b8326a', '#ef5f5a', '#ff9a4d'],
  dusk: [PALETTE.space, '#22103d', '#341350', '#521866', '#7d2574', '#a83c79'],
  night: [PALETTE.space, '#1a0b33', '#1e0d39', '#23103f', '#2a1447'],
  dawn: [PALETTE.space, '#2a0f4a', '#46185f', '#73296f', '#b04d74', '#e8836a', '#ffc26a'],
};

// ── Pixel art ────────────────────────────────────────────────────────────

const PIPE = [
  'CCCCCCCCCCCC',
  'CcwcccccccCC',
  'CCCCCCCCCCCC',
  ...Array.from({ length: 9 }, () => '.CcwccccccC.'),
];

const CAR = [
  '.......ww.....',
  '....rrrrrrrr..',
  'rrrrrrrrrrrrrr',
  'RRrrrrrrrrrrRR',
  '.gg.......gg..',
];


// ── Score, shared by every level on the page ────────────────────────────

const collected = new Set<string>();
const score = () => collected.size * 100;

// ── Helpers ──────────────────────────────────────────────────────────────

const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const hash = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1);
const ease = (v: number) => 1 - (1 - v) ** 3;

interface Building {
  x: number;
  w: number;
  h: number;
  shade: number;
}

export function createPixelWorld(canvas: HTMLCanvasElement, level: number, label: string): PixelWorld | null {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const config = LEVELS[level] ?? LEVELS[1];

  let W = 0;
  let H = 0;
  let ground = 0;
  let buildings: Building[] = [];
  let far: Building[] = [];
  let stars: { x: number; y: number; t: number }[] = [];
  let spriteY = 0;
  let lastX = 0;
  let facing = 1;
  let lastTime = 0;
  const pops: { x: number; y: number; born: number }[] = [];

  const px = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  };

  const art = (rows: string[], x: number, y: number, flip = false) => drawArt(ctx, rows, x, y, flip);
  const text = (str: string, x: number, y: number, color: string) => drawText(ctx, str, x, y, color);

  const ring = (cx: number, cy: number, r: number, color: string, alpha: number) => {
    ctx.globalAlpha = alpha;
    const steps = Math.max(12, Math.round(r * 6));
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      px(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1, 1, color);
    }
    ctx.globalAlpha = 1;
  };

  const layout = () => {
    ground = H - 11;
    const next = seeded(config.seed);
    const inLot = (x: number, w: number) => config.lots.some(([a, b]) => x + w > a * W && x < b * W);

    buildings = [];
    for (let x = 0; x < W; ) {
      const w = 7 + Math.floor(next() * 7);
      if (inLot(x, w)) {
        x += 2;
        continue;
      }
      buildings.push({ x, w, h: 6 + Math.floor(next() * 17), shade: Math.floor(next() * 3) });
      x += w + (next() < 0.25 ? 2 : 0);
    }

    far = [];
    for (let x = -10; x < W + 20; ) {
      const w = 5 + Math.floor(next() * 8);
      far.push({ x, w, h: 6 + Math.floor(next() * 14), shade: 0 });
      x += w;
    }

    stars = Array.from({ length: Math.round(W / 7) }, () => ({ x: next() * W, y: 10 + next() * (H * 0.35), t: next() * 6 }));
    spriteY = ground - SPRITE_H;
  };

  /** Height each building has risen to: they climb out of the trace just ahead of the runner. */
  const risen = (b: Building, progress: number) => {
    const center = (b.x + b.w / 2) / W;
    return Math.round(b.h * ease(clamp01((progress - center * 0.85 + 0.2) / 0.14)));
  };

  /** The top of whatever stands at x: a rooftop, or the ground. */
  const surface = (x: number, progress: number) => {
    for (const b of buildings) if (x >= b.x && x < b.x + b.w) return ground - risen(b, progress);
    const chip = chipBox();
    if (chip && x >= chip.x && x < chip.x + chip.w) return ground - chip.h;
    return ground;
  };

  const chipBox = () => {
    if (!config.props.includes('chip')) return null;
    const lot = config.lots[1];
    const w = Math.min(28, Math.round((lot[1] - lot[0]) * W) - 6);
    return { x: Math.round(((lot[0] + lot[1]) / 2) * W - w / 2), w, h: 12 };
  };

  const drawSky = (time: number, progress: number) => {
    // Bands of colour down to the horizon, with a checkerboard dither where two bands meet
    const bands = SKIES[config.sky];
    const last = bands.length - 1;
    for (let y = 0; y < ground; y++) {
      const t = (y / ground) * last;
      const i = Math.min(Math.floor(t), last - 1);
      const f = t - i;
      if (f > 0.42 && f < 0.58) {
        for (let x = 0; x < W; x++) px(x, y, 1, 1, (x + y) % 2 ? bands[i] : bands[i + 1]);
      } else {
        px(0, y, W, 1, f <= 0.42 ? bands[i] : bands[i + 1]);
      }
    }

    const dark = config.sky === 'night' ? ground : ground * 0.4;
    for (const s of stars) {
      if (s.y > dark) continue;
      const on = Math.sin(time * 1.4 + s.t * 5) > -0.3;
      if (on) px(s.x, s.y, 1, 1, C.star);
    }

    if (config.sky === 'sunset' || config.sky === 'dawn') {
      // A retro sun: gold to coral, cut by widening stripes toward the horizon
      const r = Math.min(16, Math.round(H * 0.26));
      const cx = Math.round(W * (config.sky === 'sunset' ? 0.7 : 0.82));
      const cy = ground - (config.sky === 'sunset' ? r + 4 : Math.round(r * 0.7));
      for (let y = cy - r; y <= Math.min(cy + r, ground); y++) {
        const dy = y - cy;
        if (dy > 1 && dy % 4 < Math.min(1 + Math.floor(dy / 5), 3)) continue;
        const half = Math.floor(Math.sqrt(Math.max(r * r - dy * dy, 0)));
        const k = (dy + r) / (2 * r);
        px(cx - half, y, half * 2 + 1, 1, k < 0.35 ? '#ffe28a' : k < 0.6 ? PALETTE.gold : k < 0.8 ? '#ff9a4d' : PALETTE.coral);
      }
    } else if (config.sky === 'night') {
      // A pixel crescent moon
      const cx = Math.round(W * 0.78);
      const cy = 17;
      for (let y = -6; y <= 6; y++) {
        for (let x = -6; x <= 6; x++) {
          if (x * x + y * y <= 36 && (x - 3) * (x - 3) + (y + 2) * (y + 2) > 25) px(cx + x, cy + y, 1, 1, '#f3e9c6');
        }
      }
    }

    // Far skyline drifts slower than the near one
    const shift = Math.round(-progress * 14);
    for (const b of far) {
      px(b.x + shift, ground - b.h, b.w, b.h, C.far);
      for (let wy = ground - b.h + 3; wy < ground - 2; wy += 4) {
        for (let wx = b.x + 2; wx < b.x + b.w - 1; wx += 3) {
          if (hash(wx, wy) > 0.82) px(wx + shift, wy, 1, 1, C.farWindow);
        }
      }
    }
  };

  const drawCity = (progress: number, time: number) => {
    for (const b of buildings) {
      const h = risen(b, progress);
      if (h <= 0) continue;
      const top = ground - h;
      px(b.x, top, b.w, h, C.building[b.shade]);
      for (let wy = top + 3; wy < ground - 1; wy += 3) {
        for (let wx = b.x + 2; wx < b.x + b.w - 1; wx += 2) {
          const r = hash(wx, wy);
          if (r < 0.5) continue;
          const flicker = r > 0.97 && Math.sin(time * 2 + r * 40) > 0.6;
          px(wx, wy, 1, 1, flicker ? C.windowBright : r > 0.78 ? C.windowGold : C.windowMint);
        }
      }
    }

    // The trace: CH1 runs along the ground and up over every rooftop, like a square wave
    let prevY = surface(0, progress);
    for (let x = 0; x < W; x++) {
      const y = surface(x, progress);
      if (y !== prevY) px(x, Math.min(y, prevY), 1, Math.abs(y - prevY) + 1, C.trace);
      px(x, y, 1, 1, C.trace);
      prevY = y;
    }

    // Ground: the scope's scale ticks under the trace
    px(0, ground + 1, W, H - ground - 1, C.ground);
    for (let x = 0; x < W; x += 4) px(x, ground + 2, 1, x % 16 === 0 ? 3 : 1, C.tick);
  };

  const drawProps = (progress: number, time: number, spriteX: number) => {
    for (const prop of config.props) {
      if (prop === 'node') {
        // A Cicada sensor node on a rooftop, pinging out radio rings
        const b = buildings[Math.floor(buildings.length * 0.55)];
        if (!b) continue;
        const h = risen(b, progress);
        if (h < b.h) continue;
        const x = b.x + Math.floor(b.w / 2);
        const top = ground - h;
        px(x, top - 6, 1, 6, C.grey);
        px(x - 2, top - 9, 5, 3, C.white);
        px(x - 1, top - 8, 1, 1, C.red);
        px(x + 2, top - 13, 1, 4, C.grey);
        for (let i = 0; i < 3; i++) {
          const phase = (time * 0.7 + i / 3) % 1;
          ring(x + 2, top - 13, 2 + phase * 14, C.ch2, (1 - phase) * 0.8);
        }
      }

      if (prop === 'pipeIn' || prop === 'pipeOut') {
        const lot = config.lots[0];
        const x = Math.round(((lot[0] + lot[1]) / 2) * W) - 6;
        art(PIPE, x, ground - PIPE.length + 1);
      }

      if (prop === 'chip') {
        // A RISC-V core as a building: a package with pins down both long sides
        const chip = chipBox();
        if (!chip) continue;
        const top = ground - chip.h;
        px(chip.x, top, chip.w, chip.h, C.chip);
        for (let x = chip.x + 2; x < chip.x + chip.w - 1; x += 3) {
          px(x, top - 2, 1, 2, C.trace);
        }
        px(chip.x + 1, top + 1, 1, 1, C.faint);
        const label = 'RV32I';
        if (textWidth(label) <= chip.w - 2) text(label, chip.x + Math.round((chip.w - textWidth(label)) / 2), top + 4, C.ch2);
      }

      if (prop === 'frisbee') {
        // A frisbee flies in from the right; the runner catches it and carries it on
        const k = clamp01((progress - 0.3) / 0.22);
        if (k <= 0) continue;
        const handX = spriteX + (facing > 0 ? 7 : -1);
        const handY = spriteY + 5;
        const fx = k < 1 ? W + 6 + (handX - W - 6) * k : handX;
        const fy = k < 1 ? 14 + (handY - 14) * k - Math.sin(k * Math.PI) * 10 : handY;
        px(fx - 2, fy, 5, 1, C.white);
        px(fx - 1, fy - 1, 3, 1, C.white);
      }

      if (prop === 'car') {
        // A Cyclone Racing car speeds along the street the other way
        const x = Math.round(W * (1.45 - progress * 1.7));
        if (x < -20 || x > W + 4) continue;
        art(CAR, x, ground - CAR.length + 1);
        for (let i = 0; i < 3; i++) px(x + 15 + i * 3, ground - 3 + (i % 2), 2, 1, C.traceDim);
      }

      if (prop === 'tower') {
        // A radio tower that starts transmitting when the runner reaches it
        const lot = config.lots[0];
        const cx = Math.round(((lot[0] + lot[1]) / 2) * W);
        const h = 26;
        for (let i = 0; i < h; i++) {
          const half = Math.round(4 * (1 - i / h));
          px(cx - half, ground - i, 1, 1, C.grey);
          px(cx + half, ground - i, 1, 1, C.grey);
          if (i % 4 === 0) px(cx - half, ground - i, half * 2 + 1, 1, C.grey);
        }
        const blink = Math.sin(time * 4) > 0;
        px(cx, ground - h - 1, 1, 1, blink ? C.red : C.redDark);
        if (spriteX > cx - 20) {
          for (let i = 0; i < 3; i++) {
            const phase = (time * 0.6 + i / 3) % 1;
            ring(cx, ground - h - 1, 3 + phase * 22, C.trace, (1 - phase) * 0.9);
          }
        }
      }
    }
  };

  const drawCoins = (spriteX: number, time: number) => {
    config.coins.forEach((f, i) => {
      const key = `${level}-${i}`;
      const x = Math.round(f * W);
      if (!collected.has(key) && Math.abs(spriteX + SPRITE_W / 2 - x) < 3) {
        collected.add(key);
        pops.push({ x, y: spriteY - 4, born: time });
      }
      if (collected.has(key)) return;
      const frame = [0, 1, 2, 1][Math.floor(time * 6 + i) % 4];
      const coin = COIN[frame];
      const y = ground - 32 + Math.round(Math.sin(time * 2 + i) * 1.5);
      art(coin, x - Math.floor(coin[0].length / 2), y);
    });
    for (let i = pops.length - 1; i >= 0; i--) {
      const age = time - pops[i].born;
      if (age > 0.8 || age < 0) {
        pops.splice(i, 1);
        continue;
      }
      text('+100', pops[i].x - 7, pops[i].y - age * 12, C.trace);
    }
  };

  const drawSprite = (x: number, progress: number, dt: number) => {
    // Hidden inside a pipe: diving in at the end of level 2, popping out at the start of level 3
    if (config.props.includes('pipeIn')) {
      const lot = config.lots[0];
      const pipeX = ((lot[0] + lot[1]) / 2) * W;
      if (x + SPRITE_W / 2 > pipeX) return null;
    }
    let target = Math.min(surface(Math.round(x + 1), progress), surface(Math.round(x + SPRITE_W - 2), progress)) - SPRITE_H;
    if (config.props.includes('pipeIn') || config.props.includes('pipeOut')) {
      const lot = config.lots[0];
      const pipeX = ((lot[0] + lot[1]) / 2) * W;
      if (Math.abs(x + SPRITE_W / 2 - pipeX) < 7) target = ground - PIPE.length - SPRITE_H + 1;
    }
    if (config.props.includes('pipeOut')) {
      const lot = config.lots[0];
      const pipeX = ((lot[0] + lot[1]) / 2) * W;
      if (x + SPRITE_W / 2 < pipeX) return null;
    }

    // Hop up onto taller roofs; drop down more gently
    const rate = target < spriteY ? 18 : 10;
    spriteY += (target - spriteY) * Math.min(dt * rate, 1);
    const moving = Math.abs(x - lastX) > 0.05;
    if (x > lastX + 0.05) facing = 1;
    else if (x < lastX - 0.05) facing = -1;
    lastX = x;
    const frame = moving ? (Math.floor(x / 3) % 2 ? RUN_A : RUN_B) : STAND;
    art(frame, x, Math.round(spriteY), facing < 0);
    return x;
  };

  const drawHud = () => {
    const compact = W < 200;
    const world = `WORLD 1-${level}`;
    let x = 3;
    if (!compact) x += text(world, x, 3, C.white) + 3;
    else x += text(`1-${level}`, x, 3, C.white) + 3;
    text(label, x, 3, C.trace);

    const coins = `x${String(collected.size).padStart(2, '0')}`;
    const points = compact ? '' : `SCORE ${String(score()).padStart(6, '0')}`;
    let right = W - 3;
    if (points) {
      right -= textWidth(points);
      text(points, right, 3, C.white);
      right -= 6;
    }
    right -= textWidth(coins);
    text(coins, right, 3, C.white);
    art(['.y.', 'ywy', 'ywy', 'ywy', '.y.'], right - 5, 3);
  };

  return {
    resize(width, height) {
      W = width;
      H = height;
      canvas.width = W;
      canvas.height = H;
      ctx.imageSmoothingEnabled = false;
      layout();
    },
    draw(progress, time) {
      const dt = lastTime ? Math.min(time - lastTime, 0.1) : 0;
      lastTime = time;
      px(0, 0, W, H, C.bg);
      drawSky(time, progress);
      drawCity(progress, time);
      const spriteX = -12 + progress * (W + 14);
      drawProps(progress, time, spriteX);
      drawCoins(spriteX, time);
      drawSprite(spriteX, progress, dt);
      drawHud();
    },
  };
}
