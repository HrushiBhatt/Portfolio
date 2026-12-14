# hrushibhatt.com

Personal portfolio for Hrushi Bhatt — Computer Engineering at Iowa State University. The page is an oscilloscope screen: the hero's CH1 trace rings up as the cursor nears it, a UART line on CH2 decodes the name byte by byte, section dividers are traces that pulse once as they scroll in, project cards route a trace around their edge on hover, and the contact screen's line sends a pulse when a link is pointed at. Between sections, a pixel-art level plays as you scroll, each at a different time of day from sunset to dawn: the trace climbs into a city skyline, a small runner crosses the rooftops collecting coins, and each level has a landmark (a sensor node, a pipe, a RISC-V chip, a frisbee and a race car, a radio tower). Works on phones and desktops.

## Stack

- **React 19 + TypeScript**, built with **Vite 8**
- **Tailwind CSS 4** with the palette in `src/styles/global.css` (a neutral black page, gold CH1, mint CH2, coral highlights; canvases share the same colours from `src/lib/palette.ts`); **Bricolage Grotesque** for text and **JetBrains Mono** for tool names
- **Canvas 2D** for the scope (`src/lib/scopeRenderer.ts`, wrapped by `src/components/Scope.tsx`): phosphor afterglow, pointer response, and pausing off screen
- **three.js** for the hero's 3D circuit board (`src/lib/pcbScene.ts`), built entirely in code and loaded as its own chunk after first paint by `src/components/HeroBoard.tsx`; desktop only
- **Depth**: project cards and the headshot lean toward the cursor with a glare (`src/components/Tilt.tsx`), and the hero name is extruded with depth that follows the cursor
- **Pixel levels** between sections: `src/lib/pixelWorld.ts` draws them on a small canvas scaled up with crisp pixels, `src/components/Transit.tsx` ties them to scrolling
- **anime.js** for the motion: traces sweeping in, the section headings' tile wipe, the divider pulses (`src/components/SignalDivider.tsx`), and the name setting letter by letter (`src/hooks/useHeroEntrance.ts`)
- Respects reduced-motion settings: the scope draws one still frame and nothing animates
- **vite-imagetools** — photos are resized and converted to WebP at build time
- **Prerendered HTML** — the page is rendered to static markup at build time, then hydrated
- **Official tool logos** from [Simple Icons](https://simpleicons.org) (CC0) and [Devicon](https://devicon.dev) (MIT), vendored in `src/lib/`

## Structure

```
src/
  data/          # All site content: profile, experience, leadership, projects
  sections/      # Page sections: Hero, Experience, Projects, About, Leadership, Contact
  components/    # Shared UI: Landscape, Nav, Section, ProjectDialog, TagList, …
  hooks/         # useFieldMotion (landscape motion), useReveal, useScrollProgress, useActiveSection
  lib/           # Helpers: responsive images, links, section list, tool logos
  styles/        # Global tokens and base styles
  assets/images/ # Source photos (optimized at build time)
scripts/
  prerender.js   # Bakes the rendered page into dist/index.html
```

## Setup

```bash
npm install
```

## Editing content

Text lives in `src/data/*.ts`; change it there, no component edits needed.

- **Photos:** drop them in `src/assets/images/` and import with the `?responsive` suffix. File names are case-sensitive in the deploy build.
  ```ts
  import photo from '../assets/images/my-photo.jpg?responsive';
  // <img {...imgProps(photo, '600px')} alt="…" />
  ```
- **Tool logos:** a skill or project tag shows its official logo when its name is mapped in `src/lib/techIcons.ts`. To add one, copy the icon's `title`, `hex` and `path` from the `simple-icons` package into `src/lib/simpleIcons.ts`.

## Scripts

```bash
npm run dev      # local dev server
npm run build    # type-check, build, prerender → dist/
npm run preview  # serve the production build locally
npm run lint
```

## Deploy

`.github/workflows/deploy.yml` builds and publishes `dist/` to GitHub Pages on every push to `main` (custom domain via `public/CNAME`).
