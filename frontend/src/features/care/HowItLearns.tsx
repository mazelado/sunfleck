import { List, Loader, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { type MonthOfCare, type Schedule, useScheduleLearning } from "../../api/schedules";
import { ErrorAlert } from "../../components/ErrorAlert";
import { formatNumber } from "../../lib/units";
import { IntervalChangeNote } from "./IntervalChangeNote";
import { monthName } from "./yearText";

// With fewer soil answers than this, it's too early to say how it's learning.
const ENOUGH_ANSWERS = 5;

/**
 * Show how Sunfleck learns a watering schedule: the soil answers it learned from, how far
 * they move the interval now (and can), "just right" month by month, and why the interval
 * changed lately. Facts, never a score.
 */
export function HowItLearns({ schedule, months }: { schedule: Schedule; months: MonthOfCare[] }) {
  const { t, i18n } = useTranslation();
  const learning = useScheduleLearning(schedule);
  const locale = i18n.language;
  if (learning.isPending) {
    return <Loader size="xs" role="status" aria-label={t("common.loading")} />;
  }
  if (!learning.data) {
    return <ErrorAlert error={learning.error} />;
  }
  const { soil_answers: answers, feedback, lowest, highest, changes } = learning.data;
  const answered = months.filter((month) => month.too_dry + month.just_right + month.still_wet > 0);
  const times = (value: number) => `×${formatNumber(value, locale, 2)}`;
  return (
    <Stack gap="xs">
      <Text size="sm">
        {answers < ENOUGH_ANSWERS
          ? t("learning.notEnough", { count: answers })
          : t("learning.answers", { count: answers })}
      </Text>
      {feedback !== null && (
        <Text size="sm">
          {t("learning.feedback", {
            now: times(feedback),
            lowest: times(lowest),
            highest: times(highest),
          })}
        </Text>
      )}
      {answered.length > 0 && (
        <Stack gap={2}>
          <Text size="sm" fw={500}>
            {t("learning.byMonth")}
          </Text>
          <List size="sm" spacing={2}>
            {answered.map((month) => (
              <List.Item key={month.month}>
                {t("learning.month", {
                  month: monthName(month.month, locale),
                  count: month.too_dry + month.just_right + month.still_wet,
                  right: month.just_right,
                })}
              </List.Item>
            ))}
          </List>
        </Stack>
      )}
      {changes.length > 0 && (
        <Stack gap={2}>
          <Text size="sm" fw={500}>
            {t("learning.changes")}
          </Text>
          {changes.map((change) => (
            <IntervalChangeNote key={change.changed_on} change={change} />
          ))}
        </Stack>
      )}
    </Stack>
  );
}
