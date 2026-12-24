import { expect, it } from "vitest";

import { lightLevel, lightPosition } from "./lightLevels";

it("names a level from its lowest light up", () => {
  expect([0, 4.9, 5, 9, 14.9, 15, 25, 60].map(lightLevel)).toEqual([
    "low",
    "low",
    "medium",
    "bright",
    "bright",
    "someSun",
    "fullSun",
    "fullSun",
  ]);
});

it("puts light on a scale of equally wide levels, which ends at full sun", () => {
  expect([0, 5, 7, 9, 15, 25, 50, 60].map(lightPosition)).toEqual([
    0, 20, 30, 40, 60, 80, 100, 100,
  ]);
});
