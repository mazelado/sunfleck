import type { TFunction } from "i18next";

import type { MonthOfCare } from "../../api/schedules";

export type SoilAnswer = "too_dry" | "just_right" | "still_wet";

// When answers are tied, the one that most needs a change wins.
const ANSWER_ORDER: SoilAnswer[] = ["too_dry", "still_wet", "just_right"];

/** Whether there's a year worth showing: waterings in at least two different months. */
export function hasYear(months: MonthOfCare[]): boolean {
  return months.filter((month) => month.waterings > 0).length >= 2;
}

/** The soil answer given most often in a month, or null without answers. */
export function commonAnswer(month: MonthOfCare): SoilAnswer | null {
  const most = Math.max(...ANSWER_ORDER.map((answer) => month[answer]));
  if (most === 0) {
    return null;
  }
  return ANSWER_ORDER.find((answer) => month[answer] === most) ?? null;
}

/** A month's name ("July"), or with its year ("July 2025"). */
export function monthName(month: string, locale: string, style: "long" | "short" = "long") {
  const [year, number] = month.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, { month: style }).format(
    new Date(year ?? 1970, (number ?? 1) - 1, 15),
  );
}

/**
 * The year in words: how often the plant was watered, at its most and least often, and what
 * Sunfleck predicted. "Watered about every 6 days in July, and every 11 in January."
 */
export function describeYear(months: MonthOfCare[], t: TFunction, locale: string): string[] {
  const watered = months.filter((month) => month.typical_days !== null);
  const lines: string[] = [];
  if (watered.length > 0) {
    const days = (month: MonthOfCare) => Math.round(month.typical_days ?? 0);
    const often = watered.reduce((best, month) => (days(month) < days(best) ? month : best));
    const rarely = watered.reduce((best, month) => (days(month) > days(best) ? month : best));
    lines.push(
      days(often) === days(rarely)
        ? t("schedules.year.wateredEvery", { count: days(often) })
        : t("schedules.year.wateredRange", {
            count: days(often),
            oftenMonth: monthName(often.month, locale),
            rarely: days(rarely),
            rarelyMonth: monthName(rarely.month, locale),
          }),
    );
  }
  const predicted = months.flatMap((month) =>
    month.predicted_days === null ? [] : [Math.round(month.predicted_days)],
  );
  if (predicted.length > 0) {
    const low = Math.min(...predicted);
    const high = Math.max(...predicted);
    lines.push(
      low === high
        ? t("schedules.year.predictedEvery", { count: low })
        : t("schedules.year.predictedRange", { low, high }),
    );
  }
  return lines;
}

/** The months it was in flower, in words: "In flower in March, April and May." Null if it
 * wasn't, in these months. */
export function describeFlowering(
  months: MonthOfCare[],
  t: TFunction,
  locale: string,
): string | null {
  const names = months
    .filter((month) => month.in_flower_days > 0)
    .map((month) => monthName(month.month, locale));
  if (names.length === 0) {
    return null;
  }
  const list = new Intl.ListFormat(locale, { type: "conjunction" }).format(names);
  return t("schedules.year.inFlower", { months: list });
}
