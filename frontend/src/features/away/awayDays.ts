import { todayIso } from "../../lib/dates";
import { addDays } from "../today/grouping";

// As the server allows: up to 60 days, first and last included, as for a plant sitter link.
export const MAX_AWAY_DAYS = 60;

/** The days in the page's address, or a week from tomorrow to start with. */
export function awayDays(params: URLSearchParams, today = todayIso()) {
  const from = day(params.get("from")) ?? addDays(today, 1);
  const to = day(params.get("to")) ?? (from ? addDays(from, 6) : "");
  return { from, to };
}

/** A day from the address: empty while its field is, null when it's missing or not a date. */
function day(value: string | null): string | null {
  if (value === "") return "";
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))
    ? value
    : null;
}

type AwayDaysProblem =
  "away.daysRequired" | "away.startsInThePast" | "away.endsBeforeStart" | "away.tooLong";

/** Why the days can't be asked about, as a translation key; null when they can. */
export function awayDaysProblem(
  from: string,
  to: string,
  today = todayIso(),
): AwayDaysProblem | null {
  if (!from || !to) return "away.daysRequired";
  if (from < today) return "away.startsInThePast";
  if (to < from) return "away.endsBeforeStart";
  if (to > addDays(from, MAX_AWAY_DAYS - 1)) return "away.tooLong";
  return null;
}
