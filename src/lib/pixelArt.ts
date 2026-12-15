/**
 * Pixel art shared by the world's landscape (lib/worldScene), the runners in the nav and on the
 * projects map, and the 3D board's screen (lib/pcbScene):
 * the runner, coins, a 3×5 font, and helpers that draw them onto a 2D canvas one dot at a time.
 */
import { PALETTE } from './palette';

/** What each letter in the art strings paints. */
export const INK: Record<string, string> = {
  y: PALETTE.gold,
  s: '#f0b48a',
  k: '#1a0b30',
  c: PALETTE.mint,
  p: PALETTE.lavender,
  w: PALETTE.ink,
  C: PALETTE.mintDim,
  r: PALETTE.coral,
  R: PALETTE.coralDark,
  g: PALETTE.lavender,
};

export const RUN_A = [
  '..yyyy..',
  '.yyyyyyy',
  '..sssk..',
  '..ssss..',
  '.cccccc.',
  's.cccc.s',
  '..cccc..',
  '..pppp..',
  '.pp..pp.',
  'pp....pp',
  'ww....ww',
];
export const RUN_B = [...RUN_A.slice(0, 5), '.scccc.s', ...RUN_A.slice(6, 8), '..pppp..', '...pp...', '..www...'];
export const STAND = [...RUN_A.slice(0, 8), '..p..p..', '..p..p..', '.ww..ww.'];

export const COIN = [
  ['.yyy.', 'yywyy', 'yywyy', 'yywyy', '.yyy.'],
  ['.yy.', 'ywyy', 'ywyy', 'ywyy', '.yy.'],
  ['y', 'y', 'y', 'y', 'y'],
];

export const SPRITE_W = 8;
export const SPRITE_H = 11;

// 3×5 font for the HUD
export const FONT: Record<string, string[]> = {
  A: ['.#.', '#.#', '###', '#.#', '#.#'], B: ['##.', '#.#', '##.', '#.#', '##.'], C: ['.##', '#..', '#..', '#..', '.##'],
  D: ['##.', '#.#', '#.#', '#.#', '##.'], E: ['###', '#..', '##.', '#..', '###'], F: ['###', '#..', '##.', '#..', '#..'],
  G: ['.##', '#..', '#.#', '#.#', '.##'], H: ['#.#', '#.#', '###', '#.#', '#.#'], I: ['###', '.#.', '.#.', '.#.', '###'],
  J: ['..#', '..#', '..#', '#.#', '.#.'], K: ['#.#', '#.#', '##.', '#.#', '#.#'], L: ['#..', '#..', '#..', '#..', '###'],
  M: ['#.#', '###', '###', '#.#', '#.#'], N: ['##.', '#.#', '#.#', '#.#', '#.#'], O: ['###', '#.#', '#.#', '#.#', '###'],
  P: ['##.', '#.#', '##.', '#..', '#..'], Q: ['.#.', '#.#', '#.#', '##.', '.##'], R: ['##.', '#.#', '##.', '#.#', '#.#'],
  S: ['.##', '#..', '.#.', '..#', '##.'], T: ['###', '.#.', '.#.', '.#.', '.#.'], U: ['#.#', '#.#', '#.#', '#.#', '###'],
  V: ['#.#', '#.#', '#.#', '#.#', '.#.'], W: ['#.#', '#.#', '###', '###', '#.#'], X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'], Z: ['###', '..#', '.#.', '#..', '###'],
  0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['##.', '..#', '.#.', '#..', '###'],
  3: ['##.', '..#', '.#.', '..#', '##.'], 4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '##.', '..#', '##.'],
  6: ['.##', '#..', '###', '#.#', '###'], 7: ['###', '..#', '.#.', '.#.', '.#.'], 8: ['###', '#.#', '###', '#.#', '###'],
  9: ['###', '#.#', '###', '..#', '##.'], '-': ['...', '...', '###', '...', '...'], '+': ['...', '.#.', '###', '.#.', '...'],
  x: ['...', '#.#', '.#.', '#.#', '...'], ' ': ['...', '...', '...', '...', '...'],
};

