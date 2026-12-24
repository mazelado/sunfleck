import type { TFunction } from "i18next";

import { localDate } from "../../lib/dates";
import { addDays } from "./grouping";

/**
 * "tonight", "tomorrow night" or "Thursday night": the night of a date's forecast low. Lows usually
 * come before dawn, so that's the night before the date: a low dated tomorrow is tonight's.
 */
export function nightOfLow(lowOn: string, today: string, t: TFunction, locale: string): string {
  const on = addDays(lowOn, -1);
  if (on <= today) return t("weather.tonight");
  if (on === addDays(today, 1)) return t("weather.tomorrowNight");
  const day = new Intl.DateTimeFormat(locale, { weekday: "long" }).format(localDate(on));
  return t("weather.nightOf", { day });
}
