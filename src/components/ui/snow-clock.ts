/**
 * The snow's shared tempo: `SnowScrollTempo` sets it, every `Snowfall` layer
 * follows it. 1 is normal speed; a negative rate plays the fall backwards.
 */
type Listener = (rate: number) => void;

const listeners = new Set<Listener>();
let current = 1;

export function setSnowRate(rate: number): void {
  if (rate === current) return;
  current = rate;
  for (const listener of listeners) listener(rate);
}

export function getSnowRate(): number {
  return current;
}

export function subscribeSnowRate(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
