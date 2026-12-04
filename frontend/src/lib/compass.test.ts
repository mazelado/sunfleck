import { describe, expect, it } from "vitest";

import { averageHeading, headingOf, headingToDirection } from "./compass";

function orientation(values: Record<string, unknown>): DeviceOrientationEvent {
  return Object.assign(new Event("deviceorientation"), values) as unknown as DeviceOrientationEvent;
}

describe("compass", () => {
  it("rounds a heading to the nearest of eight directions", () => {
    expect(headingToDirection(0)).toBe("N");
    expect(headingToDirection(22)).toBe("N");
    expect(headingToDirection(23)).toBe("NE");
    expect(headingToDirection(180)).toBe("S");
    expect(headingToDirection(240)).toBe("SW");
    expect(headingToDirection(250)).toBe("W");
    expect(headingToDirection(340)).toBe("N");
    expect(headingToDirection(-90)).toBe("W");
    expect(headingToDirection(720 + 90)).toBe("E");
  });

  it("reads Safari's heading, or turns an absolute alpha clockwise", () => {
    expect(headingOf(orientation({ webkitCompassHeading: 90, absolute: false, alpha: 10 }))).toBe(
      90,
    );
    // Safari says -1 until the compass is calibrated.
    expect(headingOf(orientation({ webkitCompassHeading: -1, absolute: false, alpha: 10 }))).toBe(
      null,
    );
    // Alpha goes counter-clockwise: 90 is west.
    expect(headingOf(orientation({ absolute: true, alpha: 90 }))).toBe(270);
    expect(headingOf(orientation({ absolute: true, alpha: 0 }))).toBe(0);
    // Without "absolute", alpha is relative to wherever the phone started, not north.
    expect(headingOf(orientation({ absolute: false, alpha: 90 }))).toBe(null);
    expect(headingOf(orientation({ absolute: true, alpha: null }))).toBe(null);
  });

  it("averages headings around north on a circle", () => {
    expect(averageHeading([350, 10])).toBeCloseTo(0);
    expect(averageHeading([80, 100])).toBeCloseTo(90);
    expect(averageHeading([170, 190])).toBeCloseTo(180);
  });
});
