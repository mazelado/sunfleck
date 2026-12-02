import { Stack, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { type Schedule, useScheduleYear } from "../../api/schedules";
import { Chart } from "../../components/chart/Chart";
import { UsageText } from "../report/UsageText";
import { commonAnswer, describeYear, hasYear, monthName } from "./yearText";

const ANSWER_COLOR = { too_dry: "yellow", just_right: "leaf", still_wet: "blue" } as const;

/**
 * A watering schedule's last 12 months: the days between waterings each month, next to what
 * Sunfleck predicted, and the soil answer given most often. Shown once there are waterings in
 * two different months.
 */
export function PlantYear({ schedule }: { schedule: Schedule }) {
  const { t, i18n } = useTranslation();
  const year = useScheduleYear(schedule);
  const months = year.data?.months ?? [];
  if (!hasYear(months)) {
    return null;
  }
  const locale = i18n.language;
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const days = (value: number | null) => (value === null ? "–" : number.format(value));
  const values = months.flatMap((month) =>
    [month.typical_days, month.predicted_days].filter((value) => value !== null),
  );
  const high = Math.max(...values);
  const low = Math.min(...values);
  const dayLabel = (value: number) => t("schedules.year.days", { count: Math.round(value) });
  return (
    <Stack gap={4} pl={34}>
      <Title order={3} fz="sm">
        {t("schedules.year.title")}
      </Title>
      <Chart
        slots={months.length}
        series={[
          {
            kind: "line",
            values: months.map((month) => month.predicted_days),
            color: "gray",
            dashed: true,
          },
          { kind: "line", values: months.map((month) => month.typical_days) },
          {
            kind: "dots",
            dots: months.flatMap((month, at) => {
              const answer = commonAnswer(month);
              const value = month.typical_days ?? month.predicted_days;
              return answer && value !== null ? [{ at, value, color: ANSWER_COLOR[answer] }] : [];
            }),
          },
        ]}
        valueLabels={
          low === high
            ? [{ at: high, label: dayLabel(high) }]
            : [
                { at: high, label: dayLabel(high) },
                { at: low, label: dayLabel(low) },
              ]
        }
        slotLabels={[
          { at: 0, label: monthName(months[0]?.month ?? "", locale, "short") },
          { at: months.length - 1, label: monthName(months.at(-1)?.month ?? "", locale, "short") },
        ]}
        testId="plant-year"
        summary={describeYear(months, t, locale).join(" ")}
        table={{
          caption: t("schedules.year.table"),
          head: [
            t("schedules.year.month"),
            t("schedules.year.waterings"),
            t("schedules.year.daysBetween"),
            t("schedules.year.predicted"),
            t("care.feedback.too_dry"),
            t("care.feedback.just_right"),
            t("care.feedback.still_wet"),
          ],
          rows: months.map((month) => ({
            key: month.month,
            cells: [
              `${monthName(month.month, locale)} ${month.month.slice(0, 4)}`,
              number.format(month.waterings),
              days(month.typical_days),
              days(month.predicted_days),
              number.format(month.too_dry),
              number.format(month.just_right),
              number.format(month.still_wet),
            ],
          })),
        }}
      />
      <Text size="xs" c="dimmed">
        {t("schedules.year.legend")}
      </Text>
      {year.data && <UsageText usage={year.data.usage} />}
    </Stack>
  );
}
