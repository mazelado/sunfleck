import type { TFunction } from "i18next";

import type { Spot } from "../../api/places";

/** "Bedroom, east window", "Office, Shelf light", "Patio". */
export function spotName(spot: Spot, t: TFunction): string {
  if (spot.kind === "outdoor") {
    return spot.location_name;
  }
  const light =
    spot.light_name ||
    (spot.kind === "window"
      ? t("spots.window", { direction: t(`directions.${spot.direction ?? "N"}`) })
      : t("places.growLight"));
  return t("spots.name", { location: spot.location_name, light });
}

/** "About 4.5 times the light it gets now", or as much, or less. */
export function comparedToNow(times: number, t: TFunction, locale: string): string {
  if (times >= 1.5) {
    const formatted = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(times);
    return t("spots.moreLight", { times: formatted });
  }
  return times >= 0.8 ? t("spots.sameLight") : t("spots.lessLight");
}

/** "Good all year", "Good in spring and autumn", or "A bit low all year". */
export function fitText(
  spot: Pick<Spot, "seasons" | "good_seasons">,
  t: TFunction,
  locale: string,
) {
  if (spot.good_seasons === spot.seasons.length) {
    return t("spots.goodAllYear");
  }
  const good = spot.seasons.filter((fit) => fit.verdict === "good");
  if (good.length > 0) {
    const seasons = new Intl.ListFormat(locale, { type: "conjunction" }).format(
      good.map((fit) => t(`spots.seasons.${fit.season}`)),
    );
    return t("spots.goodIn", { seasons });
  }
  if (spot.seasons.every((fit) => fit.verdict === "bright")) {
    return t("spots.brightAllYear");
  }
  return spot.seasons.some((fit) => fit.verdict === "low")
    ? t("spots.lowSometimes")
    : t("spots.aBitLowAllYear");
}
