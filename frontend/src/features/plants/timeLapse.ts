import type { Photo } from "../../api/plants";

/** At least this many photos, over at least this many days, make a time-lapse. */
const TIME_LAPSE_PHOTOS = 3;
const TIME_LAPSE_DAYS = 28;
/** How long each photo shows while playing, in milliseconds (slower with reduced motion). */
export const FRAME_MS = 500;
export const REDUCED_MOTION_FRAME_MS = 1000;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Whether a plant's photos make a time-lapse: enough of them, over enough time. `loaded` are
 * the newest first, as the photos card has them; `count` is how many there are in all (more
 * than were loaded means many photos, which are taken over weeks).
 */
export function hasTimeLapse(loaded: Photo[], count: number): boolean {
  if (count < TIME_LAPSE_PHOTOS) {
    return false;
  }
  if (count > loaded.length) {
    return true;
  }
  const times = loaded.map((photo) => new Date(photo.taken_at).getTime());
  return Math.max(...times) - Math.min(...times) >= TIME_LAPSE_DAYS * DAY_MS;
}
