import type { TFunction } from "i18next";

import { relativeTime } from "../../lib/relativeTime";

/**
 * A soil sensor's factor in a watering prediction, in plain words ("The soil is still moist
 * (42%, water at about 28%): wait until tomorrow"); null for other factors.
 */
export function explainSoilFactor(
  code: string,
  details: Record<string, unknown>,
  t: TFunction,
  locale: string,
): string | null {
  const percent = (key: string) =>
    new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }).format(
      Number(details[key]) / 100,
    );
  const reading = () => ({ value: percent("value"), point: percent("watering_point") });
  switch (code) {
    case "soil_moist":
      return details.limit_reached === true
        ? t("schedules.factors.soilMoistLimit", reading())
        : t("schedules.factors.soilMoist", reading());
    case "soil_dry":
      return t("schedules.factors.soilDry", reading());
    case "soil_learning":
      return t("schedules.factors.soilLearning", {
        count: Number(details.answers),
        needed: Number(details.needed),
      });
    case "soil_sensor_stale":
      return typeof details.measured_at === "string"
        ? t("schedules.factors.soilStale", { when: relativeTime(details.measured_at, locale) })
        : t("schedules.factors.soilNoReading");
    default:
      return null;
  }
}
