# hrushibhatt.com

Personal portfolio for Hrushi Bhatt — Computer Engineering at Iowa State University. The site is one side-scrolling pixel world, played left to right by scrolling: a title screen (an oscilloscope under a midnight sky, with a 3D circuit board), then a zone per section, each with its own sky — sunrise over a city for Experience, a synthwave grid for Projects, an aurora night for About, golden hour for Leadership, and fireworks over a finish flag for Contact. The camera's path turns: it runs sideways through the title screen, Experience and Projects, climbs a ladder up through the aurora for About, crosses a cloud bridge, glides back down through golden hour for Leadership (the runner holding the frisbee overhead), and runs on to the finish. A runner crosses the landscape below, hopping a pipe into each section and collecting the coins laid along its path; the nav is the HUD (coins, score, and the runner on the map of sections). Objects move across the direction of travel: sideways, cards swing round in 3D and arc in from above and below; climbing and descending, they tip over like a rolodex and slide in from the sides. Hardware parts float and spin at their own depths, headings drop in letter by letter, the Experience timeline is a trace that fills in with a probe pulse at its edge, and there is a frisbee to throw in Leadership.

On large screens, scrolling (wheel, trackpad, arrow keys or the scrollbar) moves the camera along its path; nav links glide there along the path. On phones and tablets the sections stack and the world travels behind them. With reduced motion, the page is still.

## Stack

- **React 19 + TypeScript**, built with **Vite 8**
- **Tailwind CSS 4** with the palette in `src/styles/global.css` (a neutral black page, gold CH1, mint CH2, coral highlights; canvases share the same colours from `src/lib/palette.ts`); **Bricolage Grotesque** for text and **JetBrains Mono** for tool names
- **Canvas 2D** for the scope (`src/lib/scopeRenderer.ts`, wrapped by `src/components/Scope.tsx`): phosphor afterglow, pointer response, and pausing off screen
- **three.js** for the hero's 3D circuit board (`src/lib/pcbScene.ts`), built entirely in code and loaded as its own chunk after first paint by `src/components/HeroBoard.tsx`; desktop only
- **The world engine** (`src/lib/world.ts`, mounted by `src/components/World.tsx`): lays the sections out on a 2D track (`data-axis="up"` / `"down"` sections climb or descend; `data-land` comes back to the ground), pins a screen-sized view and moves a camera along the path with rounded turns, eased wheel steps and timed glides for nav jumps; animates every `data-fx` element by its distance from the middle of the screen along its section's direction (swing, rise, float, drift, pop), fires `world:live` when an element is first reached, and tells the backdrop and nav where the camera is. Positions are measured once per layout and every moving object is its own compositor layer, so travelling only re-composites
- **The landscape** (`src/lib/worldScene.ts`): one small canvas scaled up with crisp pixels — six blended skies that deepen toward space as you climb, parallax mountains in fog (across and up), birds, clouds, a satellite, the city, pines, the neon grid, the runner (running, climbing, gliding), ladders, a cloud bridge, pipes, coins, the race car, the finish flag and fireworks
- **Sections as zones** (`src/components/Zone.tsx`): each intro decodes its level label, drops its heading letter by letter and ripples an LED matrix (anime.js `scrambleText`, `splitText`, grid `stagger`); `src/components/Parts.tsx` floats the hardware
- **Depth**: cards and the portrait lean toward the cursor with a glare (`src/components/Tilt.tsx`), and the hero name is extruded with depth that follows the cursor
- **anime.js** for the one-off motion: headings, tools popping into place, logos spinning, the draggable frisbee (`createDraggable`), and the name setting letter by letter (`src/hooks/useHeroEntrance.ts`)
- **Coins** (`src/lib/coins.ts`) are shared by the landscape, the cards and the HUD
- Respects reduced-motion settings: the page stacks, the landscape and scope draw still frames, and nothing animates
- **vite-imagetools** — photos are resized and converted to WebP at build time
- **Prerendered HTML** — the page is rendered to static markup at build time, then hydrated
- **Official tool logos** from [Simple Icons](https://simpleicons.org) (CC0) and [Devicon](https://devicon.dev) (MIT), vendored in `src/lib/`

## Structure

```
src/
  data/          # All site content: profile, experience, leadership, projects
  sections/      # Page sections: Hero, Experience, Projects, About, Leadership, Contact
  components/    # World, Zone, Parts, Nav (the HUD), Scope, HeroBoard, ProjectDialog, Tilt, …
  hooks/         # useHeroEntrance, useOnLive (run something when the world reaches an element)
  lib/           # world engine, landscape, pixel art, coins, scope, 3D board, images, tool logos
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
