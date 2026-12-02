import { describe, expect, it } from "vitest";

import type { Usage } from "../../api/schedules";
import i18n from "../../i18n";
import { describeUsage } from "./usageWords";

const t = i18n.t.bind(i18n);

function usage(water: [number, number, number][], fertilizers: Usage["fertilizers"] = []): Usage {
  return {
    water: water.map(([measured, estimated, without], index) => ({
      month: `2026-0${String(index + 1)}-01`,
      measured_ml: measured,
      estimated_ml: estimated,
      without_amount: without,
    })),
    fertilizers,
  };
}

function fertilizer(
  name: string,
  unit: string,
  measured: number,
  estimated: number,
  feeds: number,
) {
  return {
    fertilizer_id: 1,
    name,
    unit,
    months: [{ month: "2026-01-01", measured, estimated, feeds }],
  };
}

describe("what you use, in words", () => {
  it("says the water given, and about when part of it is estimated", () => {
    expect(describeUsage(usage([[1500, 0, 0]]), t, "metric", "en")).toEqual([
      "1.5 L of water in the last 12 months.",
    ]);
    expect(describeUsage(usage([[1000, 2500, 0]]), t, "metric", "en")).toEqual([
      "About 3.5 L of water in the last 12 months, 1 L of it measured.",
    ]);
    expect(describeUsage(usage([[0, 800, 2]]), t, "imperial", "en")).toEqual([
      "About 3.4 cups of water in the last 12 months, from the amounts Sunfleck suggests.",
      "2 waterings had no amount, and nothing to estimate them from.",
    ]);
  });

  it("says each fertilizer in its dose unit, or in feeds when it isn't mixed", () => {
    const found = usage(
      [[0, 0, 0]],
      [
        fertilizer("Granules", "", 0, 0, 3),
        fertilizer("Tomato feed", "ml", 3.3, 2.2, 2),
        fertilizer("Powder", "g", 4, 0, 1),
      ],
    );

    expect(describeUsage(found, t, "metric", "en")).toEqual([
      "Granules: 3 feeds.",
      "Tomato feed: about 5.5 ml, 3.3 ml of it measured.",
      "Powder: 4 g.",
    ]);
  });
});
