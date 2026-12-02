import { Paper, Stack, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";

import type { Usage } from "../../api/schedules";
import { Chart } from "../../components/chart/Chart";
import { useUnits } from "../../lib/useUnits";
import { monthName } from "../care/yearText";
import { UsageText } from "./UsageText";
import { describeUsage, waterText, waterTotals } from "./usageWords";

/** What you use: water given each month as bars, and the year's water and fertilizer. */
export function UsageCard({ usage }: { usage: Usage }) {
  const { t, i18n } = useTranslation();
  const units = useUnits();
  const locale = i18n.language;
  const totals = waterTotals(usage);
  if (totals.measured + totals.estimated === 0 && usage.fertilizers.length === 0) {
    return null;
  }
  const given = usage.water.map((month) => month.measured_ml + month.estimated_ml);
  const most = Math.max(...given);
  const water = (ml: number) => waterText(ml, units, t, locale);
  return (
    <Paper withBorder radius="lg" p="lg">
      <Stack gap="sm">
        <Title order={2} fz="h4">
          {t("report.usage.title")}
        </Title>
        {most > 0 ? (
          <Chart
            slots={given.length}
            series={[{ kind: "bars", values: given.map((ml) => ml || null), color: "blue" }]}
            valueLabels={[{ at: most, label: water(most) }]}
            slotLabels={[
              { at: 0, label: monthName(usage.water[0]?.month ?? "", locale, "short") },
              {
                at: given.length - 1,
                label: monthName(usage.water.at(-1)?.month ?? "", locale, "short"),
              },
            ]}
            testId="usage-chart"
            summary={describeUsage(usage, t, units, locale).join(" ")}
            table={{
              caption: t("report.usage.table"),
              head: [t("report.usage.month"), t("report.usage.given"), t("report.usage.measured")],
              rows: usage.water.map((month) => ({
                key: month.month,
                cells: [
                  `${monthName(month.month, locale)} ${month.month.slice(0, 4)}`,
                  water(month.measured_ml + month.estimated_ml),
                  water(month.measured_ml),
                ],
              })),
            }}
          />
        ) : (
          <UsageText usage={usage} />
        )}
        <Text size="sm" c="dimmed">
          {t("report.usage.note")}
        </Text>
      </Stack>
    </Paper>
  );
}
