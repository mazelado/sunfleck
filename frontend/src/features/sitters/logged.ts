import type { SitterTask } from "../../api/sitters";

/** Care the sitter has logged on this page: done or skipped, and whether it can be undone. */
export interface Logged {
  eventId: number;
  skipped: boolean;
  undoUntil: string;
  /** When, by this browser's clock. */
  loggedAt: number;
  /** What it was, to keep showing it: the server lists only what's still to do. */
  task: SitterTask;
}

/** Today's logged care, by `taskKey`. */
export type LoggedToday = Record<string, Logged>;

/** A task on the page. By day too: watered today, a plant can need water tomorrow again. */
export const taskKey = (task: SitterTask) => `${String(task.schedule_id)}-${task.day}`;

const STORED = "sunfleck-sitter";

/** What was logged on this day in this tab, so it's still there after a reload. */
export function storedCare(token: string, today: string): LoggedToday {
  try {
    const stored = JSON.parse(sessionStorage.getItem(STORED) ?? "{}") as {
      token?: string;
      today?: string;
      logged?: LoggedToday;
    };
    return stored.token === token && stored.today === today ? (stored.logged ?? {}) : {};
  } catch {
    return {};
  }
}

export function storeCare(token: string, today: string, logged: LoggedToday) {
  try {
    sessionStorage.setItem(STORED, JSON.stringify({ token, today, logged }));
  } catch {
    // Storage full or turned off: it's shown until the page is reloaded.
  }
}
