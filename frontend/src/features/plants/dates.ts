import { localDate } from "../../lib/dates";

/** Format a "YYYY-MM-DD" date (no time zone) for display, e.g. "1 May 2026". */
export function formatDate(isoDate: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(localDate(isoDate));
}

/** Format a date and time from the API (with a time zone) for display, as a date. */
export function formatDateTime(isoDateTime: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(isoDateTime));
}
