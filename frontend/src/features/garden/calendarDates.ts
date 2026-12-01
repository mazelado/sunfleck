import type { CalendarEntry, WishCalendarEntry } from "../../api/garden";

/** Coming up: starting within this many days. */
const SOON_DAYS = 28;

/** A step on the sowing calendar: for seeds the household has, or a crop on its wishlist. */
export interface CalendarItem {
  key: string;
  name: string;
  action: CalendarEntry["action"];
  starts_on: string;
  ends_on: string;
  /** The seeds', for **Sown**; none for a wish. */
  seed: CalendarEntry | null;
  wish: boolean;
}

/** Days from one ISO date to another. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

/** The seeds' steps and the wishes', soonest first (the seeds' first on the same day). */
export function calendarItems(
  entries: CalendarEntry[],
  wishes: WishCalendarEntry[],
): CalendarItem[] {
  const items: CalendarItem[] = [
    ...entries.map((entry) => ({
      ...entry,
      key: `seed-${String(entry.seed_id)}-${entry.action}-${entry.starts_on}`,
      seed: entry,
      wish: false,
    })),
    ...wishes.map((entry) => ({
      ...entry,
      key: `wish-${String(entry.wish_id)}-${entry.action}-${entry.starts_on}`,
      seed: null,
      wish: true,
    })),
  ];
  // A stable sort: seeds stay before wishes starting the same day.
  return items.sort((a, b) => a.starts_on.localeCompare(b.starts_on));
}

/** The items to do now (their dates include today), soon, and later. */
export function groupEntries<T extends { starts_on: string }>(
  entries: T[],
  today: string,
): Record<"now" | "soon" | "later", T[]> {
  const groups: Record<"now" | "soon" | "later", T[]> = { now: [], soon: [], later: [] };
  for (const entry of entries) {
    if (entry.starts_on <= today) groups.now.push(entry);
    else if (daysBetween(today, entry.starts_on) <= SOON_DAYS) groups.soon.push(entry);
    else groups.later.push(entry);
  }
  return groups;
}
