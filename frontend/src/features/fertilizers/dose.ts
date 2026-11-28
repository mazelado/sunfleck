/**
 * A liquid or soluble fertilizer's dose: "20 ml in 4.5 litres of water", or "1 tsp per
 * gallon". The API stores it metric (ml or g, in litres); people enter it as on the label.
 */
import type { Fertilizer, FertilizerInput, Strength } from "../../api/fertilizers";
import type { UnitSystem } from "../../lib/units";

/** What the dose is measured in, as on a label: ml, teaspoons and tablespoons by volume. */
export type DoseEntryUnit = "ml" | "tsp" | "tbsp" | "g";
export type WaterEntryUnit = "litres" | "gallons";

export const DOSE_UNITS: Record<UnitSystem, readonly DoseEntryUnit[]> = {
  metric: ["ml", "tsp", "tbsp", "g"],
  imperial: ["tsp", "tbsp", "ml", "g"],
};
export const WATER_ENTRY_UNITS: Record<UnitSystem, readonly WaterEntryUnit[]> = {
  metric: ["litres", "gallons"],
  imperial: ["gallons", "litres"],
};

// US measures, as on the labels that use them.
const ML_PER = { ml: 1, tsp: 4.92892, tbsp: 14.7868 } as const;
const LITRES_PER = { litres: 1, gallons: 3.78541 } as const;

export interface DoseEntry {
  amount: number;
  unit: DoseEntryUnit;
  water: number;
  waterUnit: WaterEntryUnit;
}

/** A dose as entered, as the API stores it. */
export function doseToApi(
  entry: DoseEntry,
): Pick<FertilizerInput, "dose_amount" | "dose_unit" | "dose_water_litres"> {
  return {
    dose_amount:
      entry.unit === "g" ? round(entry.amount) : round(entry.amount * ML_PER[entry.unit]),
    dose_unit: entry.unit === "g" ? "g" : "ml",
    dose_water_litres: round(entry.water * LITRES_PER[entry.waterUnit]),
  };
}

/**
 * A fertilizer's dose in the units it was most likely entered in: spoons and gallons for
 * someone using imperial units, when the amounts come out even, and ml and litres otherwise.
 */
export function doseFromApi(fertilizer: Fertilizer, units: UnitSystem): DoseEntry | null {
  const { dose_amount: amount, dose_unit: unit, dose_water_litres: litres } = fertilizer;
  if (amount === null || unit === null || litres === null) {
    return null;
  }
  const evenIn = (value: number) => {
    const even = Math.round(value * 4) / 4;
    return even > 0 && Math.abs(value - even) / value < 0.01 ? even : null;
  };
  let entry: DoseEntry = { amount, unit, water: litres, waterUnit: "litres" };
  if (units === "imperial") {
    const gallons = evenIn(litres / LITRES_PER.gallons);
    if (gallons !== null) {
      entry = { ...entry, water: gallons, waterUnit: "gallons" };
    }
  }
  if (unit === "ml" && (units === "imperial" || entry.waterUnit === "gallons")) {
    for (const spoon of ["tsp", "tbsp"] as const) {
      const spoons = evenIn(amount / ML_PER[spoon]);
      if (spoons !== null && (spoon === "tsp" || spoons >= 1)) {
        entry = { ...entry, amount: spoons, unit: spoon };
        if (spoons < 3) break; // 3 tsp or more reads better as tablespoons, if they're even
      }
    }
  }
  return entry;
}

/** N-P-K as on a label: "4-1.5-8" (or "4-1,5-8" in Spanish), if it's known. */
export function formatNpk(fertilizer: Fertilizer, locale: string): string | null {
  const { nitrogen, phosphorus, potassium } = fertilizer;
  if (nitrogen === null || phosphorus === null || potassium === null) {
    return null;
  }
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  return [nitrogen, phosphorus, potassium].map((value) => format.format(value)).join("-");
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

const FRACTION: Record<Strength, number> = { full: 1, half: 0.5, quarter: 0.25 };

/** How much to mix at a strength: half strength of "5 ml in 1 litre" is 2.5 ml in 1 litre. */
export function doseAt(dose: DoseEntry, strength: Strength): DoseEntry {
  return { ...dose, amount: dose.amount * FRACTION[strength] };
}
