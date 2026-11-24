import type { AndroidRelease } from "./release";

// Both automatic checks and Profile > App updates keep the same banner current.
let available: AndroidRelease | null = null;
const listeners = new Set<() => void>();

export const getAvailableUpdate = () => available;
export function subscribeToUpdates(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function reportAvailableUpdate(release: AndroidRelease | null) {
  available = release;
  listeners.forEach((listener) => listener());
}
