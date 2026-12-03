import type { TFunction } from "i18next";

/** "today", "yesterday" or "on 3 Nov 2026": when a watering was, to say which one is meant. */
export function wateredWhen(
  performedAt: string,
  t: TFunction,
  locale: string,
  now = new Date(),
): string {
  const day = new Date(performedAt);
  const days = Math.round(
    (Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) -
      Date.UTC(day.getFullYear(), day.getMonth(), day.getDate())) /
      86_400_000,
  );
  if (days === 0) return t("care.wateredToday");
  if (days === 1) return t("care.wateredYesterday");
  return t("care.wateredOn", {
    date: new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(day),
  });
}
