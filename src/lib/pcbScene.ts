/**
 * The hero's 3D circuit board (three.js): a one-of-a-kind handheld built around Hrushi's interests.
 *
 * - Video games: a glowing pixel screen playing the site's runner game, a D-pad, A/B and
 *   Start/Select. The A button presses whenever the runner jumps.
 * - Vibe coding: the screen drops into a terminal now and then; the main chip reads "VIBE CODED".
 * - Ultimate frisbee: a disc docked in a silkscreened end zone, which takes off now and then, loops
 *   around the board and lands back in its dock.
 * - Golf: a mounting hole made into a cup with a waving flag, a dimpled ball on a gold tee, a putting line.
 * - Football: the crystal oscillator is a little leather football on silkscreened yard lines.
 * - Basketball: a basketball trackball inside a silkscreened three-point arc.
 *
 * Gold traces carry pulses of light out from the main chip. The board leans toward the pointer,
 * drifts as the page scrolls, and casts a soft shadow. Everything is built in code; this module
 * loads on its own (components/HeroBoard.tsx), so three.js never delays first paint.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PALETTE } from './palette';
import { COIN, drawArt, drawText, RUN_A, RUN_B, SPRITE_H } from './pixelArt';

export interface BoardScene {
  resize: (width: number, height: number) => void;
  /** Draws a frame. `pointer` is -1..1 on each axis; `scroll` is how far the hero has scrolled (0..1); `enter` is the entrance, 0..1. */
  render: (time: number, pointer: [number, number], scroll: number, enter: number) => void;
  dispose: () => void;
}

// Board size, in scene units (x across, z toward the viewer)
const BW = 4.2;
const BD = 2.8;
const BT = 0.12;

/** Artwork resolution: canvas pixels per scene unit. */
const ART = 420;
const GOLD = '#e2b04a';

/** Scene (x, z) on the board's top face to artwork pixels. */
const toArt = (x: number, z: number): [number, number] => [(x + BW / 2) * ART, (z + BD / 2) * ART];

// Where everything sits
const SCREEN = { x: -0.55, z: -0.28, w: 1.62, d: 1.0 };
const CHIP = { x: 0.92, z: -0.5, size: 0.66 };
const DPAD = { x: -1.5, z: 0.78 };
const BUTTON_A = { x: -0.18, z: 0.7 };
const BUTTON_B = { x: -0.56, z: 0.9 };
const START = { x: -1.02, z: 1.12 };
const SELECT = { x: -1.38, z: 1.12 };
const BALL = { x: 1.62, z: 0.6 };
const FOOTBALL = { x: 0.72, z: 0.62 };
const DISC = { x: 1.58, z: -0.5 };
const CUP = { x: 1.88, z: -1.18 };
const GOLF_BALL = { x: 1.3, z: -1.02 };
const HEADER = { x0: -1.62, z: -1.16, count: 9, pitch: 0.2 };
const USB = { x: -2.02, z: 0.05 };
const HOLES: [number, number][] = [
  [-1.88, -1.18],
  [-1.88, 1.18],
  [1.88, 1.18],
];

