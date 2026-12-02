import { Paper, Stack, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";

import type { MonthOnTime } from "../../api/report";
import { Chart } from "../../components/chart/Chart";
import { monthName } from "../care/yearText";
import { monthShare, yearTotals } from "./reportText";

/** Care on time, late or skipped, month by month: a bar for the share on time. */
export function OnTimeCard({ months }: { months: MonthOnTime[] }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const totals = yearTotals(months);
  const percent = new Intl.NumberFormat(locale, { style: "percent" });
  const number = new Intl.NumberFormat(locale);
  return (
    <Paper withBorder radius="lg" p="lg">
      <Stack gap="sm">
        <Title order={2} fz="h4">
          {t("report.onTime.title")}
        </Title>
        {totals.share === null ? (
          <Text c="dimmed">{t("report.onTime.none")}</Text>
        ) : (
          <Chart
            slots={months.length}
            series={[{ kind: "bars", values: months.map(monthShare) }]}
            valueLabels={[
              { at: 100, label: percent.format(1) },
              { at: 0, label: percent.format(0) },
            ]}
            slotLabels={[
              { at: 0, label: monthName(months[0]?.month ?? "", locale, "short") },
              {
                at: months.length - 1,
                label: monthName(months.at(-1)?.month ?? "", locale, "short"),
              },
            ]}
            testId="on-time-chart"
            summary={t("report.onTime.summary", {
              share: percent.format(totals.share / 100),
              onTime: number.format(totals.onTime),
              total: number.format(totals.total),
              late: number.format(totals.late),
              skipped: number.format(totals.skipped),
            })}
            table={{
              caption: t("report.onTime.table"),
              head: [
                t("report.onTime.month"),
                t("report.onTime.onTime"),
                t("report.onTime.late"),
                t("report.onTime.skipped"),
              ],
              rows: months.map((month) => ({
                key: month.month,
                cells: [
                  `${monthName(month.month, locale)} ${month.month.slice(0, 4)}`,
                  number.format(month.on_time),
                  number.format(month.late),
                  number.format(month.skipped),
                ],
              })),
            }}
          />
        )}
        <Text size="sm" c="dimmed">
          {t("report.onTime.rule")}
        </Text>
      </Stack>
    </Paper>
  );
}
