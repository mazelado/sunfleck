import type { MonthOnTime, PlantAnswers } from "../../api/report";

/** Care counted in a month: on time, late and skipped. */
function monthTotal(month: MonthOnTime): number {
  return month.on_time + month.late + month.skipped;
}

/** The year's totals, and the share on time as a whole percentage (null without care). */
export function yearTotals(months: MonthOnTime[]) {
  const onTime = months.reduce((sum, month) => sum + month.on_time, 0);
  const late = months.reduce((sum, month) => sum + month.late, 0);
  const skipped = months.reduce((sum, month) => sum + month.skipped, 0);
  const total = onTime + late + skipped;
  return { onTime, late, skipped, total, share: total ? Math.round((onTime / total) * 100) : null };
}

/** The share of a month's care done on time, as a percentage; null without care. */
export function monthShare(month: MonthOnTime): number | null {
  const total = monthTotal(month);
  return total ? Math.round((month.on_time / total) * 100) : null;
}

/** How many answers a plant gave in all. */
export function answerCount(plant: PlantAnswers): number {
  return plant.too_dry + plant.just_right + plant.still_wet;
}
