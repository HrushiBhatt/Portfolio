/**
 * An oscilloscope screen on a 2D canvas, drawn the way a scope's phosphor behaves: each frame fades
 * what was drawn before, so traces leave a short afterglow.
 *
 * - CH1 (yellow): an analog trace. It idles as a small, slightly noisy wave, rings up into a burst
 *   where the pointer comes near, and carries pulses that travel across from left to right.
 * - CH2 (cyan, hero only): a UART line (8N1) streaming a message, with protocol-decoder labels
 *   above each byte, the way a scope's serial decode shows them.
 */

export type ScopeVariant = 'hero' | 'quiet';

export const SCOPE_PULSE_EVENT = 'scope:pulse';

/** Asks every quiet scope on the page to send a pulse down its trace (the contact section's links do this). */
export function sendScopePulse() {
  window.dispatchEvent(new CustomEvent(SCOPE_PULSE_EVENT));
}

export interface ScopeColors {
  ch1: string;
  ch2: string;
  /** Dim, solid colours for scale ticks, channel markers and decode labels. */
  tick: string;
  label: string;
  background: string;
}

export interface ScopeRenderer {
  resize: (width: number, height: number) => void;
  /** Advances by `dt` seconds and draws. `reveal` (0 to 1) sweeps the traces in from the left. */
  frame: (dt: number, reveal: number) => void;
  /** Where the pointer is, in canvas pixels, or null when it's away. */
  point: (x: number | null, y: number | null) => void;
  /** Sends a pulse along CH1 from the left edge, or from `x`. */
  pulse: (amplitude: number, x?: number) => void;
  /** CH1's current frequency, in kHz, for the readout. */
  frequency: () => number;
  /** Draws one still frame with no afterglow (reduced motion). */
  still: () => void;
}

interface Pulse {
  x0: number;
  age: number;
  amp: number;
}

const PULSE_SPEED = 760;
const BAUD_SPEED = 42;
const IDLE_BITS = 3;

