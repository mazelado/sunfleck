import type { TFunction } from "i18next";

/** How long a plant was with you, in the plainest unit: days, then months, then years. */
export function duration(from: string, to: string, t: TFunction): string {
  const days = Math.max(
    0,
    Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000),
  );
  if (days < 60) return t("lookBack.duration.days", { count: days });
  const months = Math.round(days / 30.44);
  if (months < 24) return t("lookBack.duration.months", { count: months });
  return t("lookBack.duration.years", { count: Math.floor(months / 12) });
}
