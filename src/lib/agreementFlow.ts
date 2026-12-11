/**
 * Joining a plan in the app is read, sign, then pay. The Plans tab starts it
 * and waits here while the Agreement and Sign screens run; the Sign screen
 * says how it ended. Only the id travels in navigation params, since
 * functions can't.
 */
const waiting = new Map<string, (signed: boolean) => void>();

/** Start a signing and wait for it. `open` navigates with the id. */
export function awaitSignature(open: (requestId: string) => void) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return new Promise<boolean>((resolve) => {
    waiting.set(id, resolve);
    open(id);
  });
}

/** The signing ended: signed, or left without signing. Safe to call twice. */
export function finishSignature(id: string | undefined, signed: boolean) {
  if (!id) return;
  const resolve = waiting.get(id);
  if (!resolve) return;
  waiting.delete(id);
  resolve(signed);
}
