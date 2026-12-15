/**
 * The coins collected across the page: by the runner in the world's landscape (lib/worldScene) and
 * on each card the first time you reach it (lib/world, sections/Projects). The nav shows the count.
 */
const collected = new Set<string>();
const listeners = new Set<(count: number) => void>();

export const hasCoin = (key: string) => collected.has(key);
export const coinCount = () => collected.size;

/** Collects a coin; returns false if it was already taken. */
export function collectCoin(key: string) {
  if (collected.has(key)) return false;
  collected.add(key);
  listeners.forEach((listener) => listener(collected.size));
  return true;
}

/** Calls `listener` with the new count whenever a coin is collected. Returns an unsubscribe. */
export function onCoins(listener: (count: number) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
