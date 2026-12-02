import { localToday } from "../sensors/chartDays";
import { addDays } from "../today/grouping";

// As the server allows: up to 60 days, first and last included, as for a plant sitter link.
export const MAX_AWAY_DAYS = 60;

/** The days in the page's address, or a week from tomorrow to start with. */
export function awayDays(params: URLSearchParams, today = localToday()) {
  const from = params.get("from") ?? addDays(today, 1);
  const to = params.get("to") ?? addDays(from, 6);
  return { from, to };
}

type AwayDaysProblem =
  "away.daysRequired" | "away.startsInThePast" | "away.endsBeforeStart" | "away.tooLong";

/** Why the days can't be asked about, as a translation key; null when they can. */
export function awayDaysProblem(
  from: string,
  to: string,
  today = localToday(),
): AwayDaysProblem | null {
  if (!from || !to) return "away.daysRequired";
  if (from < today) return "away.startsInThePast";
  if (to < from) return "away.endsBeforeStart";
  if (to > addDays(from, MAX_AWAY_DAYS - 1)) return "away.tooLong";
  return null;
}