function seeded(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

/** Draws a path of (x, z) scene points onto the artwork. */
function polyline(g: CanvasRenderingContext2D, points: [number, number][]) {
  g.beginPath();
  points.forEach(([x, z], i) => {
    const [px, py] = toArt(x, z);
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  });
  g.stroke();
}

/** The copper (gold-plated) layer and the silkscreen, drawn as two masks for the board's top face. */
function drawArtwork() {
  const w = BW * ART;
  const h = BD * ART;

  // ── Copper ──
  const traces = document.createElement('canvas');
  traces.width = w;
  traces.height = h;
  const t = traces.getContext('2d')!;
  t.strokeStyle = '#fff';
  t.fillStyle = '#fff';
  t.lineCap = 'round';
  t.lineJoin = 'round';
  const next = seeded(9);

  const via = (x: number, z: number) => {
    const [px, py] = toArt(x, z);
    t.beginPath();
    t.arc(px, py, 11, 0, Math.PI * 2);
    t.fill();
    t.save();
    t.globalCompositeOperation = 'destination-out';
    t.beginPath();
    t.arc(px, py, 4.5, 0, Math.PI * 2);
    t.fill();
    t.restore();
  };

  // Escape routing out of the main chip: a short stub, a 45° jog, a straight run, a via
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < 8; i++) {
      const a = (i + 0.5) / 8 - 0.5;
      const half = CHIP.size / 2 + 0.05;
      const [nx, nz] = [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ][side];
      const x0 = CHIP.x + (nx ? nx * half : a * CHIP.size * 0.8);
      const z0 = CHIP.z + (nz ? nz * half : a * CHIP.size * 0.8);
      const out = 0.08 + next() * 0.1;
      const jog = (next() - 0.5) * 0.22;
      const run = 0.15 + next() * 0.45;
      const x1 = x0 + nx * out;
      const z1 = z0 + nz * out;
      const x2 = x1 + (nx ? nx * Math.abs(jog) : jog);
      const z2 = z1 + (nz ? nz * Math.abs(jog) : jog);
      const x3 = Math.max(-1.95, Math.min(1.95, x2 + nx * run));
      const z3 = Math.max(-1.25, Math.min(1.25, z2 + nz * run));
      t.lineWidth = next() < 0.2 ? 10 : 6;
      polyline(t, [
        [x0, z0],
        [x1, z1],
        [x2, z2],
        [x3, z3],
      ]);
      if (next() < 0.55) via(x3, z3);
    }
  }

  // The controls and the screen, each wired back to the chip
  t.lineWidth = 7;
  const wire = (points: [number, number][]) => {
    polyline(t, points);
    via(points[points.length - 1][0], points[points.length - 1][1]);
  };
  wire([[DPAD.x, DPAD.z], [DPAD.x, 0.32], [-1.2, 0.32], [CHIP.x - 0.6, 0.32], [CHIP.x - 0.45, 0.17], [CHIP.x - 0.2, 0.17]]);
  wire([[BUTTON_A.x, BUTTON_A.z], [BUTTON_A.x + 0.28, BUTTON_A.z - 0.28], [CHIP.x - 0.1, 0.42], [CHIP.x - 0.1, 0.12]]);
  wire([[BUTTON_B.x, BUTTON_B.z], [BUTTON_B.x + 0.18, 0.52], [CHIP.x - 0.02, 0.52], [CHIP.x + 0.06, 0.44], [CHIP.x + 0.06, 0.12]]);
  wire([[BALL.x, BALL.z], [BALL.x - 0.3, BALL.z - 0.3], [CHIP.x + 0.25, 0.3], [CHIP.x + 0.25, 0.12]]);
  for (let i = 0; i < 6; i++) {
    const z = SCREEN.z - 0.25 + i * 0.1;
    polyline(t, [
      [SCREEN.x + SCREEN.w / 2, z],
      [CHIP.x - CHIP.size / 2 - 0.12, z],
      [CHIP.x - CHIP.size / 2 - 0.05, Math.max(z, CHIP.z - 0.28)],
    ]);
  }

  // A wide power trace in from the USB port, and a ground ring around the edge
  t.lineWidth = 22;
  polyline(t, [
    [USB.x + 0.22, USB.z],
    [-1.62, USB.z],
    [-1.62, -0.85],
    [SCREEN.x - 0.4, -0.85],
  ]);
  t.lineWidth = 8;
  t.strokeRect(36, 36, w - 72, h - 72);

  // Pads: chip pins, header, mounting holes, and the golf cup's rim
  const pad = (x: number, z: number, pw: number, pd: number) => {
    const [px, py] = toArt(x, z);
    t.fillRect(px - (pw * ART) / 2, py - (pd * ART) / 2, pw * ART, pd * ART);
  };
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8 - 0.5) * CHIP.size * 0.8;
    const half = CHIP.size / 2 + 0.05;
    pad(CHIP.x + a, CHIP.z - half, 0.035, 0.1);
    pad(CHIP.x + a, CHIP.z + half, 0.035, 0.1);
    pad(CHIP.x - half, CHIP.z + a, 0.1, 0.035);
    pad(CHIP.x + half, CHIP.z + a, 0.1, 0.035);
  }
  for (let i = 0; i < HEADER.count; i++) {
    const [hx, hy] = toArt(HEADER.x0 + i * HEADER.pitch, HEADER.z);
    t.beginPath();
    t.arc(hx, hy, 20, 0, Math.PI * 2);
    t.fill();
  }
  for (const [x, z] of [...HOLES, [CUP.x, CUP.z] as [number, number]]) {
    const [hx, hy] = toArt(x, z);
    t.beginPath();
    t.arc(hx, hy, 48, 0, Math.PI * 2);
    t.fill();
  }

  // ── Silkscreen ──
  const silk = document.createElement('canvas');
  silk.width = w;
  silk.height = h;
  const s = silk.getContext('2d')!;
  s.strokeStyle = '#fff';
  s.fillStyle = '#fff';
  s.lineWidth = 5;
  s.lineCap = 'round';
  const mono = (size: number, weight = 600) => `${weight} ${size}px "JetBrains Mono Variable", ui-monospace, monospace`;
  const label = (str: string, x: number, z: number, size = 30, align: CanvasTextAlign = 'center') => {
    const [px, py] = toArt(x, z);
    s.font = mono(size);
    s.textAlign = align;
    s.textBaseline = 'middle';
    s.fillText(str, px, py);
  };

  // Basketball: a three-point arc and the key, with the ball sitting at the rim
  {
    const [bx, by] = toArt(BALL.x, BALL.z);
    s.beginPath();
    s.arc(bx + 0.12 * ART, by, 0.52 * ART, Math.PI * 0.55, Math.PI * 1.45);
    s.stroke();
    const [kx, ky] = toArt(BALL.x - 0.18, BALL.z - 0.16);
    s.strokeRect(kx, ky, 0.48 * ART, 0.32 * ART);
    s.beginPath();
    s.arc(kx, by, 0.16 * ART, Math.PI * 0.5, Math.PI * 1.5);
    s.stroke();
    label('3PT', BALL.x - 0.3, BALL.z + 0.5, 24);
  }

  // Football: a little field with yard lines and hash marks under the crystal
  {
    const [fx, fy] = toArt(FOOTBALL.x - 0.42, FOOTBALL.z - 0.2);
    s.strokeRect(fx, fy, 0.84 * ART, 0.4 * ART);
    for (let i = 1; i < 10; i++) {
      const x = fx + i * 0.084 * ART;
      s.beginPath();
      s.moveTo(x, fy);
      s.lineTo(x, fy + 0.4 * ART);
      s.stroke();
    }
    label('50', FOOTBALL.x, FOOTBALL.z + 0.28, 24);
  }

  // Ultimate frisbee: an end zone around the disc's dock
  {
    const [ex, ey] = toArt(DISC.x - 0.34, DISC.z - 0.28);
    s.strokeRect(ex, ey, 0.68 * ART, 0.56 * ART);
    s.save();
    s.beginPath();
    s.rect(ex, ey, 0.68 * ART, 0.56 * ART);
    s.clip();
    s.lineWidth = 3;
    for (let i = -6; i < 14; i++) {
      s.beginPath();
      s.moveTo(ex + i * 22, ey);
      s.lineTo(ex + i * 22 + 0.56 * ART, ey + 0.56 * ART);
      s.stroke();
    }
    s.restore();
    label('ENDZONE', DISC.x, DISC.z + 0.38, 24);
  }

  // Golf: a green around the cup, and a dotted putting line from the ball
  {
    const [cx, cy] = toArt(CUP.x - 0.25, CUP.z + 0.06);
    s.beginPath();
    s.ellipse(cx, cy, 0.42 * ART, 0.2 * ART, -0.15, 0, Math.PI * 2);
    s.stroke();
    s.setLineDash([2, 18]);
    s.lineWidth = 7;
    const [gx, gy] = toArt(GOLF_BALL.x, GOLF_BALL.z);
    const [hx, hy] = toArt(CUP.x, CUP.z);
    s.beginPath();
    s.moveTo(gx, gy);
    s.quadraticCurveTo((gx + hx) / 2, gy - 40, hx, hy);
    s.stroke();
    s.setLineDash([]);
    s.lineWidth = 5;
    label('PAR 3', CUP.x - 0.55, CUP.z + 0.02, 24);
  }

  // The console's labels
  {
    const [sx, sy] = toArt(SCREEN.x - SCREEN.w / 2 - 0.06, SCREEN.z - SCREEN.d / 2 - 0.06);
    s.strokeRect(sx, sy, (SCREEN.w + 0.12) * ART, (SCREEN.d + 0.12) * ART);
    label('A', BUTTON_A.x + 0.2, BUTTON_A.z + 0.14, 30);
    label('B', BUTTON_B.x + 0.2, BUTTON_B.z + 0.14, 30);
    label('START', START.x, START.z + 0.12, 20);
    label('SELECT', SELECT.x, SELECT.z + 0.12, 20);
    label('HB-27 HANDHELD', SCREEN.x, SCREEN.z - SCREEN.d / 2 - 0.16, 26);
    label('REV A', -1.82, -0.62, 22, 'left');
    s.font = '800 60px "Bricolage Grotesque Variable", sans-serif';
    s.textAlign = 'right';
    s.textBaseline = 'middle';
    const [nx, ny] = toArt(1.42, 1.18);
    s.fillText('HRUSHI BHATT', nx, ny);
  }

  return { traces, silk };
}

