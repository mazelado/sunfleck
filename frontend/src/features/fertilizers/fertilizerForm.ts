/** The fertilizer form's values, and what's sent to the API from them. */
import type { Fertilizer, FertilizerForm, FertilizerInput } from "../../api/fertilizers";
import type { UnitSystem } from "../../lib/units";
import type { DoseValues } from "./DoseFields";
import { doseFromApi, doseToApi } from "./dose";

export interface FertilizerValues {
  name: string;
  form: FertilizerForm;
  nitrogen: number | string;
  phosphorus: number | string;
  potassium: number | string;
  dose: DoseValues;
  lasts_weeks: number | string;
  notes: string;
  /** How much the bottle holds, in ml (or g for a dose in grams); "" for none. */
  bottle: number | string;
}

export function initialValues(
  fertilizer: Fertilizer | undefined,
  units: UnitSystem,
): FertilizerValues {
  const dose = fertilizer ? doseFromApi(fertilizer, units) : null;
  return {
    name: fertilizer?.name ?? "",
    form: fertilizer?.form ?? "liquid",
    nitrogen: fertilizer?.nitrogen ?? "",
    phosphorus: fertilizer?.phosphorus ?? "",
    potassium: fertilizer?.potassium ?? "",
    dose: dose ?? {
      amount: "",
      unit: units === "imperial" ? "tsp" : "ml",
      water: "",
      waterUnit: units === "imperial" ? "gallons" : "litres",
    },
    lasts_weeks: fertilizer?.lasts_weeks ?? "",
    notes: fertilizer?.notes ?? "",
    bottle: fertilizer?.bottle?.amount ?? "",
  };
}

/** A number as typed, or null when the field is empty or not a number yet. */
function entered(value: number | string): number | null {
  const number = Number(value);
  return value !== "" && Number.isFinite(number) ? number : null;
}

/** The unit a bottle is measured in: the dose's, by volume (ml) or by weight (g). */
export function bottleUnit(values: FertilizerValues): "ml" | "g" {
  return values.dose.unit === "g" ? "g" : "ml";
}

/** Whether a liquid feed's dose has an amount or the water, but not both. */
export function doseIncomplete(values: FertilizerValues): boolean {
  const { amount, water } = values.dose;
  return values.form === "liquid" && (entered(amount) === null) !== (entered(water) === null);
}

/**
 * What's sent: only what fits the form (a dose for liquid feeds, how long it lasts for
 * slow-release ones), so switching forms back and forth leaves nothing stale behind.
 */
export function toInput(values: FertilizerValues): FertilizerInput {
  const amount = entered(values.dose.amount);
  const water = entered(values.dose.water);
  const dose =
    values.form === "liquid" && amount !== null && water !== null
      ? doseToApi({ ...values.dose, amount, water })
      : { dose_amount: null, dose_unit: null, dose_water_litres: null };
  return {
    name: values.name,
    form: values.form,
    nitrogen: entered(values.nitrogen),
    phosphorus: entered(values.phosphorus),
    potassium: entered(values.potassium),
    ...dose,
    lasts_weeks: values.form === "slow_release" ? entered(values.lasts_weeks) : null,
    notes: values.notes,
    // 0 removes it: a bottle is measured in the dose's unit, so it needs a dose.
    bottle_amount: dose.dose_unit ? (entered(values.bottle) ?? 0) : 0,
  };
}
