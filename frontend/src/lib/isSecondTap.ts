import type { MouseEvent } from "react";

/** A second tap this soon and this near the last one was meant for the same thing. */
const AGAIN_MS = 700;
const NEAR_PX = 24;

let last: { at: number; x: number; y: number } | null = null;

/** For tests, whose taps all follow each other at once in the same place. */
export function forgetLastTap(): void {
  last = null;
}

/**
 * Whether a tap repeats the one just before it, in the same spot. In a list that closes up when
 * something's done, the next row's button is then under the thumb: a double tap would do that
 * one too. Call it once for each tap.
 */
export function isSecondTap(event: MouseEvent): boolean {
  // Pressed with the keyboard or a screen reader: it has no position, and nothing moved under it.
  if (event.detail === 0) return false;
  const tap = { at: event.timeStamp, x: event.clientX, y: event.clientY };
  const again =
    last !== null &&
    tap.at - last.at < AGAIN_MS &&
    Math.hypot(tap.x - last.x, tap.y - last.y) < NEAR_PX;
  last = tap;
  return again;
}