/** The main chip's top marking. */
function chipLabel() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#17171a';
  g.fillRect(0, 0, 512, 512);
  g.fillStyle = '#74747c';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '700 104px "JetBrains Mono Variable", ui-monospace, monospace';
  g.fillText('HB-27', 256, 230);
  g.font = '600 46px "JetBrains Mono Variable", ui-monospace, monospace';
  g.fillText('VIBE CODED', 256, 330);
  g.beginPath();
  g.arc(70, 70, 24, 0, Math.PI * 2);
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** A sphere texture: basketball seams on orange leather, or golf-ball dimples. */
function ballTexture(kind: 'basketball' | 'golf') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d')!;
  if (kind === 'basketball') {
    g.fillStyle = '#d4652a';
    g.fillRect(0, 0, 512, 256);
    // Pebbled leather
    const next = seeded(5);
    g.fillStyle = 'rgba(0,0,0,0.12)';
    for (let i = 0; i < 2600; i++) g.fillRect(next() * 512, next() * 256, 2, 2);
    g.strokeStyle = '#1a0f0a';
    g.lineWidth = 7;
    for (const x of [0, 128, 256, 384, 512]) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 256);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(0, 128);
    g.lineTo(512, 128);
    g.stroke();
    for (const offset of [0, 256]) {
      g.beginPath();
      for (let x = 0; x <= 256; x += 4) {
        const y = 128 + Math.sin((x / 256) * Math.PI) * 90 * (offset ? -1 : 1);
        if (x === 0) g.moveTo(offset + x, y);
        else g.lineTo(offset + x, y);
      }
      g.stroke();
    }
  } else {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#4a4a4a';
    for (let y = 8; y < 256; y += 16) {
      for (let x = (y / 16) % 2 ? 8 : 0; x < 512; x += 16) {
        g.beginPath();
        g.arc(x, y, 5, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = kind === 'basketball' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

/**
 * The handheld's screen: 128×72 dots of the site's runner game (a city scrolling past, coins, a
 * jump every so often), switching to a terminal now and then. Returns when the runner jumps, so
 * the board's A button can press along.
 */
function createScreen() {
  const W = 128;
  const H = 72;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;

  const next = seeded(21);
  const buildings = Array.from({ length: 40 }, () => ({ w: 6 + Math.floor(next() * 7), h: 4 + Math.floor(next() * 14) }));
  const skyline: number[] = [];
  buildings.forEach((b) => {
    for (let i = 0; i < b.w; i++) skyline.push(b.h);
  });
  const sky = ['#1a0b33', '#341350', '#7d2574', '#b8326a', '#ef5f5a'];
  const ground = 60;
  const LINES = ['> VIBE CODING', '> BUILD OK', '> SHIP IT'];
  const GAME = 9;
  const TERMINAL = 5;

  let lastDraw = -1;
  let jumping = false;

  return {
    texture,
    /** Redraws at about 15 fps; returns whether the runner is jumping (the A button is held). */
    update(time: number) {
      const cycle = time % (GAME + TERMINAL);
      if (time - lastDraw < 1 / 15) return jumping;
      lastDraw = time;

      if (cycle >= GAME) {
        // Terminal: lines typed out one character at a time, then a blinking cursor
        jumping = false;
        g.fillStyle = '#08080a';
        g.fillRect(0, 0, W, H);
        let chars = Math.floor((cycle - GAME) * 16);
        let y = 8;
        for (const line of LINES) {
          const shown = line.slice(0, Math.max(0, chars));
          chars -= line.length + 3;
          drawText(g, shown, 6, y, line === LINES[0] ? PALETTE.mint : PALETTE.gold);
          if (chars < 0) {
            if (Math.floor(time * 3) % 2) g.fillRect(6 + shown.length * 4, y, 3, 5);
            break;
          }
          y += 9;
        }
        texture.needsUpdate = true;
        return jumping;
      }

      // Game: sunset bands, a scrolling skyline outlined by the gold trace, coins, the runner
      for (let y = 0; y < ground; y++) {
        g.fillStyle = sky[Math.min(sky.length - 1, Math.floor((y / ground) * sky.length))];
        g.fillRect(0, y, W, 1);
      }
      const scroll = Math.floor(time * 24);
      for (let x = 0; x < W; x++) {
        const h = skyline[(x + scroll) % skyline.length];
        g.fillStyle = '#1a0b30';
        g.fillRect(x, ground - h, 1, h);
        g.fillStyle = PALETTE.gold;
        g.fillRect(x, ground - h, 1, 1);
        const prev = skyline[(x + scroll - 1 + skyline.length) % skyline.length];
        if (prev !== h) g.fillRect(x, ground - Math.max(h, prev), 1, Math.abs(h - prev) + 1);
        if ((x + scroll) % 3 === 0 && h > 6) {
          for (let wy = ground - h + 3; wy < ground - 2; wy += 3) {
            if (((x + scroll) * 7 + wy * 3) % 5 === 0) {
              g.fillStyle = '#b8873a';
              g.fillRect(x, wy, 1, 1);
            }
          }
        }
      }
      g.fillStyle = '#0e0e10';
      g.fillRect(0, ground + 1, W, H - ground - 1);
      for (let x = (-scroll % 4) + 4; x < W; x += 4) {
        g.fillStyle = '#2a2a30';
        g.fillRect(x, ground + 3, 1, 1);
      }

      // Coins drift by; the runner jumps for each one
      const coinX = W - (((time * 40) % 70) / 70) * (W + 20);
      const frame = COIN[Math.floor(time * 6) % 3];
      drawArt(g, frame, coinX, ground - 26);
      const phase = (time % 1.75) / 1.75;
      jumping = phase > 0.55 && phase < 0.95;
      const hop = jumping ? Math.sin(((phase - 0.55) / 0.4) * Math.PI) * 16 : 0;
      const runnerY = ground - SPRITE_H - hop;
      drawArt(g, Math.floor(time * 8) % 2 ? RUN_A : RUN_B, 22, runnerY);
      drawText(g, 'HB-27', 4, 4, PALETTE.ink);
      drawText(g, `${String(Math.floor(time * 7) * 10).padStart(5, '0')}`, W - 24, 4, PALETTE.gold);

      texture.needsUpdate = true;
      return jumping;
    },
  };
}

export function createBoardScene(canvas: HTMLCanvasElement): BoardScene | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envMap;
  scene.environmentIntensity = 0.75;

  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);

  // Lights: a warm key with soft shadows, a mint rim from behind, a coral kick from below
  const key = new THREE.DirectionalLight('#fff3e0', 2.4);
  key.position.set(-3, 6, 3);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
  key.shadow.radius = 6;
  key.shadow.bias = -0.0005;
  scene.add(key);
  const rim = new THREE.DirectionalLight(PALETTE.mint, 1.6);
  rim.position.set(4, 2, -4);
  scene.add(rim);
  const kick = new THREE.PointLight(PALETTE.coral, 6, 12, 2);
  kick.position.set(2.5, -1.2, 2.5);
  scene.add(kick);

  // A floor that only shows the board's shadow
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.5 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.9;
  floor.receiveShadow = true;
  scene.add(floor);

  const board = new THREE.Group();
  board.rotation.order = 'YXZ';
  scene.add(board);
  const disposables: { dispose: () => void }[] = [envMap, pmrem, floor.geometry, floor.material as THREE.Material];
  const track = <T extends { dispose: () => void }>(x: T) => {
    disposables.push(x);
    return x;
  };

  // ── The board: a rounded slab of purple solder mask ──
  const r = 0.12;
  const shape = new THREE.Shape();
  shape.moveTo(-BW / 2 + r, -BD / 2);
  shape.lineTo(BW / 2 - r, -BD / 2);
  shape.quadraticCurveTo(BW / 2, -BD / 2, BW / 2, -BD / 2 + r);
  shape.lineTo(BW / 2, BD / 2 - r);
  shape.quadraticCurveTo(BW / 2, BD / 2, BW / 2 - r, BD / 2);
  shape.lineTo(-BW / 2 + r, BD / 2);
  shape.quadraticCurveTo(-BW / 2, BD / 2, -BW / 2, BD / 2 - r);
  shape.lineTo(-BW / 2, -BD / 2 + r);
  shape.quadraticCurveTo(-BW / 2, -BD / 2, -BW / 2 + r, -BD / 2);
  const slabGeometry = track(new THREE.ExtrudeGeometry(shape, { depth: BT, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 }));
  slabGeometry.rotateX(-Math.PI / 2);
  const slab = new THREE.Mesh(
    slabGeometry,
    track(new THREE.MeshPhysicalMaterial({ color: PALETTE.solderMask, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.3 })),
  );
  slab.castShadow = true;
  slab.receiveShadow = true;
  board.add(slab);

  // Copper, silkscreen and the light pulses, as layers just above the top face
  const art = drawArtwork();
  const traceTex = track(new THREE.CanvasTexture(art.traces));
  const silkTex = track(new THREE.CanvasTexture(art.silk));
  for (const tex of [traceTex, silkTex]) tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const top = BT + 0.013;
  const layer = (material: THREE.Material, lift: number) => {
    const geometry = track(new THREE.PlaneGeometry(BW, BD));
    geometry.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = top + lift;
    mesh.receiveShadow = true;
    board.add(mesh);
  };
  layer(track(new THREE.MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: 0.32, alphaMap: traceTex, transparent: true })), 0.001);
  layer(track(new THREE.MeshStandardMaterial({ color: '#f4f4f5', roughness: 0.85, alphaMap: silkTex, transparent: true })), 0.002);
  const chipUv = new THREE.Vector2((CHIP.x + BW / 2) / BW, 1 - (CHIP.z + BD / 2) / BD);
  const pulseMaterial = track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uMap: { value: traceTex }, uTime: { value: 0 }, uColor: { value: new THREE.Color(PALETTE.gold) }, uCenter: { value: chipUv } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform sampler2D uMap; uniform float uTime; uniform vec3 uColor; uniform vec2 uCenter; varying vec2 vUv;
        void main() {
          float copper = texture2D(uMap, vUv).g;
          // Pulses ripple outward from the main chip, like signals leaving its pins
          float r = length((vUv - uCenter) * vec2(1.5, 1.0));
          float wave = smoothstep(0.035, 0.0, abs(fract(r * 2.2 - uTime * 0.45) - 0.5) - 0.44);
          float glow = copper * wave;
          gl_FragColor = vec4(uColor * glow * 1.6, glow);
        }`,
    }),
  );
  layer(pulseMaterial, 0.003);

  // ── Materials ──
  const black = track(new THREE.MeshStandardMaterial({ color: '#17171a', roughness: 0.55 }));
  const rubber = track(new THREE.MeshStandardMaterial({ color: '#2a2a2f', roughness: 0.8 }));
  const silver = track(new THREE.MeshStandardMaterial({ color: '#d7d9de', metalness: 1, roughness: 0.22 }));
  const goldMetal = track(new THREE.MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: 0.28 }));
  const white = track(new THREE.MeshStandardMaterial({ color: '#f4f4f5', roughness: 0.4 }));
  const coral = track(new THREE.MeshPhysicalMaterial({ color: PALETTE.coral, roughness: 0.25, clearcoat: 0.8 }));
  const gold = track(new THREE.MeshPhysicalMaterial({ color: PALETTE.gold, roughness: 0.25, clearcoat: 0.8 }));
  const tan = track(new THREE.MeshStandardMaterial({ color: '#c79a62', roughness: 0.6 }));
  const box = (w: number, h: number, d: number) => track(new THREE.BoxGeometry(w, h, d));
  const place = <T extends THREE.Object3D>(object: T, x: number, y: number, z: number) => {
    object.position.set(x, top + y, z);
    object.traverse((o) => {
      o.castShadow = true;
      o.receiveShadow = true;
    });
    board.add(object);
    return object;
  };

  // ── Video games: the screen, D-pad, A/B, Start/Select ──
  const screen = createScreen();
  disposables.push(screen.texture);
  place(new THREE.Mesh(box(SCREEN.w, 0.07, SCREEN.d), black), SCREEN.x, 0.035, SCREEN.z);
  const glassGeometry = track(new THREE.PlaneGeometry(SCREEN.w - 0.18, (SCREEN.w - 0.18) * (72 / 128)));
  glassGeometry.rotateX(-Math.PI / 2);
  const glass = new THREE.Mesh(glassGeometry, track(new THREE.MeshBasicMaterial({ map: screen.texture, toneMapped: false })));
  glass.position.set(SCREEN.x, top + 0.072, SCREEN.z - 0.02);
  board.add(glass);
  // A faint glow the screen casts onto the board around it
  const screenLight = new THREE.PointLight(PALETTE.coral, 1.2, 1.6, 2);
  screenLight.position.set(SCREEN.x, top + 0.4, SCREEN.z);
  board.add(screenLight);

  const dpad = new THREE.Group();
  dpad.add(new THREE.Mesh(box(0.46, 0.08, 0.15), rubber));
  dpad.add(new THREE.Mesh(box(0.15, 0.08, 0.46), rubber));
  const dpadBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.3, 0.3, 0.02, 40)), black);
  dpadBase.position.y = -0.04;
  dpad.add(dpadBase);
  place(dpad, DPAD.x, 0.06, DPAD.z);

  const buttonGeometry = track(new THREE.CylinderGeometry(0.13, 0.135, 0.08, 40));
  const buttonA = place(new THREE.Mesh(buttonGeometry, coral), BUTTON_A.x, 0.05, BUTTON_A.z);
  place(new THREE.Mesh(buttonGeometry, gold), BUTTON_B.x, 0.05, BUTTON_B.z);
  const pill = track(new THREE.CapsuleGeometry(0.035, 0.16, 6, 12));
  pill.rotateZ(Math.PI / 2);
  for (const p of [START, SELECT]) {
    const mesh = place(new THREE.Mesh(pill, rubber), p.x, 0.03, p.z);
    mesh.rotation.y = -0.45;
  }

  // ── The main chip ──
  place(new THREE.Mesh(box(CHIP.size, 0.1, CHIP.size), black), CHIP.x, 0.06, CHIP.z);
  const labelGeometry = track(new THREE.PlaneGeometry(CHIP.size * 0.98, CHIP.size * 0.98));
  labelGeometry.rotateX(-Math.PI / 2);
  place(new THREE.Mesh(labelGeometry, track(new THREE.MeshStandardMaterial({ map: track(chipLabel()), roughness: 0.6 }))), CHIP.x, 0.111, CHIP.z);
  const pins = new THREE.InstancedMesh(box(0.11, 0.03, 0.035), silver, 32);
  const m = new THREE.Matrix4();
  let n = 0;
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8 - 0.5) * CHIP.size * 0.8;
    const half = CHIP.size / 2 + 0.05;
    for (const [x, z, turn] of [
      [CHIP.x + a, CHIP.z - half, true],
      [CHIP.x + a, CHIP.z + half, true],
      [CHIP.x - half, CHIP.z + a, false],
      [CHIP.x + half, CHIP.z + a, false],
    ] as [number, number, boolean][]) {
      m.makeRotationY(turn ? Math.PI / 2 : 0);
      m.setPosition(x, top + 0.03, z);
      pins.setMatrixAt(n++, m);
    }
  }
  pins.castShadow = true;
  board.add(pins);

  // ── Basketball: a trackball in a socket ──
  place(new THREE.Mesh(track(new THREE.TorusGeometry(0.25, 0.035, 12, 48)), black), BALL.x, 0.03, BALL.z).rotation.x = Math.PI / 2;
  const basketball = place(
    new THREE.Mesh(track(new THREE.SphereGeometry(0.22, 48, 32)), track(new THREE.MeshStandardMaterial({ map: track(ballTexture('basketball')), roughness: 0.75 }))),
    BALL.x,
    0.12,
    BALL.z,
  );

  // ── Football: the crystal oscillator, in leather with laces ──
  const football = new THREE.Group();
  const leather = new THREE.Mesh(track(new THREE.SphereGeometry(0.15, 40, 24)), track(new THREE.MeshStandardMaterial({ color: '#7a3f22', roughness: 0.65 })));
  leather.scale.set(1.75, 0.72, 1);
  football.add(leather);
  const lace = new THREE.Mesh(box(0.16, 0.012, 0.014), white);
  lace.position.y = 0.105;
  football.add(lace);
  for (let i = -2; i <= 2; i++) {
    const stitch = new THREE.Mesh(box(0.012, 0.012, 0.05), white);
    stitch.position.set(i * 0.032, 0.104, 0);
    football.add(stitch);
  }
  football.rotation.y = 0.25;
  place(football, FOOTBALL.x, 0.11, FOOTBALL.z);

  // ── Ultimate frisbee: a disc in its dock, which takes off now and then ──
  const discProfile = [
    new THREE.Vector2(0, 0.026),
    new THREE.Vector2(0.12, 0.024),
    new THREE.Vector2(0.19, 0.016),
    new THREE.Vector2(0.215, 0.0),
    new THREE.Vector2(0.21, -0.03),
    new THREE.Vector2(0.195, -0.032),
    new THREE.Vector2(0.2, -0.004),
    new THREE.Vector2(0.18, 0.008),
    new THREE.Vector2(0, 0.01),
  ];
  const disc = new THREE.Group();
  disc.add(new THREE.Mesh(track(new THREE.LatheGeometry(discProfile, 48)), track(new THREE.MeshPhysicalMaterial({ color: '#f4f4f5', roughness: 0.3, clearcoat: 1, side: THREE.DoubleSide }))));
  const discRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.12, 0.008, 8, 48)), track(new THREE.MeshStandardMaterial({ color: PALETTE.mint, roughness: 0.4 })));
  discRing.rotation.x = Math.PI / 2;
  discRing.position.y = 0.026;
  disc.add(discRing);
  place(disc, DISC.x, 0.035, DISC.z);
  const dock = { x: DISC.x, y: top + 0.035, z: DISC.z };
  const dockAngle = Math.atan2(DISC.z, DISC.x);
  const dockRadius = Math.hypot(DISC.x, DISC.z);

  // ── Golf: a cup with a waving flag, and a ball on a tee ──
  const holeGeometry = track(new THREE.CircleGeometry(0.075, 24));
  holeGeometry.rotateX(-Math.PI / 2);
  const holeMaterial = track(new THREE.MeshBasicMaterial({ color: '#050506' }));
  for (const [x, z] of [...HOLES, [CUP.x, CUP.z] as [number, number]]) place(new THREE.Mesh(holeGeometry, holeMaterial), x, 0.006, z);
  place(new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.008, 0.62, 8)), silver), CUP.x, 0.31, CUP.z);
  const flagGeometry = track(new THREE.BufferGeometry());
  flagGeometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.2, -0.05, 0, 0, -0.1, 0], 3));
  flagGeometry.computeVertexNormals();
  const flag = place(new THREE.Mesh(flagGeometry, track(new THREE.MeshStandardMaterial({ color: PALETTE.coral, side: THREE.DoubleSide, roughness: 0.6 }))), CUP.x, 0.6, CUP.z);
  place(new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.01, 0.06, 12)), goldMetal), GOLF_BALL.x, 0.03, GOLF_BALL.z);
  const dimples = track(ballTexture('golf'));
  place(
    new THREE.Mesh(track(new THREE.SphereGeometry(0.07, 32, 24)), track(new THREE.MeshStandardMaterial({ color: '#f6f6f6', roughness: 0.35, bumpMap: dimples, bumpScale: 0.6 }))),
    GOLF_BALL.x,
    0.13,
    GOLF_BALL.z,
  );

  // ── Header, USB-C, LEDs, passives ──
  const headerX = HEADER.x0 + ((HEADER.count - 1) * HEADER.pitch) / 2;
  place(new THREE.Mesh(box(HEADER.count * HEADER.pitch, 0.1, 0.2), black), headerX, 0.05, HEADER.z);
  const headerPins = new THREE.InstancedMesh(box(0.045, 0.42, 0.045), goldMetal, HEADER.count);
  for (let i = 0; i < HEADER.count; i++) {
    m.makeTranslation(HEADER.x0 + i * HEADER.pitch, top + 0.2, HEADER.z);
    headerPins.setMatrixAt(i, m);
  }
  headerPins.castShadow = true;
  board.add(headerPins);
  place(new THREE.Mesh(box(0.42, 0.13, 0.34), silver), USB.x, 0.07, USB.z);

  const ledMaterials = [PALETTE.gold, PALETTE.mint, PALETTE.coral].map((color) =>
    track(new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2, roughness: 0.3 })),
  );
  ledMaterials.forEach((material, i) => place(new THREE.Mesh(box(0.1, 0.06, 0.07), material), 0.35 + i * 0.16, 0.03, -1.12));

  const next = seeded(3);
  const keepClear: [number, number, number, number][] = [
    [SCREEN.x, SCREEN.z, SCREEN.w / 2 + 0.12, SCREEN.d / 2 + 0.12],
    [CHIP.x, CHIP.z, 0.5, 0.5],
    [DPAD.x, DPAD.z, 0.36, 0.36],
    [BUTTON_A.x, BUTTON_A.z, 0.22, 0.22],
    [BUTTON_B.x, BUTTON_B.z, 0.22, 0.22],
    [BALL.x, BALL.z, 0.62, 0.36],
    [FOOTBALL.x, FOOTBALL.z, 0.46, 0.26],
    [DISC.x, DISC.z, 0.38, 0.42],
    [CUP.x - 0.3, CUP.z, 0.7, 0.3],
    [headerX, HEADER.z, 1, 0.16],
    [-0.3, 1.18, 2, 0.12],
    [START.x - 0.18, START.z, 0.36, 0.14],
  ];
  const passives = new THREE.InstancedMesh(box(0.12, 0.05, 0.065), tan, 16);
  const resistors = new THREE.InstancedMesh(box(0.12, 0.045, 0.065), black, 12);
  for (const [mesh, count] of [
    [passives, 16],
    [resistors, 12],
  ] as [THREE.InstancedMesh, number][]) {
    for (let i = 0; i < count; i++) {
      let x = 0;
      let z = 0;
      for (let tries = 0; tries < 60; tries++) {
        x = -1.8 + next() * 3.6;
        z = -1.1 + next() * 2.15;
        if (!keepClear.some(([cx, cz, hw, hd]) => Math.abs(x - cx) < hw && Math.abs(z - cz) < hd)) break;
      }
      m.makeRotationY(next() < 0.5 ? 0 : Math.PI / 2);
      m.setPosition(x, top + 0.025, z);
      mesh.setMatrixAt(i, m);
    }
    mesh.castShadow = true;
    board.add(mesh);
  }

  return {
    resize(width, height) {
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      // Pull back on narrower frames so the whole board stays in view
      const distance = camera.aspect < 1.2 ? 1.35 : 1.1;
      camera.position.set(0, 5.6 * distance, 7.2 * distance);
      camera.lookAt(0, -0.1, 0);
      camera.updateProjectionMatrix();
    },
    render(time, pointer, scroll, enter) {
      const e = 1 - (1 - enter) ** 3;
      board.rotation.y = -0.5 + pointer[0] * 0.28 + Math.sin(time * 0.35) * 0.06 - (1 - e) * 1.4;
      board.rotation.x = 0.16 - pointer[1] * 0.14 + scroll * 0.55;
      board.rotation.z = Math.sin(time * 0.5) * 0.02;
      board.position.y = Math.sin(time * 0.8) * 0.06 - (1 - e) * 1.2 + scroll * 1.1;
      board.scale.setScalar(0.85 + e * 0.15);

      pulseMaterial.uniforms.uTime.value = time;
      ledMaterials.forEach((mat, i) => (mat.emissiveIntensity = 0.6 + 2.2 * (Math.sin(time * (1.6 + i * 0.7) + i) > 0.2 ? 1 : 0.15)));

      // The A button presses while the runner on screen is mid-jump
      const pressed = screen.update(time);
      buttonA.position.y += ((top + (pressed ? 0.025 : 0.05)) - buttonA.position.y) * 0.4;

      // The basketball rolls slowly, the flag waves
      basketball.rotation.x = time * 0.4;
      basketball.rotation.z = Math.sin(time * 0.3) * 0.4;
      flag.rotation.y = Math.sin(time * 2.2) * 0.35;

      // Every 11 seconds the frisbee takes off, loops around the board and lands back in its dock
      const flight = 2.8;
      const k = (time - 4) % 11;
      if (k >= 0 && k < flight) {
        const s = k / flight;
        const lift = Math.sin(Math.PI * s);
        const angle = dockAngle - Math.PI * 2 * s;
        const radius = dockRadius + lift * 1.05;
        disc.position.set(Math.cos(angle) * radius, dock.y + lift * 0.85, Math.sin(angle) * radius);
        disc.rotation.set(lift * 0.35 * Math.cos(angle), time * 14, lift * 0.35 * Math.sin(angle));
      } else {
        disc.position.set(dock.x, dock.y, dock.z);
        disc.rotation.set(0, time * 0.3, 0);
      }

      renderer.render(scene, camera);
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
      scene.traverse((o) => {
        if (o instanceof THREE.InstancedMesh) o.dispose();
      });
      renderer.dispose();
    },
  };
}
