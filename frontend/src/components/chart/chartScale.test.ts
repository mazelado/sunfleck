import { describe, expect, it } from "vitest";

import { chartRuns, chartScale } from "./chartScale";

describe("chartRuns", () => {
  it("splits the values into runs at each gap", () => {
    expect(chartRuns([null, 1, 2, null, 3, null])).toEqual([
      { start: 1, values: [1, 2] },
      { start: 4, values: [3] },
    ]);
  });

  it("has no runs without values", () => {
    expect(chartRuns([null, null])).toEqual([]);
  });
});

describe("chartScale", () => {
  it("reaches from the lowest to the highest value of every series", () => {
    expect(
      chartScale([
        { kind: "band", values: [{ low: 4, high: 9 }, null] },
        { kind: "line", values: [6, 12] },
        { kind: "dots", dots: [{ at: 0, value: 2, color: "blue" }] },
      ]),
    ).toEqual({ top: 12, spread: 10 });
  });

  it("starts bars from zero, so they can be compared", () => {
    expect(chartScale([{ kind: "bars", values: [5, null, 8] }])).toEqual({ top: 8, spread: 8 });
  });

  it("puts a flat chart, or an empty one, in the middle", () => {
    expect(chartScale([{ kind: "line", values: [3, 3] }])).toEqual({ top: 4, spread: 2 });
    expect(chartScale([{ kind: "line", values: [null] }])).toEqual({ top: 1, spread: 2 });
  });
});
