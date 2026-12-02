import { describe, expect, it } from "vitest";

import type { Fertilizer } from "../../api/fertilizers";
import { doseFromApi, doseToApi, formatNpk } from "./dose";

const fertilizer = (fields: Partial<Fertilizer>): Fertilizer => ({
  id: 1,
  name: "Feed",
  form: "liquid",
  nitrogen: null,
  phosphorus: null,
  potassium: null,
  dose_amount: null,
  dose_unit: null,
  dose_water_litres: null,
  lasts_weeks: null,
  notes: "",
  bottle: null,
  ...fields,
});

describe("fertilizer doses", () => {
  it("stores a dose in ml or g, per litre", () => {
    expect(doseToApi({ amount: 20, unit: "ml", water: 4.5, waterUnit: "litres" })).toEqual({
      dose_amount: 20,
      dose_unit: "ml",
      dose_water_litres: 4.5,
    });
    expect(doseToApi({ amount: 1, unit: "tsp", water: 1, waterUnit: "gallons" })).toEqual({
      dose_amount: 4.93,
      dose_unit: "ml",
      dose_water_litres: 3.79,
    });
    expect(doseToApi({ amount: 5, unit: "g", water: 1, waterUnit: "litres" }).dose_unit).toBe("g");
  });

  it("shows a dose in the units it was likely entered in", () => {
    const perGallon = fertilizer({ dose_amount: 4.93, dose_unit: "ml", dose_water_litres: 3.79 });
    const tablespoon = fertilizer({ dose_amount: 14.79, dose_unit: "ml", dose_water_litres: 3.79 });
    const metric = fertilizer({ dose_amount: 20, dose_unit: "ml", dose_water_litres: 4.5 });

    expect(doseFromApi(perGallon, "imperial")).toEqual({
      amount: 1,
      unit: "tsp",
      water: 1,
      waterUnit: "gallons",
    });
    expect(doseFromApi(tablespoon, "imperial")).toMatchObject({ amount: 1, unit: "tbsp" });
    expect(doseFromApi(metric, "metric")).toEqual({
      amount: 20,
      unit: "ml",
      water: 4.5,
      waterUnit: "litres",
    });
    // Not even in spoons or gallons: kept as it was stored.
    expect(doseFromApi(metric, "imperial")).toMatchObject({ unit: "ml", waterUnit: "litres" });
    expect(doseFromApi(fertilizer({}), "metric")).toBeNull();
  });

  it("writes N-P-K as on a label, in the person's language", () => {
    const npk = fertilizer({ nitrogen: 4, phosphorus: 1.5, potassium: 8 });

    expect(formatNpk(npk, "en")).toBe("4-1.5-8");
    expect(formatNpk(npk, "es")).toBe("4-1,5-8");
    expect(formatNpk(fertilizer({}), "en")).toBeNull();
  });
});
