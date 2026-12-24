import type { TFunction } from "i18next";

import type { LightSource, Location } from "../../api/places";
import {
  cmToDisplay,
  formatNumber,
  formatTemperature,
  lengthUnit,
  type UnitSystem,
} from "../../lib/units";

/** What a room or spot is like, for its page. */
export function describeConditions(
  location: Location,
  t: TFunction,
  units: UnitSystem,
  locale: string,
): string[] {
  const parts: string[] = [];
  if (location.kind === "outdoor") {
    parts.push(...describeBed(location, t, units));
    return parts;
  }
  const { temperature_min_c: low, temperature_max_c: high } = location;
  if (low !== null && high !== null) {
    parts.push(
      t("places.temperatureRange", {
        min: formatTemperature(low, units, locale),
        max: formatTemperature(high, units, locale),
      }),
    );
  } else if (low !== null || high !== null) {
    parts.push(formatTemperature((low ?? high) as number, units, locale));
  }
  if (location.humidity) {
    parts.push(t(`places.humidity${pascal(location.humidity)}` as "places.humidityLow"));
  }
  return parts;
}

/** An outdoor spot in a list, in short: "Outdoor · Raised bed · 120 × 240 cm · Full sun". */
export function describeSpot(location: Location, t: TFunction, units: UnitSystem): string[] {
  return [
    t("places.outdoor"),
    ...describeBed(location, t, units),
    ...(location.exposure ? [t(`places.sunShort.${location.exposure}`)] : []),
  ];
}

function describeBed(location: Location, t: TFunction, units: UnitSystem): string[] {
  if (!location.bed_type) {
    return [];
  }
  const parts: string[] = [t(`places.bed${pascal(location.bed_type)}` as "places.bedRaised")];
  const { bed_width_cm: width, bed_length_cm: length } = location;
  if (width && length) {
    parts.push(
      t("places.bedSize", {
        width: cmToDisplay(width, units),
        length: cmToDisplay(length, units),
        unit: lengthUnit(units),
      }),
    );
  }
  return parts;
}

/** How much sun an outdoor spot gets, with its hours; null while it isn't set. */
export function describeSun(location: Location, t: TFunction): string | null {
  return location.exposure
    ? t(`places.exposure${pascal(location.exposure)}` as "places.exposureShade")
    : null;
}

export function describeLight(light: LightSource, t: TFunction, locale: string): string[] {
  if (light.kind === "window") {
    // Without a name, it's called by the way it faces already (lightName).
    if (!light.name) return [];
    return [t("places.windowSummary", { direction: t(`directions.${light.direction ?? "N"}`) })];
  }
  const parts = [
    t("places.growLightSummary", {
      ppfd: light.ppfd,
      on: light.on_time?.slice(0, 5),
      off: light.off_time?.slice(0, 5),
    }),
  ];
  if (light.dli !== null && light.hours_per_day !== null) {
    parts.push(
      t("places.growLightDli", {
        hours: formatNumber(light.hours_per_day, locale),
        dli: formatNumber(light.dli, locale),
      }),
    );
  }
  return parts;
}

/** "MM-DD" as "9 April", in the person's language. */
export function formatFrostDate(monthDay: string, locale: string): string {
  const [month, day] = monthDay.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(2000, (month ?? 1) - 1, day ?? 1)),
  );
}

function pascal(value: string): string {
  return value
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");
}

export type LightWord = "dim" | "medium" | "bright" | "veryBright";

/**
 * A day's light (DLI, mol/m²/day) in a word, as houseplant guides describe light: dim under 5,
 * medium to 10, bright to 20, very bright above.
 */
export function lightWord(dli: number): LightWord {
  if (dli < 5) return "dim";
  if (dli < 10) return "medium";
  if (dli < 20) return "bright";
  return "veryBright";
}
