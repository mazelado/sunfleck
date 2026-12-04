import type { TFunction } from "i18next";

import type { Flowering } from "../../api/flowering";
import { localDate, todayIso } from "../garden/dates";
import { formatDate } from "../plants/dates";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Days from `from` to `to`, both counted: a flowering that started and ended on the same day
 * lasted 1 day. */
function daysInFlower(from: string, to: string): number {
  return Math.round((localDate(to).getTime() - localDate(from).getTime()) / DAY_MS) + 1;
}

/** How long, in words: days for the first two weeks, then weeks. */
export function floweringLength(t: TFunction, from: string, to: string): string {
  const days = daysInFlower(from, to);
  if (days < 14) return t("flowering.days", { count: days });
  return t("flowering.weeks", { count: Math.round(days / 7) });
}

/** "In flower since 3 Mar 2026 (2 weeks)", or "3 Mar 2026 to 20 Apr 2026 · 7 weeks". */
export function describeFlowering(t: TFunction, locale: string, flowering: Flowering): string {
  const from = formatDate(flowering.started_on, locale);
  if (flowering.ended_on === null) {
    const length = floweringLength(t, flowering.started_on, todayIso());
    return t("flowering.since", { date: from, length });
  }
  return t("flowering.period", {
    from,
    to: formatDate(flowering.ended_on, locale),
    length: floweringLength(t, flowering.started_on, flowering.ended_on),
  });
}
