import type { SensorDay } from "../../api/sensors";
import type { Slots } from "../../components/chart/chartScale";
import { addDays } from "../today/grouping";

/** How many days the chart shows, today included. */
export const CHART_DAYS = 30;

/** Today on this device, as "YYYY-MM-DD". */
export function localToday(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${String(now.getFullYear())}-${month}-${day}`;
}

/** Each of the last 30 days, oldest first, with its readings, or null for a day without any. */
export function chartSlots(days: SensorDay[], today: string): Slots<SensorDay> {
  const first = addDays(today, 1 - CHART_DAYS);
  const byDate = new Map(days.map((day) => [day.date, day]));
  return Array.from(
    { length: CHART_DAYS },
    (_, index) => byDate.get(addDays(first, index)) ?? null,
  );
}

/** The lowest and highest reading of these days, and the average of all their readings. */
export function chartRange(days: SensorDay[]): { low: number; high: number; mean: number } {
  const count = days.reduce((sum, day) => sum + day.count, 0);
  const total = days.reduce((sum, day) => sum + day.mean * day.count, 0);
  return {
    low: Math.min(...days.map((day) => day.low)),
    high: Math.max(...days.map((day) => day.high)),
    mean: count > 0 ? total / count : 0,
  };
}
