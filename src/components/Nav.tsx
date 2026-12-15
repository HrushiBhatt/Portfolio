import { useEffect, useRef, useState } from 'react';
import { profile } from '../data/profile';
import { coinCount, onCoins } from '../lib/coins';
import { COIN, createRunner, paintSprite } from '../lib/pixelArt';
import { SECTIONS } from '../lib/sections';
import { onWorldFrame } from '../lib/world';

/**
 * The bar across the top, and the game's HUD: clear over the title screen, a dark glass once the
 * world moves. Beside the name, the coins and score so far. On larger screens the bar is also the
 * level map: a pixel runner walks along its bottom edge from the name to each section's link as
 * the world travels, leaving a gold trace behind it. On small screens the links fold into a menu.
 */
export function Nav() {
  const [active, setActive] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [coins, setCoins] = useState(0);
  const navRef = useRef<HTMLElement>(null);
  const runnerRef = useRef<HTMLCanvasElement>(null);
  const fillRef = useRef<HTMLSpanElement>(null);
  const coinRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const sync = () => setCoins(coinCount());
    sync();
    return onCoins(sync);
  }, []);

  useEffect(() => {
    if (coins && coinRef.current) paintSprite(coinRef.current, COIN[0]);
  }, [coins]);

  // The runner walks the bar's bottom edge from the name to each section's link as the world
  // travels (lib/world), and the current section's link lights up
  useEffect(() => {
    const nav = navRef.current;
    const sprite = runnerRef.current;
    const fill = fillRef.current;
    if (!nav || !sprite || !fill) return;
    const runner = createRunner(sprite, 7);
    // Where each link sits along the bar, measured once per layout rather than every frame
    let stops: number[] = [];
    let span = 1;
    let measured = -1;
    const measure = () => {
      const box = nav.getBoundingClientRect();
      span = Math.max(box.width, 1);
      stops = [nav.querySelector('[data-stop="home"]'), ...nav.querySelectorAll('[data-stop="section"]')].map((el) => {
        const rect = el?.getBoundingClientRect();
        return rect ? rect.left + rect.width / 2 - box.left : 0;
      });
    };
    const invalidate = () => {
      measured = -1;
    };
    window.addEventListener('resize', invalidate);
    document.fonts?.ready.then(invalidate);

    const unsubscribe = onWorldFrame((frame) => {
      const zone = Math.min(frame.zone, SECTIONS.length);
      const current = Math.floor(zone) - 1;
      setActive(current >= 0 && current < SECTIONS.length ? SECTIONS[current].id : null);
      if (frame.mode === 'still') return;
      if (measured !== frame.version) {
        measure();
        measured = frame.version;
      }
      if (stops.length < 2 || stops[1] === stops[0]) return;
      // Across the title screen the runner goes from the name to the first link; then one link per section
      const pos = zone < 1 ? Math.max((zone - 0.5) * 2, 0) : zone;
      const k = Math.min(Math.floor(pos), stops.length - 2);
      const x = stops[k] + (stops[k + 1] - stops[k]) * Math.min(pos - k, 1);
      sprite.style.translate = `${x.toFixed(1)}px 0`;
      fill.style.transform = `scaleX(${(Math.max(x, 0) / span).toFixed(4)})`;
      runner.step(x);
    });
    return () => {
      unsubscribe();
      window.removeEventListener('resize', invalidate);
      runner.dispose();
    };
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 text-ink transition-[background-color,box-shadow] duration-300 ease-out ${
        scrolled || open ? 'bg-space/70 shadow-[0_1px_0_rgb(238_241_247/0.08)] backdrop-blur-md' : ''
      }`}
    >
      <nav ref={navRef} aria-label="Main" className="shell relative flex h-16 items-center justify-between gap-6">
        <span className="flex items-center gap-4">
          <a href="#top" data-stop="home" className="font-pixel text-[19px] font-bold" onClick={() => setOpen(false)}>
            {profile.name}
          </a>
          {coins > 0 && (
            <span className="hud" aria-label={`${coins} coins collected`}>
              <span key={coins} className="hud-coins">
                <canvas ref={coinRef} aria-hidden="true" className="h-[15px] w-[15px] [image-rendering:pixelated]" />×{String(coins).padStart(2, '0')}
              </span>
              <span aria-hidden="true" className="hidden text-ink-faint lg:inline">
                SCORE <span className="text-ink">{String(coins * 100).padStart(6, '0')}</span>
              </span>
            </span>
          )}
        </span>

        <ul className="hidden items-center gap-1 md:flex">
          {SECTIONS.map((section) => (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                data-stop="section"
                aria-current={active === section.id ? 'true' : undefined}
                className="nav-link"
              >
                {section.label}
                <span
                  aria-hidden="true"
                  className={`nav-underline absolute inset-x-3.5 bottom-1 h-[2px] origin-left rounded-full bg-ch1 transition-[scale] duration-300 ease-out ${
                    active === section.id ? 'scale-x-100' : 'scale-x-0'
                  }`}
                />
              </a>
            </li>
          ))}
        </ul>

        {/* The level map along the bar's bottom edge: a gold trace and the runner (hidden on small screens and for reduced motion) */}
        <span ref={fillRef} aria-hidden="true" className={`nav-trail ${scrolled ? 'opacity-100' : 'opacity-0'}`} />
        <canvas ref={runnerRef} aria-hidden="true" className={`nav-runner ${scrolled ? 'opacity-100' : 'opacity-0'}`} />

        <button
          type="button"
          className="btn btn-dark btn-sm md:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? 'Close' : 'Menu'}
        </button>
      </nav>

      {open && (
        <ul id="mobile-menu" className="shell grid gap-1 pb-5 md:hidden">
          {SECTIONS.map((section) => (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                onClick={() => setOpen(false)}
                className="display block py-1.5 text-[34px] leading-tight"
              >
                {section.label}
              </a>
            </li>
          ))}
        </ul>
      )}
    </header>
  );
}
