import type { Milestone } from "../../api/milestones";

// The milestones whose note on Today was closed, on this device.
const STORAGE_KEY = "sunfleck:milestones-closed";

export function milestoneKey(milestone: Milestone): string {
  return `${milestone.kind}:${String(milestone.plant_id)}:${milestone.reached_on}`;
}

export function readClosed(): string[] {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(stored) ? stored.filter((key) => typeof key === "string") : [];
  } catch {
    return [];
  }
}

/** Remember these as closed; older ones are forgotten, as they're no longer shown anyway. */
export function writeClosed(keys: string[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
  } catch {
    // Private browsing, or storage full: it's closed until the page is reloaded.
  }
}
