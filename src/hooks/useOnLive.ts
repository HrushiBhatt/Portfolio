import { useEffect, useRef, type RefObject } from 'react';

/**
 * Runs `handler` the first time the world engine (lib/world) brings `ref`'s element to the middle
 * of the screen. The element needs a `data-fx` attribute for the engine to track it.
 */
export function useOnLive<T extends HTMLElement>(ref: RefObject<T | null>, handler: (el: T) => void) {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const on = () => latest.current(el);
    el.addEventListener('world:live', on);
    return () => el.removeEventListener('world:live', on);
  }, [ref]);
}
