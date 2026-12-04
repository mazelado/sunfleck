import { describe, expect, it } from "vitest";

import type { MonthOfCare } from "../../api/schedules";
import i18n from "../../i18n";
import { commonAnswer, describeYear, hasYear } from "./yearText";

const t = i18n.t.bind(i18n);

function month(at: string, fields: Partial<MonthOfCare> = {}): MonthOfCare {
  return {
    month: at,
    waterings: 0,
    typical_days: null,
    predicted_days: null,
    too_dry: 0,
    just_right: 0,
    still_wet: 0,
    in_flower_days: 0,
    ...fields,
  };
}

describe("a plant's year in words", () => {
  it("is shown once there are waterings in two different months", () => {
    expect(hasYear([month("2026-03-01", { waterings: 4 }), month("2026-04-01")])).toBe(false);
    expect(
      hasYear([month("2026-03-01", { waterings: 4 }), month("2026-04-01", { waterings: 1 })]),
    ).toBe(true);
  });

  it("names the months watered most and least often, and what was predicted", () => {
    const months = [
      month("2025-07-01", { typical_days: 6, predicted_days: 5.4 }),
      month("2025-10-01", { typical_days: 8.5, predicted_days: 8 }),
      month("2026-01-01", { typical_days: 11, predicted_days: 12.2 }),
    ];

    expect(describeYear(months, t, "en")).toEqual([
      "Watered about every 6 days in July, and every 11 in January.",
      "Sunfleck predicted every 5 to 12 days.",
    ]);
  });

  it("says it once when every month was the same", () => {
    const months = [
      month("2026-03-01", { typical_days: 1, predicted_days: 7 }),
      month("2026-04-01", { typical_days: 1.4, predicted_days: 7 }),
    ];

    expect(describeYear(months, t, "en")).toEqual([
      "Watered about every day.",
      "Sunfleck predicted every 7 days.",
    ]);
  });

  it("dots the soil answer given most often, the one needing a change when tied", () => {
    expect(commonAnswer(month("2026-04-01"))).toBeNull();
    expect(commonAnswer(month("2026-04-01", { just_right: 3, still_wet: 1 }))).toBe("just_right");
    expect(commonAnswer(month("2026-04-01", { just_right: 2, still_wet: 2 }))).toBe("still_wet");
  });
});
