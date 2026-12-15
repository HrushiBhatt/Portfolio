/**
 * The world behind the page: a pixel-art landscape on one small canvas, scaled up with crisp pixels.
 *
 * It is a day's journey, one sky per section: midnight over the title screen, sunrise over a city
 * for Experience, a synthwave dusk with a neon grid floor for Projects, an aurora night for About,
 * golden hour (a frisbee overhead, the race car on the road) for Leadership, and fireworks over the
 * finish flag for Contact. Neighbouring skies blend as you cross from one section to the next.
 *
 * Layers move at their own depth as the camera travels: stars, the sun or moon, far mountains in
 * fog, nearer mountains, birds, the city, and the ground, where the gold trace runs and the runner
 * goes, hopping a pipe at the start of each section and collecting coins on the way.
 *
 * All coordinates are in dots (one dot is 3 or 4 CSS pixels).
 */
import { collectCoin, hasCoin } from './coins';
import { PALETTE } from './palette';
import { BIRD, CAR, COIN, drawArt, PIPE, RUN_A, RUN_B, SPRITE_H, SPRITE_W, STAND } from './pixelArt';
import type { WorldFrame } from './world';

interface Theme {
  /** Sky bands, top to horizon. */
  sky: string[];
  far: string;
  near: string;
  fog: string;
  rim: string;
  ground: string;
  stars: number;
}

/** One sky per zone, in page order. */
const THEMES: Theme[] = [
  // Title screen: midnight
  { sky: ['#050509', '#07070f', '#0a0918', '#0f0c22', '#15102d', '#1d1439'], far: '#141027', near: '#0d0b1c', fog: '#2a1d55', rim: '#4b3d86', ground: '#0a0912', stars: 1 },
  // Experience: sunrise over the city
  { sky: ['#140a33', '#2c1159', '#5b1f7c', '#9b2f7f', '#e0566c', '#ffb36b'], far: '#4c1d60', near: '#2b1142', fog: '#ff8f6b', rim: '#ffbf7a', ground: '#1a0c26', stars: 0.15 },
  // Projects: synthwave dusk
  { sky: ['#07041a', '#140845', '#2f0f6a', '#5a1581', '#a21c86', '#ff3d8b'], far: '#2a0c50', near: '#160737', fog: '#ff3d8b', rim: '#ff7ac0', ground: '#0b0520', stars: 0.6 },
  // About: aurora night
  { sky: ['#020a12', '#031520', '#05202c', '#082b38', '#0d3843', '#14474f'], far: '#0b2a36', near: '#061b25', fog: '#6ff0d0', rim: '#8af5dc', ground: '#06131a', stars: 1 },
  // Leadership: golden hour
  { sky: ['#26104c', '#4c1a64', '#8c2b6f', '#d1486b', '#ff8a5c', '#ffcf5a'], far: '#6b2a63', near: '#3d1748', fog: '#ffb36b', rim: '#ffe08f', ground: '#22102a', stars: 0 },
  // Contact: fireworks night
  { sky: ['#04040a', '#08081a', '#0e0b29', '#160f38', '#201546', '#2b1a53'], far: '#16112e', near: '#0e0b20', fog: '#3b2670', rim: '#8f7bb3', ground: '#0a0812', stars: 1 },
];

type RGB = [number, number, number];
const rgb = (hex: string): RGB => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const mixRGB = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c: RGB) => `rgb(${c[0] | 0} ${c[1] | 0} ${c[2] | 0})`;
const mix = (a: string, b: string, t: number) => css(mixRGB(rgb(a), rgb(b), t));

const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1);
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const hash = (a: number, b = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** Smooth 1D value noise, 0..1. */
const noise = (x: number, seed: number) => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash(i, seed) * (1 - u) + hash(i + 1, seed) * u;
};

