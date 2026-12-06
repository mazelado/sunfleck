/**
 * When each care was logged. While the phone has no network, TanStack Query holds requests back
 * and sends them once it's back, so care logged meanwhile would be recorded when it was sent.
 * The care-logging hooks note the moment in `onMutate`, which runs when care is logged (before
 * any wait), keyed by the request body; the request reads it when it's finally sent.
 */
const loggedAt = new WeakMap<object, number>();

/**
 * Care sent later than this after it was logged carries that moment as `performed_at`. Sent
 * sooner, it carries none, and the server's own clock decides: so a phone whose clock is a few
 * minutes fast (the server refuses care more than 5 minutes in the future) still logs care.
 */
const HELD_BACK_MS = 60_000;

/** Note that this care was logged now. */
export function noteLoggedAt(body: object) {
  loggedAt.set(body, Date.now());
}

/** The body to send: with the moment it was logged, if it was held back (and has no time). */
export function withLoggedAt<Body extends { performed_at?: string | null }>(body: Body): Body {
  const at = loggedAt.get(body);
  if (body.performed_at || at === undefined || Date.now() - at < HELD_BACK_MS) return body;
  return { ...body, performed_at: new Date(at).toISOString() };
}