/** Paints an art string grid at (x, y), mirrored when `flip`. */
export function drawArt(ctx: CanvasRenderingContext2D, rows: string[], x: number, y: number, flip = false) {
  const w = rows[0].length;
  rows.forEach((row, r) => {
    for (let i = 0; i < w; i++) {
      const ch = row[flip ? w - 1 - i : i];
      if (ch === '.') continue;
      ctx.fillStyle = INK[ch];
      ctx.fillRect(Math.round(x) + i, Math.round(y) + r, 1, 1);
    }
  });
}

/** Writes text in the 3×5 font; returns its width in dots. */
export function drawText(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, color: string) {
  ctx.fillStyle = color;
  let cx = Math.round(x);
  for (const ch of str) {
    const glyph = FONT[ch] ?? FONT[ch.toUpperCase()] ?? FONT[' '];
    glyph.forEach((row, r) => {
      for (let i = 0; i < 3; i++) if (row[i] === '#') ctx.fillRect(cx + i, Math.round(y) + r, 1, 1);
    });
    cx += 4;
  }
  return cx - Math.round(x);
}

export const textWidth = (str: string) => str.length * 4 - 1;

/**
 * Paints one sprite onto its own small canvas, sized to the art: the page scales it up with
 * `image-rendering: pixelated`. Used by the runner in the nav and on the projects map.
 */
export function paintSprite(canvas: HTMLCanvasElement, rows: string[], flip = false) {
  const w = rows[0].length;
  const h = rows.length;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, w, h);
  drawArt(ctx, rows, 0, 0, flip);
}

/**
 * Keeps a sprite canvas running while its position changes and standing once it stops. Call
 * `step(x)` with the sprite's position on every update; it picks the frame and facing.
 */
export function createRunner(canvas: HTMLCanvasElement, stride = 6) {
  let lastX: number | null = null;
  let travelled = 0;
  let facing = 1;
  let timer = 0;
  paintSprite(canvas, STAND);
  return {
    step(x: number) {
      if (lastX === null) {
        lastX = x;
        return;
      }
      const dx = x - lastX;
      lastX = x;
      if (Math.abs(dx) < 0.01) return;
      facing = dx > 0 ? 1 : -1;
      travelled += Math.abs(dx);
      paintSprite(canvas, Math.floor(travelled / stride) % 2 ? RUN_A : RUN_B, facing < 0);
      clearTimeout(timer);
      timer = window.setTimeout(() => paintSprite(canvas, STAND, facing < 0), 140);
    },
    dispose() {
      clearTimeout(timer);
    },
  };
}

// ── Scenery sprites for the world backdrop (lib/worldScene) ──────────────

/** A warp pipe, the runner hops over one at the start of every section. */
export const PIPE = [
  'CCCCCCCCCCCC',
  'CcwcccccccCC',
  'CCCCCCCCCCCC',
  ...Array.from({ length: 9 }, () => '.CcwccccccC.'),
];

/** A Cyclone Racing car, side on. */
export const CAR = [
  '.......ww.....',
  '....rrrrrrrr..',
  'rrrrrrrrrrrrrr',
  'RRrrrrrrrrrrRR',
  '.gg.......gg..',
];

/** A bird, wings up and down. */
export const BIRD = [
  ['k...k', '.k.k.', '..k..'],
  ['.....', 'kk.kk', '..k..'],
];

/** The runner from behind, climbing: one arm up (draw it flipped for the other). */
export const CLIMB = [
  's.yyyy..',
  'scyyyyy.',
  '.cyyyyy.',
  '.ccyyyc.',
  '..cccccs',
  '..ccccc.',
  '..cccc..',
  '..pppp..',
  '..p..pp.',
  '..p...p.',
  '.ww...w.',
];

/** The runner gliding down, both hands up holding the frisbee overhead. */
export const GLIDE = [
  's......s',
  'c.yyyy.c',
  'cyyyyyyc',
  '.cssskc.',
  '..ssss..',
  '..cccc..',
  '..cccc..',
  '..pppp..',
  '..p..p..',
  '.pp..pp.',
  '.w....w.',
];
