/**
 * The colours the canvases and SVGs draw with (scope, pixel levels, dividers, heading wipe).
 * Keep these in step with the @theme tokens in styles/global.css, which colour everything else.
 *
 * A neutral black page, silkscreen-white text, gold for whatever is live, mint for the second
 * channel, coral for warm highlights. The purple is kept for the 3D board's solder mask.
 */
export const PALETTE = {
  /** Page background. */
  space: '#0a0a0b',
  panel: '#141416',
  ink: '#f4f4f5',
  inkFaint: '#86868f',
  /** The 3D board's solder mask. */
  solderMask: '#3a1a63',
  /** CH1: gold, like plated pads and traces. */
  gold: '#ffcf5a',
  goldDim: '#6b4f2a',
  /** CH2: mint. */
  mint: '#6ff0d0',
  mintDim: '#2e6b66',
  coral: '#ff5d73',
  coralDark: '#a8324a',
  lavender: '#8f7bb3',
  /** Scale ticks and quiet structure. */
  tick: '#2a2a30',
} as const;
