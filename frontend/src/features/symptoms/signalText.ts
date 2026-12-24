import type { TFunction } from "i18next";

import type { Signal } from "../../api/symptoms";
import { formatNumber, formatTemperature, type UnitSystem } from "../../lib/units";

/** A true signal as the fact behind it: "2 of the last 3 soil answers were still wet." */
export function signalText(signal: Signal, t: TFunction, units: UnitSystem, locale: string) {
  const d = signal.details;
  const number = (value: unknown) => formatNumber(Number(value), locale);
  const degrees = (value: unknown) => formatTemperature(Number(value), units, locale);
  switch (signal.code) {
    case "soil_still_wet":
    case "soil_too_dry":
      return t(`symptomGuide.signals.${signal.code}`, { count: Number(d.count), of: d.of });
    case "watered_often":
    case "watered_late":
      return t("symptomGuide.signals.watered", {
        every: number(d.every_days),
        suggested: number(d.suggested_days),
      });
    case "low_light":
    case "high_light":
    case "dry_air":
      return t(`symptomGuide.signals.${signal.code}`, { location: d.location });
    case "cold":
    case "hot": {
      const values = { temperature: degrees(d.temperature_c), limit: degrees(d.limit_c) };
      if (typeof d.on === "string") {
        const day = new Intl.DateTimeFormat(locale, { weekday: "long" }).format(
          new Date(`${d.on}T12:00:00`),
        );
        return t(`symptomGuide.signals.${signal.code}Outside`, { ...values, day });
      }
      return t(`symptomGuide.signals.${signal.code}Inside`, { ...values, location: d.location });
    }
    case "new_plant":
      return Number(d.days) === 0
        ? t("symptomGuide.signals.newToday")
        : t("symptomGuide.signals.new_plant", { count: Number(d.days) });
    case "not_fed":
      return t("symptomGuide.signals.not_fed", {
        count: Number(d.days),
        suggested: d.suggested_days,
      });
    case "fed_often":
      return t("symptomGuide.signals.fed_often", { count: Number(d.count), of: d.of });
    case "resting":
      return d.dormant ? t("symptomGuide.signals.dormant") : t("symptomGuide.signals.winter");
    default:
      return signal.code;
  }
}

// What a signal that couldn't be worked out is about, for "Sunfleck couldn't check ...".
type Topic = "soil" | "watering" | "light" | "air" | "temperature" | "feeding";
const UNCHECKED: Partial<Record<string, Topic>> = {
  soil_still_wet: "soil",
  soil_too_dry: "soil",
  watered_often: "watering",
  watered_late: "watering",
  low_light: "light",
  high_light: "light",
  dry_air: "air",
  cold: "temperature",
  hot: "temperature",
  not_fed: "feeding",
  fed_often: "feeding",
};

/** What Sunfleck couldn't check, in words, once each: ["its soil answers", "its light"]. */
export function uncheckedText(codes: string[], t: TFunction): string[] {
  const topics = new Set<Topic>();
  for (const code of codes) {
    const topic = UNCHECKED[code];
    if (topic) topics.add(topic);
  }
  return [...topics].map((topic) => t(`symptomGuide.unchecked.${topic}`));
}
