import type { TFunction } from "i18next";

import type { Finding } from "../../api/findings";
import { cmToDisplay, formatNumber, lengthUnit, type UnitSystem } from "../../lib/units";
import { signalText } from "../symptoms/signalText";

export interface FindingWords {
  title: string;
  /** What the data shows, always shown. */
  fact: string;
  /** One thing to try; none for good news. */
  todo: string | null;
  /** The evidence and the rule, behind "Show the numbers". */
  numbers: string[];
}

type FindingCode =
  | "at_limit"
  | "early_still_wet"
  | "routine"
  | "drying_out"
  | "low_light"
  | "high_light"
  | "not_fed"
  | "fed_often"
  | "watering_point";

const CODES = new Set<string>([
  "at_limit",
  "early_still_wet",
  "routine",
  "drying_out",
  "low_light",
  "high_light",
  "not_fed",
  "fed_often",
  "watering_point",
]);

/** The findings the Light card shows, next to the plant's light; the rest have a card of their own. */
export const LIGHT_FINDINGS = new Set<string>(["low_light", "high_light"]);

interface Context {
  t: TFunction;
  plantName: string;
  units: UnitSystem;
  locale: string;
}

/** A finding's title from its code, or null for one this version doesn't know. */
export function findingTitle(code: string, t: TFunction): string | null {
  return CODES.has(code) ? t(`findings.${code as FindingCode}.title`) : null;
}

/** A finding in words: what it shows, what to try, and the numbers behind it. */
export function findingWords(
  finding: Finding,
  { t, plantName, units, locale }: Context,
): FindingWords | null {
  // A finding this version of the app doesn't know yet is left out.
  if (!CODES.has(finding.code) || LIGHT_FINDINGS.has(finding.code)) return null;
  const code = finding.code as Exclude<FindingCode, "low_light" | "high_light">;
  const d = finding.details;
  const number = (value: unknown) => formatNumber(Number(value), locale);
  const signal = (signalCode: string) =>
    signalText({ code: signalCode, details: d }, t, units, locale);
  const words = (fact: string, todo: string | null, ...numbers: string[]): FindingWords => ({
    title: t(`findings.${code}.title`),
    fact,
    todo,
    numbers,
  });
  switch (code) {
    case "at_limit": {
      const answer = d.answer === "still_wet" ? "still_wet" : "too_dry";
      return words(
        t(`findings.at_limit.${answer}`, { plant: plantName, count: Number(d.count), of: d.of }),
        t(`findings.at_limit.try_${answer}`),
        t("findings.at_limit.numbers", { limit: number(d.limit) }),
        t("findings.at_limit.rule"),
      );
    }
    case "early_still_wet":
      return words(
        t("findings.early_still_wet.fact", {
          every: number(d.every_days),
          suggested: number(d.suggested_days),
        }),
        t("findings.early_still_wet.try"),
        signal("watered_often"),
        signal("soil_still_wet"),
        t("findings.early_still_wet.rule"),
      );
    case "routine":
      return words(
        t("routine.suggest", { yours: d.your_days, schedule: d.schedule_days }),
        null,
        t("findings.routine.rule"),
      );
    case "drying_out": {
      const size = d.pot_diameter_cm
        ? `${number(cmToDisplay(Number(d.pot_diameter_cm), units))} ${lengthUnit(units)}`
        : null;
      return words(
        t("findings.drying_out.fact"),
        size ? t("findings.drying_out.tryPot", { size }) : t("findings.drying_out.try"),
        t("findings.drying_out.rule"),
      );
    }
    case "not_fed":
    case "fed_often":
      return words(signal(code), t(`findings.${code}.try`), t(`findings.${code}.rule`));
    case "watering_point":
      return words(
        t("findings.watering_point.fact", { sensor: d.sensor, value: number(d.value) }),
        null,
        t("findings.watering_point.numbers", { count: Number(d.answers) }),
      );
  }
}
