/**
 * What the app adds to each care it logs: an id, and when it was logged. The care-logging hooks
 * note both in `onMutate`, which runs when care is logged (before any wait), keyed by the request
 * body; the request reads them when it's finally sent, and again if it's sent again.
 *
 * - The id (`client_id`): if the answer is lost (the connection dropped) and the care is sent
 *   again, the server returns the care it already logged instead of logging it twice.
 * - The moment: while the phone has no network, TanStack Query holds requests back and sends
 *   them once it's back, so care logged meanwhile would be recorded when it was sent.
 */
const logged = new WeakMap<object, { at: number; id: string }>();

/**
 * Care sent later than this after it was logged carries that moment as `performed_at`. Sent
 * sooner, it carries none, and the server's own clock decides: so a phone whose clock is a few
 * minutes fast (the server refuses care more than 5 minutes in the future) still logs care.
 */
const HELD_BACK_MS = 60_000;

/**
 * A random UUID (version 4). Not `crypto.randomUUID()`, which browsers only offer over HTTPS:
 * Sunfleck is often opened over plain HTTP at home.
 */
export function randomId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40; // version 4
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80; // the RFC 9562 variant
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Note that this care was logged now, and give it its id. */
export function noteLogged(body: object) {
  logged.set(body, { at: Date.now(), id: randomId() });
}

interface CareBody {
  performed_at?: string | null;
  client_id?: string | null;
}

/** The body to send: with its id, and the moment it was logged if it was held back (and has
 * no time of its own). */
export function asSent<Body extends CareBody>(body: Body): Body {
  const noted = logged.get(body);
  if (noted === undefined) return body;
  const late = !body.performed_at && Date.now() - noted.at >= HELD_BACK_MS;
  return {
    ...body,
    client_id: body.client_id ?? noted.id,
    ...(late && { performed_at: new Date(noted.at).toISOString() }),
  };
}
