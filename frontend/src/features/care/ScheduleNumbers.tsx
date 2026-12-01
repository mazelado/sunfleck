import { List, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import type { Factor, Schedule } from "../../api/schedules";
import { formatNumber } from "../../lib/units";
import { TermText } from "../glossary/TermText";
import { FertilizingNumbers } from "./FertilizingNumbers";
import { AMOUNT_CODES } from "./scheduleText";

// What each factor is, in a word or two, for the sum. Weather plugins' factors are all "the
// weather"; others a plugin adds are "something else".
type FactorName =
  | "light"
  | "temperature"
  | "humidity"
  | "potSize"
  | "potMaterial"
  | "raisedBed"
  | "dormant"
  | "feedback"
  | "yourRoutine"
  | "weather";
const FACTOR_NAMES: Partial<Record<string, FactorName>> = {
  light: "light",
  temperature: "temperature",
  humidity: "humidity",
  pot_size: "potSize",
  pot_material: "potMaterial",
  raised_bed: "raisedBed",
  dormant: "dormant",
  feedback: "feedback",
  your_routine: "yourRoutine",
  rain: "weather",
  rain_forecast: "weather",
  water_balance: "weather",
  hot_spell: "weather",
  weather_temperature: "weather",
  very_cool: "weather",
};

interface ScheduleNumbersProps {
  schedule: Schedule;
  label: string;
}

/**
 * Step 3, the numbers: for watering, the care profile's days for the season and each factor's
 * multiplier, "7 days × 0.8 (pot size) × 1.1 (light) = 6.2: about every 6 days"; for
 * fertilizing, the profile's interval and strength, and the fertilizer's N-P-K and dose.
 */
export function ScheduleNumbers({ schedule, label }: ScheduleNumbersProps) {
  if (!schedule.care_type.counts_as_watering) {
    return <FertilizingNumbers schedule={schedule} label={label} />;
  }
  return <WateringNumbers schedule={schedule} label={label} />;
}

function WateringNumbers({ schedule, label }: ScheduleNumbersProps) {
  const { t, i18n } = useTranslation();
  const number = (value: number) => formatNumber(value, i18n.language, 2);
  const season = schedule.factors.find((factor) => factor.code === "season");
  const base = Number(season?.details.days);
  if (!season || !base || schedule.interval_days === null) {
    return null;
  }
  const multipliers = schedule.factors.filter(
    (factor) =>
      factor.code !== "season" && !AMOUNT_CODES.has(factor.code) && factor.multiplier !== 1,
  );
  const limit = schedule.factors.find((factor) => factor.code === "limit");
  const total = multipliers.reduce((product, factor) => product * factor.multiplier, base);
  const name = (factor: Factor) =>
    t(`schedules.numbers.factors.${FACTOR_NAMES[factor.code] ?? "other"}`);
  return (
    <List size="sm" spacing={2} pl={34} listStyleType="none" aria-label={label}>
      <List.Item>
        <TermText
          text={t("schedules.numbers.base", {
            count: base,
            season: t(`guide.seasons.${String(season.details.season) as "spring"}`),
          })}
        />
      </List.Item>
      {multipliers.map((factor) => (
        <List.Item key={factor.code}>
          {t("schedules.numbers.times", {
            multiplier: number(factor.multiplier),
            what: name(factor),
          })}
        </List.Item>
      ))}
      <List.Item>
        <Text span size="sm" fw={600}>
          {limit
            ? t("schedules.numbers.limited", {
                total: formatNumber(total, i18n.language),
                min: Number(limit.details.min_days),
                max: Number(limit.details.max_days),
                count: schedule.interval_days,
              })
            : t("schedules.numbers.total", {
                total: formatNumber(total, i18n.language),
                count: schedule.interval_days,
              })}
        </Text>
      </List.Item>
      <List.Item>
        <Text span size="xs" c="dimmed">
          {t("schedules.numbers.howToRead")}
        </Text>
      </List.Item>
    </List>
  );
}
