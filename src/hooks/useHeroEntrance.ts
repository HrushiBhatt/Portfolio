import { useEffect, type RefObject } from 'react';
import { animate, createScope, splitText, stagger } from 'animejs';

/**
 * The hero's entrance (anime.js): the name sets letter by letter as the sky fades in behind it,
 * then the rest of the copy settles. Targets `[data-split]` and `[data-enter]` inside `root`, which
 * global.css keeps hidden until this runs (and shows anyway after 3s if it never does).
 */
export function useHeroEntrance(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.querySelectorAll<HTMLElement>('[data-enter]').forEach((node) => (node.style.opacity = '1'));
      return;
    }

    let split: ReturnType<typeof splitText> | null = null;
    const scope = createScope({ root: el }).add(() => {
      const name = el.querySelector<HTMLElement>('[data-split]');
      if (name) {
        split = splitText(name, { chars: { wrap: 'clip' } });
        name.style.opacity = '1';
        animate(split.chars, {
          translateY: ['105%', '0%'],
          duration: 1200,
          delay: stagger(40, { start: 500 }),
          ease: 'outExpo',
          // Each letter sits in a clipping box while it rises; put the plain text back once set,
          // so the extruded depth (global.css .extrude) isn't cut off at each letter
          onComplete: () => {
            split?.revert();
            split = null;
          },
        });
      }

      animate(el.querySelectorAll('[data-enter]:not([data-split])'), {
        opacity: [0, 1],
        translateY: [24, 0],
        duration: 1000,
        delay: stagger(90, { start: 1000 }),
        ease: 'outExpo',
      });
    });

    return () => {
      split?.revert();
      scope.revert();
    };
  }, [root]);
}