/** 4×4 ordered-dither thresholds, for the sky's banded gradient. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

const BUILDING = ['#1a0b30', '#1e0d36', '#160929'];
const FIREWORK = [PALETTE.gold, PALETTE.mint, PALETTE.coral, '#c9b6ff', '#ffe08f'];

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  life: number;
  color: string;
}

export interface WorldScene {
  resize: (width: number, height: number, dot: number) => void;
  draw: (frame: WorldFrame, time: number) => void;
}

export function createWorldScene(canvas: HTMLCanvasElement): WorldScene | null {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const skyCanvas = document.createElement('canvas');
  const skyCtx = skyCanvas.getContext('2d');
  if (!skyCtx) return null;

  let W = 1;
  let H = 1;
  let D = 4;
  let G = 1;
  let skyKey = '';
  let lastTime = 0;
  let prevRunner: number | null = null;
  let finaleFired = false;
  let lastCamera = 0;
  let stillSince = -1;
  let nextBurst = 0;
  const particles: Particle[] = [];
  const sparkles: { x: number; y: number; born: number }[] = [];

  const px = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  };
  const art = (rows: string[], x: number, y: number, flip = false) => drawArt(ctx, rows, x, y, flip);

  /** Renders the blended sky into its own canvas; only redone when the blend changes. */
  const paintSky = (a: Theme, b: Theme, t: number) => {
    const key = `${THEMES.indexOf(a)}-${THEMES.indexOf(b)}-${Math.round(t * 24)}-${W}-${G}`;
    if (key === skyKey) return;
    skyKey = key;
    const q = Math.round(t * 24) / 24;
    const bands = a.sky.map((c, i) => mixRGB(rgb(c), rgb(b.sky[i]), q));
    skyCanvas.width = W;
    skyCanvas.height = G;
    const image = skyCtx.createImageData(W, G);
    const data = new Uint32Array(image.data.buffer);
    const last = bands.length - 1;
    for (let y = 0; y < G; y++) {
      const v = (y / Math.max(G - 1, 1)) * last;
      const i = Math.min(Math.floor(v), last - 1);
      const f = v - i;
      const lo = bands[i];
      const hi = bands[i + 1];
      const pack = (c: RGB) => (255 << 24) | ((c[2] | 0) << 16) | ((c[1] | 0) << 8) | (c[0] | 0);
      // Two-colour ordered dither between neighbouring bands: a smooth gradient made of pixels
      const near = pack(mixRGB(lo, hi, Math.floor(f * 3) / 3));
      const far = pack(mixRGB(lo, hi, Math.min(Math.floor(f * 3) + 1, 3) / 3));
      const sub = f * 3 - Math.floor(f * 3);
      for (let x = 0; x < W; x++) data[y * W + x] = sub > BAYER[(y % 4) * 4 + (x % 4)] ? far : near;
    }
    skyCtx.putImageData(image, 0, 0);
  };

  const drawCelestial = (weights: number[], z: number, time: number) => {
    // Moon: midnight, aurora and the finale
    const moon = weights[0] + weights[3] + weights[5];
    if (moon > 0.02) {
      ctx.globalAlpha = moon;
      const cx = Math.round(W * 0.8);
      const cy = Math.round(G * 0.22);
      const r = Math.max(7, Math.round(H * 0.045));
      for (let y = -r; y <= r; y++) {
        for (let x = -r; x <= r; x++) {
          if (x * x + y * y > r * r) continue;
          const lit = (x - r * 0.45) ** 2 + (y + r * 0.3) ** 2 > (r * 0.85) ** 2;
          if (lit) px(cx + x, cy + y, 1, 1, '#f3e9c6');
        }
      }
      // A soft dithered halo
      for (let k = 1; k <= 6; k++) {
        ctx.globalAlpha = moon * (0.22 - k * 0.03);
        const rr = r + k * 2;
        const steps = Math.round(rr * 7);
        for (let n = 0; n < steps; n++) {
          if ((n + k) % 2) continue;
          const a = (n / steps) * Math.PI * 2;
          px(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 1, 1, '#c9b6ff');
        }
      }
      ctx.globalAlpha = 1;
    }

    // Retro sun: rises through Experience, sets large in Leadership, chrome over Projects
    const drawSun = (cx: number, cy: number, r: number, colors: string[], alpha: number) => {
      if (alpha < 0.02) return;
      ctx.globalAlpha = alpha;
      for (let y = cy - r; y <= Math.min(cy + r, G - 1); y++) {
        const dy = y - cy;
        if (dy > 0 && dy % 5 < Math.min(1 + Math.floor(dy / 6), 3)) continue;
        const half = Math.floor(Math.sqrt(Math.max(r * r - dy * dy, 0)));
        const k = (dy + r) / (2 * r);
        px(cx - half, y, half * 2 + 1, 1, colors[Math.min(Math.floor(k * colors.length), colors.length - 1)]);
      }
      ctx.globalAlpha = 1;
    };
    const rise = clamp01(z - 0.6);
    const r = Math.round(Math.min(H * 0.11, 30));
    drawSun(Math.round(W * 0.7), Math.round(G + r * 0.4 - rise * r * 1.9), r, ['#fff1b0', '#ffe08f', PALETTE.gold, '#ff9a4d', PALETTE.coral], weights[1]);
    drawSun(Math.round(W * 0.62), G - Math.round(r * 0.55), Math.round(r * 1.45), ['#fff6d6', '#ffd36e', '#ff9a6b', '#ff5fa2', '#d93cc1'], weights[2]);
    drawSun(Math.round(W * 0.74), G - Math.round(r * 0.35) + Math.round(Math.sin(time * 0.2) * 1), Math.round(r * 1.25), ['#fff3c4', '#ffe08f', PALETTE.gold, '#ff9a4d'], weights[4]);
  };

  const drawStars = (amount: number, time: number, wx: number) => {
    if (amount < 0.03) return;
    const count = Math.round((W * G) / 260);
    ctx.globalAlpha = amount;
    for (let i = 0; i < count; i++) {
      const sx = (hash(i, 1) * (W + 40) - wx * 0.02) % (W + 40);
      const x = sx < 0 ? sx + W + 40 : sx;
      const y = hash(i, 2) * G * 0.72;
      const tw = Math.sin(time * (1 + hash(i, 3) * 2) + i);
      if (tw < -0.4) continue;
      px(x, y, 1, 1, tw > 0.85 && hash(i, 4) > 0.8 ? '#ffffff' : '#d9cdf2');
    }
    ctx.globalAlpha = 1;
  };

  const drawAurora = (amount: number, time: number) => {
    if (amount < 0.03) return;
    const ribbons = [
      { base: G * 0.24, color: PALETTE.mint, speed: 0.5, len: 26 },
      { base: G * 0.34, color: '#7cf7a8', speed: -0.35, len: 20 },
      { base: G * 0.18, color: '#b49cff', speed: 0.28, len: 16 },
    ];
    ribbons.forEach((ribbon, n) => {
      for (let x = 0; x < W; x += 2) {
        const y = ribbon.base + Math.sin(x * 0.028 + time * ribbon.speed + n) * 8 + Math.sin(x * 0.011 - time * 0.2 * (n + 1)) * 12;
        const shimmer = 0.5 + 0.5 * Math.sin(x * 0.09 + time * 1.7 + n * 2);
        for (let k = 0; k < 4; k++) {
          ctx.globalAlpha = amount * shimmer * (0.32 - k * 0.07);
          px(x, y + k * (ribbon.len / 4), 2, Math.ceil(ribbon.len / 4), ribbon.color);
        }
      }
    });
    ctx.globalAlpha = 1;
  };

  const drawClouds = (amount: number, wx: number, time: number, tint: string) => {
    if (amount < 0.03) return;
    ctx.globalAlpha = amount * 0.55;
    for (let i = 0; i < 7; i++) {
      const span = W + 80;
      let x = (hash(i, 7) * span - wx * 0.12 - time * (2 + i * 0.4)) % span;
      if (x < 0) x += span;
      x -= 40;
      const y = G * (0.12 + hash(i, 8) * 0.38);
      const w = 18 + Math.round(hash(i, 9) * 26);
      px(x, y, w, 2, tint);
      px(x + 4, y - 2, w - 10, 2, tint);
      px(x + 9, y - 4, Math.max(w - 22, 4), 2, tint);
    }
    ctx.globalAlpha = 1;
  };

  /** A mountain range: one column per dot, at its own depth. */
  const drawRange = (wx: number, depth: number, seed: number, base: number, amp: number, color: string, rim: string, snow: string | null) => {
    const shift = wx * depth;
    let prev = 0;
    for (let x = 0; x < W; x++) {
      const lx = x + shift;
      const h = base + amp * (noise(lx / 70, seed) * 0.62 + noise(lx / 24, seed + 1) * 0.28 + noise(lx / 7, seed + 2) * 0.1);
      const top = Math.round(G - h);
      px(x, top, 1, G - top, color);
      // Light catches the slopes facing the sun
      if (x > 0 && top < prev) px(x, top, 1, 1, rim);
      if (snow && h > base + amp * 0.72) px(x, top, 1, Math.round((h - base - amp * 0.72) * 0.8) + 1, snow);
      prev = top;
    }
  };

  const drawFog = (color: string, time: number, alpha: number) => {
    for (let band = 0; band < 3; band++) {
      ctx.globalAlpha = alpha * (0.22 - band * 0.05);
      for (let x = 0; x < W; x += 3) {
        const top = G - 14 - band * 5 + Math.sin(x * 0.05 + time * 0.3 + band) * 2;
        px(x, top, 3, G - top, color);
      }
    }
    ctx.globalAlpha = 1;
  };

  const drawBirds = (amount: number, wx: number, time: number) => {
    if (amount < 0.05) return;
    ctx.globalAlpha = Math.min(amount, 1);
    for (let flock = 0; flock < 3; flock++) {
      const span = W + 120;
      let fx = (hash(flock, 11) * span - wx * 0.35 - time * (7 + flock * 2)) % span;
      if (fx < 0) fx += span;
      fx -= 60;
      const fy = G * (0.2 + hash(flock, 12) * 0.25) + Math.sin(time * 0.8 + flock) * 3;
      for (let b = 0; b < 4; b++) {
        const frame = BIRD[Math.floor(time * 5 + b + flock) % 2];
        art(frame, fx + b * 7 + (b % 2) * 2, fy + Math.abs(b - 1.5) * 3);
      }
    }
    ctx.globalAlpha = 1;
  };

  /** The Experience city: buildings that climb up out of the ground as they come into view. */
  const drawCity = (frame: WorldFrame, wx: number, time: number, toWorld: (px: number) => number) => {
    const zone = frame.zones[1];
    if (!zone) return;
    const depth = 0.55;
    const from = (toWorld(zone.start) - W * 0.25) * depth;
    const to = (toWorld(zone.start + zone.size) + W * 0.2) * depth + W;
    const shift = wx * depth;
    if (to - shift < 0 || from - shift > W) return;
    let x = from;
    let i = 0;
    while (x < to) {
      const w = 6 + Math.floor(hash(i, 21) * 8);
      const h = 10 + Math.floor(hash(i, 22) * 26);
      const sx = x - shift;
      if (sx + w > 0 && sx < W) {
        const grow = smooth(W * 1.02, W * 0.72, sx);
        const hh = Math.round(h * grow);
        if (hh > 0) {
          const top = G - hh;
          px(sx, top, w, hh, BUILDING[i % 3]);
          for (let wy = top + 3; wy < G - 1; wy += 3) {
            for (let wxx = 2; wxx < w - 1; wxx += 2) {
              const r = hash(i * 31 + wxx, wy);
              if (r < 0.55) continue;
              const flicker = r > 0.975 && Math.sin(time * 2 + r * 40) > 0.6;
              px(sx + wxx, wy, 1, 1, flicker ? PALETTE.gold : r > 0.8 ? '#b8873a' : '#2f7d74');
            }
          }
          if (hash(i, 23) > 0.86) {
            // A rooftop antenna with a blinking light
            px(sx + Math.floor(w / 2), top - 4, 1, 4, PALETTE.lavender);
            if (Math.sin(time * 3 + i) > 0) px(sx + Math.floor(w / 2), top - 5, 1, 1, PALETTE.coral);
          }
        }
      }
      x += w + (hash(i, 24) < 0.2 ? 2 : 0);
      i++;
    }
  };

  /** Pines along the aurora night. */
  const drawPines = (frame: WorldFrame, wx: number, toWorld: (px: number) => number) => {
    const zone = frame.zones[3];
    if (!zone) return;
    const depth = 0.8;
    const start = (toWorld(zone.start) - W * 0.5) * depth;
    const end = (toWorld(zone.start + zone.size) + W * 0.2) * depth + W;
    const shift = wx * depth;
    for (let i = 0, x = start; x < end; i++, x += 9 + hash(i, 31) * 14) {
      const sx = Math.round(x - shift);
      if (sx < -10 || sx > W + 10) continue;
      const h = 10 + Math.round(hash(i, 32) * 12);
      for (let row = 0; row < h; row++) {
        const half = Math.round((row / h) * (h * 0.32)) + (row % 3 === 0 ? 0 : 1);
        px(sx - half, G - h + row - 1, half * 2 + 1, 1, row < 2 ? '#cfeee8' : '#0a2530');
      }
      px(sx, G - 2, 1, 2, '#2a1a1a');
    }
  };

  /** The neon grid floor under the synthwave sky. */
  const drawGrid = (amount: number, wx: number) => {
    if (amount < 0.03) return;
    const depthH = H - G;
    ctx.globalAlpha = amount;
    for (let k = 1; k <= 9; k++) {
      const y = G + Math.round(depthH * (k / 9) ** 1.8);
      px(0, y, W, 1, k < 3 ? '#ff7ac0' : '#ff3d8b');
    }
    // Lines run toward a vanishing point on the horizon; at the bottom they move with the ground
    const vx = W * 0.62;
    const first = Math.floor((-W * 3) / 22);
    for (let n = first; n * 22 < W * 4; n++) {
      const bottom = n * 22 - (wx % 22);
      for (let y = G + 1; y < H; y++) {
        const t = (y - G) / depthH;
        const x = vx + (bottom - vx) * (0.1 + 0.9 * t);
        if (x >= 0 && x < W) px(x, y, 1, 1, '#ff3d8b');
      }
    }
    ctx.globalAlpha = 1;
  };

  /** Fireworks over the finish. */
  const updateFireworks = (amount: number, time: number, dt: number, celebrate: boolean) => {
    if (celebrate && !finaleFired) {
      finaleFired = true;
      for (let i = 0; i < 4; i++) burst(W * (0.35 + i * 0.15), G * (0.22 + (i % 2) * 0.12), time + i * 0.25);
    }
    if (amount > 0.35 && time > nextBurst) {
      nextBurst = time + 0.55 + Math.random() * 0.9;
      burst(W * (0.25 + Math.random() * 0.6), G * (0.15 + Math.random() * 0.3), time);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      const age = time - p.born;
      if (age < 0) continue;
      if (age > p.life) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 18 * dt;
      p.vx *= 0.985;
      ctx.globalAlpha = (1 - age / p.life) * Math.max(amount, 0.3);
      px(p.x, p.y, 1, 1, p.color);
      if (age < p.life * 0.5) px(p.x - p.vx * 0.04, p.y - p.vy * 0.04, 1, 1, p.color);
    }
    ctx.globalAlpha = 1;
  };

  function burst(x: number, y: number, at: number) {
    const color = FIREWORK[Math.floor(Math.random() * FIREWORK.length)];
    const count = 26;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const speed = 22 + Math.random() * 10;
      particles.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, born: at, life: 1.1 + Math.random() * 0.5, color });
    }
  }

  return {
    resize(width, height, dot) {
      D = dot;
      W = Math.ceil(width / D);
      H = Math.ceil(height / D);
      canvas.width = W;
      canvas.height = H;
      canvas.style.width = `${W * D}px`;
      canvas.style.height = `${H * D}px`;
      ctx.imageSmoothingEnabled = false;
      skyKey = '';
    },

    draw(frame, time) {
      const dt = lastTime ? Math.min(time - lastTime, 0.05) : 0;
      lastTime = time;
      const world = frame.mode === 'world';
      G = Math.round(H * (world ? 0.84 : 0.9));
      // The world's horizontal position, in dots (stacked pages travel a little slower)
      const toWorld = (p: number) => (p * (world ? 1 : 0.6)) / D;
      const wx = toWorld(frame.camera);

      // How much of each zone's sky is showing: each holds until late in its zone, then hands over
      const last = THEMES.length - 1;
      const z = Math.min(Math.max(frame.zone, 0), last);
      const i = Math.min(Math.floor(z), last);
      const t = i < last ? smooth(0.55, 1, z - i) : 0;
      const weights = THEMES.map((_, k) => (k === i ? 1 - t : k === i + 1 ? t : 0));
      const a = THEMES[i];
      const b = THEMES[Math.min(i + 1, last)];
      const blend = (key: 'far' | 'near' | 'fog' | 'rim' | 'ground') => mix(a[key], b[key], t);

      paintSky(a, b, t);
      ctx.drawImage(skyCanvas, 0, 0);
      drawStars(a.stars * (1 - t) + b.stars * t, time, wx);
      drawAurora(weights[3], time);
      drawCelestial(weights, frame.zone, time);
      drawClouds(weights[1] + weights[4], wx, time, weights[4] > weights[1] ? '#ffd0a0' : '#ffb3a0');
      drawBirds(weights[1] + weights[4] + weights[2] * 0.6, wx, time);

      // Mountains in fog, far then near
      const snow = weights[3] > 0.3 ? '#cfeee8' : null;
      drawRange(wx, 0.12, 3, G * 0.12, G * 0.32, blend('far'), blend('rim'), snow);
      drawFog(blend('fog'), time, 1);
      drawRange(wx, 0.28, 9, G * 0.04, G * 0.18, blend('near'), mix(blend('rim'), blend('near'), 0.5), null);
      drawFog(blend('fog'), time + 3, 0.6);

      drawCity(frame, wx, time, toWorld);
      drawPines(frame, wx, toWorld);

      // The ground, and the trace along it
      px(0, G, W, H - G, blend('ground'));
      drawGrid(weights[2], wx);
      for (let x = 0; x < W; x++) if ((Math.floor(x + wx) % 4) === 0) px(x, G + 2, 1, (Math.floor(x + wx) % 16) === 0 ? 3 : 1, PALETTE.tick);

      // Pipes at the start of each section, coins along the way
      const pipes = frame.zones.slice(1).map((zone) => Math.round(toWorld(zone.start) - W * 0.08));
      const PIPE_H = PIPE.length;
      let traceY = G;
      for (let x = 0; x < W; x++) {
        const at = x + wx;
        const onPipe = pipes.some((p) => at >= p && at < p + 12);
        const y = onPipe ? G - PIPE_H : G;
        if (y !== traceY) px(x, Math.min(y, traceY), 1, Math.abs(y - traceY) + 1, PALETTE.gold);
        px(x, y, 1, 1, PALETTE.gold);
        traceY = y;
      }
      for (const p of pipes) {
        const sx = p - wx;
        if (sx > -14 && sx < W + 2) art(PIPE, sx, G - PIPE_H + 1);
      }

      // Golden hour: a frisbee floats across the sky; the race car speeds along the road
      if (weights[4] > 0.05) {
        ctx.globalAlpha = weights[4];
        const k = (time % 6) / 6;
        const fx = W * (1.05 - k * 1.15);
        const fy = G * (0.5 - Math.sin(k * Math.PI) * 0.32);
        const spin = Math.floor(time * 10) % 2;
        px(fx - 3, fy, 7, 1, '#f4f4f5');
        px(fx - 2, fy - 1, 5, 1, spin ? '#f4f4f5' : PALETTE.mint);
        px(fx - 1, fy + 1, 3, 1, '#c8c8d0');
        const zone = frame.zones[4];
        if (zone) {
          const span = W + 60;
          let cx = (toWorld(zone.start) + W - time * 32 - wx) % span;
          if (cx < 0) cx += span;
          cx -= 30;
          art(CAR, cx, G - CAR.length + 1);
          for (let d = 0; d < 3; d++) px(cx + 15 + d * 3, G - 2 + (d % 2), 2, 1, PALETTE.goldDim);
        }
        ctx.globalAlpha = 1;
      }

      // The finish: a flag and a little castle at the very end of the world
      const end = toWorld(frame.length) + W;
      const flagX = Math.round(end - W * 0.2);
      const castleX = Math.round(end - W * 0.11);
      const arrive = smooth(end - W * 2, end - W, wx + W);
      const flagSX = flagX - wx;
      if (flagSX < W + 20) {
        const poleH = Math.round(G * 0.42);
        px(flagSX, G - poleH, 1, poleH, '#d7d9de');
        px(flagSX - 1, G - poleH - 2, 3, 2, PALETTE.gold);
        const flagY = Math.round(G - 6 - (poleH - 10) * arrive);
        for (let r = 0; r < 6; r++) px(flagSX + 1, flagY + r, 8 - Math.abs(r - 2.5) * 1.4, 1, r < 3 ? PALETTE.coral : PALETTE.coralDark);
        const cs = castleX - wx;
        const ch = Math.round(G * 0.16);
        px(cs, G - ch, 30, ch, '#2a1447');
        for (let c = 0; c < 30; c += 6) px(cs + c, G - ch - 3, 3, 3, '#2a1447');
        px(cs + 11, G - 10, 8, 10, '#050509');
        px(cs + 4, G - ch + 4, 2, 3, PALETTE.gold);
        px(cs + 24, G - ch + 4, 2, 3, PALETTE.gold);
      }
      updateFireworks(weights[5], time, dt, arrive > 0.97 && world);

      // The runner, near the left of the screen; at the end of the world it walks on to the flag
      let runnerSX = Math.round(W * (world ? 0.2 : 0.14));
      if (flagSX < W) runnerSX = Math.round(runnerSX + (flagSX - 10 - runnerSX) * arrive);
      const runnerX = wx + runnerSX;
      let lift = 0;
      for (const p of pipes) {
        const dx = runnerX + SPRITE_W / 2 - (p + 6);
        if (Math.abs(dx) < 18) lift = Math.max(lift, (PIPE_H + 5) * (1 - (dx / 18) ** 2));
      }

      // Coins: a row along the way, and an arc over every pipe
      const coins: { x: number; y: number; key: string }[] = [];
      for (let x = 90, n = 0; x < end - W * 0.4; x += 64, n++) {
        if (pipes.some((p) => Math.abs(x - p - 6) < 26)) continue;
        coins.push({ x, y: G - 15, key: `w-${n}` });
      }
      pipes.forEach((p, n) => [-8, 0, 8].forEach((o, m) => coins.push({ x: p + 6 + o, y: G - PIPE_H - 12 - (m === 1 ? 4 : 0), key: `p-${n}-${m}` })));
      for (const coin of coins) {
        if (prevRunner !== null && runnerX > prevRunner && coin.x > prevRunner + 2 && coin.x <= runnerX + 6 && runnerX - prevRunner < W) {
          if (frame.mode !== 'still' && collectCoin(coin.key)) sparkles.push({ x: coin.x, y: coin.y, born: time });
        }
        if (hasCoin(coin.key)) continue;
        const sx = coin.x - wx;
        if (sx < -6 || sx > W + 6) continue;
        const c = COIN[[0, 1, 2, 1][Math.floor(time * 6 + coin.x) % 4]];
        art(c, sx - Math.floor(c[0].length / 2), coin.y + Math.round(Math.sin(time * 2 + coin.x) * 1.2));
      }
      prevRunner = runnerX;

      for (let s = sparkles.length - 1; s >= 0; s--) {
        const age = time - sparkles[s].born;
        if (age > 0.5) {
          sparkles.splice(s, 1);
          continue;
        }
        const r = 2 + age * 14;
        const sx = sparkles[s].x - wx;
        ctx.globalAlpha = 1 - age / 0.5;
        for (let k = 0; k < 4; k++) px(sx + Math.cos(k * Math.PI / 2) * r, sparkles[s].y + Math.sin(k * Math.PI / 2) * r, 1, 1, PALETTE.gold);
        ctx.globalAlpha = 1;
      }

      // Runs while the camera moves, stands once it stops
      if (frame.mode !== 'still' && Math.abs(frame.camera - lastCamera) > 0.2) stillSince = time;
      lastCamera = frame.camera;
      const running = time - stillSince < 0.12;
      const sprite = running ? (Math.floor(runnerX / 3) % 2 ? RUN_A : RUN_B) : STAND;
      art(sprite, runnerSX, G - SPRITE_H - Math.round(lift) + 1, frame.dir < 0);
    },
  };
}
