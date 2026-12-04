// Which way the phone points, from its orientation sensor, to fill in a window's direction.
// A guess to check, never trusted blindly: metal nearby and an uncalibrated sensor throw it
// off, and the heading is magnetic north, which is close enough for eight directions in most
// places.
import type { Direction } from "../api/places";

const DIRECTIONS: Direction[] = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

/** How long to keep reading after the first heading, to even out a jumpy sensor. */
const SETTLE_MS = 1000;
/** How long to wait for a first heading before giving up. */
const TIMEOUT_MS = 5000;

export type CompassProblem = "denied" | "noReading";

export class CompassError extends Error {
  constructor(readonly problem: CompassProblem) {
    super(`compass: ${problem}`);
  }
}

/** Safari on iPhone adds a heading of its own, and asks before giving any readings. */
interface CompassEvent extends DeviceOrientationEvent {
  webkitCompassHeading?: number;
}
interface OrientationPermission {
  requestPermission?: () => Promise<PermissionState | "granted" | "denied">;
}

/**
 * Whether to offer the compass: phones and tablets (a touch screen), over HTTPS, in a browser
 * with orientation events. Desktop browsers have the events but no sensor.
 */
export function compassAvailable(): boolean {
  return (
    window.isSecureContext &&
    "DeviceOrientationEvent" in window &&
    window.matchMedia("(pointer: coarse)").matches
  );
}

/** The nearest of the eight directions to a heading in degrees clockwise from north. */
export function headingToDirection(heading: number): Direction {
  const normalised = ((heading % 360) + 360) % 360;
  return DIRECTIONS[Math.round(normalised / 45) % 8] ?? "N";
}

/** A heading in degrees clockwise from north, or null if the event doesn't give one. */
export function headingOf(event: CompassEvent): number | null {
  // Safari: -1 (or nothing) until the compass is calibrated.
  if (typeof event.webkitCompassHeading === "number" && event.webkitCompassHeading >= 0) {
    return event.webkitCompassHeading;
  }
  // Others: alpha is counter-clockwise, and only means north when the event is absolute.
  if (event.absolute && event.alpha !== null) return (360 - event.alpha) % 360;
  return null;
}

/** The average of headings, on a circle (the average of 350° and 10° is 0°, not 180°). */
export function averageHeading(headings: number[]): number {
  const radians = headings.map((heading) => (heading * Math.PI) / 180);
  const sin = radians.reduce((sum, angle) => sum + Math.sin(angle), 0);
  const cos = radians.reduce((sum, angle) => sum + Math.cos(angle), 0);
  const degrees = (Math.atan2(sin, cos) * 180) / Math.PI;
  return (degrees + 360) % 360;
}

/**
 * Reads the phone's heading for about a second and averages it. Call it from a tap: Safari only
 * asks for permission then. Rejects with a `CompassError`.
 */
export async function readHeading(): Promise<number> {
  const permission = window.DeviceOrientationEvent as unknown as OrientationPermission;
  if (typeof permission.requestPermission === "function") {
    const answer = await permission.requestPermission().catch(() => "denied");
    if (answer !== "granted") throw new CompassError("denied");
  }
  const eventName =
    "ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation";
  return new Promise((resolve, reject) => {
    const headings: number[] = [];
    let settle: ReturnType<typeof setTimeout> | undefined;
    const timeout = setTimeout(() => {
      stop();
      reject(new CompassError("noReading"));
    }, TIMEOUT_MS);
    function stop() {
      clearTimeout(timeout);
      clearTimeout(settle);
      window.removeEventListener(eventName, onReading);
    }
    function onReading(event: Event) {
      const heading = headingOf(event as CompassEvent);
      if (heading === null) return;
      headings.push(heading);
      if (headings.length > 1) return;
      clearTimeout(timeout);
      settle = setTimeout(() => {
        stop();
        resolve(averageHeading(headings));
      }, SETTLE_MS);
    }
    window.addEventListener(eventName, onReading);
  });
}
