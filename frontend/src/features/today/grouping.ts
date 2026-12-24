import type { Task } from "../../api/today";

/** Group items by a key, keeping the order in which each key first appears. */
export function groupBy<T>(items: T[], key: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const name = key(item);
    groups.set(name, [...(groups.get(name) ?? []), item]);
  }
  return groups;
}

/** A "YYYY-MM-DD" date `days` later (or earlier, if negative). */
export function addDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, (day ?? 1) + days));
  return date.toISOString().slice(0, 10);
}

/** The day it is where the plant is: it may be in another time zone than this device. */
export function plantTodayOf(task: Task): string {
  return addDays(task.due_on, -task.days_until);
}
