/**
 * Pushes that land while the app is open. Screens that refresh on focus also
 * refresh on these (useRefreshOnFocus), so a new quote shows up in the open
 * list without pulling down.
 */
const listeners = new Set<() => void>();

export function onPushReceived(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function emitPushReceived(): void {
  listeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // One screen's refresh failing shouldn't stop the others.
    }
  });
}