export function createScopeRenderer(
  canvas: HTMLCanvasElement,
  variant: ScopeVariant,
  colors: ScopeColors,
  message: string,
): ScopeRenderer | null {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const bytes = [...message].map((c) => c.charCodeAt(0) & 0x7f);
  const hero = variant === 'hero';
  let W = 0;
  let H = 0;
  let t = 0;
  let excite = 0;
  let burstX = 0;
  let pointer: { x: number; y: number } | null = null;
  let nextAuto = 1.6;
  const pulses: Pulse[] = [];

  const baseline = () => H * (hero ? (W < 700 ? 0.79 : 0.72) : 0.8);
  const busLine = () => H * (W < 700 ? 0.9 : 0.87);
  const bitWidth = () => (W < 700 ? 10 : 13);

  const ch1 = (x: number) => {
    const idle = hero ? 9 * (1 + excite * 0.6) : 2.2;
    let y = idle * (Math.sin(x * 0.016 - t * 2.0) * 0.8 + Math.sin(x * 0.047 + t * 2.9) * 0.25);
    if (excite > 0.002) {
      const d = x - burstX;
      const envelope = Math.exp(-((d / 150) ** 2));
      y += excite * 72 * envelope * Math.sin(d * 0.11 - t * 10);
      y += excite * 18 * envelope * Math.sin(d * 0.31 + t * 17);
    }
    for (const p of pulses) {
      const center = p.x0 + p.age * PULSE_SPEED;
      const d = x - center;
      if (Math.abs(d) > 120) continue;
      // A flat-topped pulse with a little ringing after its falling edge
      y += p.amp * Math.exp(-((d / 24) ** 4));
      y -= p.amp * 0.2 * Math.exp(-(((d - 42) / 11) ** 2));
      y += p.amp * 0.08 * Math.exp(-(((d - 62) / 9) ** 2));
    }
    return y + (Math.random() - 0.5) * 0.9;
  };

  // The glow is added on top of what's already there, so with the afterglow it builds up to roughly
  // three times these alphas; the core is painted over, so it keeps its true colour.
  const glowStroke = (path: Path2D, color: string, scale: number) => {
    ctx.strokeStyle = color;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.03 * scale;
    ctx.lineWidth = 11;
    ctx.stroke(path);
    ctx.globalAlpha = 0.08 * scale;
    ctx.lineWidth = 4;
    ctx.stroke(path);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.95 * scale;
    ctx.lineWidth = 1.5;
    ctx.stroke(path);
    ctx.globalAlpha = 1;
  };

  const drawScale = (y1: number) => {
    // Fine ticks along CH1's zero line, and the channel's marker at the left edge
    ctx.fillStyle = colors.tick;
    for (let x = 0; x < W; x += 16) ctx.fillRect(x, y1 - (x % 80 === 0 ? 4 : 2), 1, x % 80 === 0 ? 8 : 4);
    ctx.fillStyle = colors.ch1;
    ctx.beginPath();
    ctx.moveTo(0, y1 - 7);
    ctx.lineTo(12, y1 - 7);
    ctx.lineTo(18, y1);
    ctx.lineTo(12, y1 + 7);
    ctx.lineTo(0, y1 + 7);
    ctx.fill();
    ctx.fillStyle = colors.background;
    ctx.font = '600 10px "JetBrains Mono Variable", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('1', 7, y1 + 0.5);
  };

  const drawBus = (limit: number) => {
    const y = busLine();
    const bw = bitWidth();
    const frameBits = 10 + IDLE_BITS;
    const offset = t * BAUD_SPEED;
    const high = y - 9;
    const low = y + 9;
    const level = (k: number) => {
      const bit = ((k % frameBits) + frameBits) % frameBits;
      const index = Math.floor(k / frameBits);
      const byte = bytes[((index % bytes.length) + bytes.length) % bytes.length];
      if (bit === 0) return 0;
      if (bit <= 8) return (byte >> (bit - 1)) & 1;
      return 1;
    };

    const path = new Path2D();
    const first = Math.floor(offset / bw);
    let prev = level(first);
    path.moveTo(0, prev ? high : low);
    for (let k = first + 1; ; k++) {
      const x = k * bw - offset;
      if (x > limit) break;
      const next = level(k);
      if (next !== prev) {
        path.lineTo(x - 1, prev ? high : low);
        path.lineTo(x + 1, next ? high : low);
        prev = next;
      }
    }
    path.lineTo(limit, prev ? high : low);
    glowStroke(path, colors.ch2, 0.7);

    // Decoded bytes, one label over each frame's data bits. Their band is cleared every frame so the
    // text stays crisp instead of leaving an afterglow.
    ctx.clearRect(0, high - 27, limit, 22);
    ctx.font = '500 11px "JetBrains Mono Variable", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const firstFrame = Math.floor(offset / (bw * frameBits)) - 1;
    for (let f = firstFrame; ; f++) {
      const start = f * frameBits * bw - offset + bw;
      const end = start + 8 * bw;
      if (start > limit) break;
      if (end < 0 || end > limit) continue;
      const byte = bytes[((f % bytes.length) + bytes.length) % bytes.length];
      const char = byte === 32 ? 'SP' : String.fromCharCode(byte);
      const top = high - 24;
      ctx.strokeStyle = colors.label;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(start + 6, top);
      ctx.lineTo(end - 6, top);
      ctx.lineTo(end, top + 8);
      ctx.lineTo(end - 6, top + 16);
      ctx.lineTo(start + 6, top + 16);
      ctx.lineTo(start, top + 8);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = colors.ch2;
      ctx.fillText(char, (start + end) / 2, top + 8.5);
    }
  };

  const draw = (reveal: number, fade: boolean) => {
    if (fade) {
      // Phosphor afterglow: fade the last frames rather than clearing them
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(0, 0, W, H);
    } else {
      ctx.clearRect(0, 0, W, H);
    }
    ctx.globalCompositeOperation = 'source-over';

    const y1 = baseline();
    const limit = W * reveal;
    drawScale(y1);
    if (limit <= 1) return;

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const path = new Path2D();
    path.moveTo(0, y1 - ch1(0));
    for (let x = 2; x <= limit; x += 2) path.lineTo(x, y1 - ch1(x));
    glowStroke(path, colors.ch1, 1);
    if (hero) drawBus(limit);
  };

  return {
    resize(width, height) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = width;
      H = height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!burstX) burstX = W * 0.6;
    },
    frame(dt, reveal) {
      t += dt;

      // Ring up toward the pointer when it comes near the trace; settle when it leaves
      let target = 0;
      if (pointer && hero) {
        target = Math.max(0, 1 - Math.abs(pointer.y - baseline()) / 240);
        burstX += (pointer.x - burstX) * Math.min(dt * 6, 1);
      }
      excite += (target - excite) * Math.min(dt * (target > excite ? 4 : 2), 1);

      for (const p of pulses) p.age += dt;
      while (pulses.length && pulses[0].x0 + pulses[0].age * PULSE_SPEED > W + 200) pulses.shift();

      // When nothing else is happening, a pulse passes through now and then
      nextAuto -= dt;
      if (nextAuto <= 0) {
        if (excite < 0.15) pulses.push({ x0: -80, age: 0, amp: hero ? 34 : 22 });
        nextAuto = hero ? 3.6 + Math.random() * 2.4 : 4.5;
      }

      draw(reveal, true);
    },
    point(x, y) {
      pointer = x === null || y === null ? null : { x, y };
    },
    pulse(amplitude, x = -80) {
      pulses.push({ x0: x, age: 0, amp: amplitude });
    },
    frequency() {
      return 1 + excite * 11.4;
    },
    still() {
      draw(1, false);
    },
  };
}
