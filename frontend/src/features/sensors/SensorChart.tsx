import { todayIso } from "../../lib/dates";
import { useTranslation } from "react-i18next";

import { type SensorOwner, useSensorDays } from "../../api/sensors";
import { Chart } from "../../components/chart/Chart";
import { ErrorAlert } from "../../components/ErrorAlert";
import { useUnits } from "../../lib/useUnits";
import { formatDate } from "../plants/dates";
import { CHART_DAYS, chartRange, chartSlots } from "./chartDays";
import { chartValue, formatReading, kindName } from "./sensorKinds";

interface SensorChartProps {
  owner: SensorOwner;
  kind: string;
}

/**
 * A sensor's last 30 days: each day's lowest to highest reading as a band, its average as a
 * line, and a gap for a day without readings. In words too: a summary, and a table for screen
 * readers.
 */
export function SensorChart({ owner, kind }: SensorChartProps) {
  const { t, i18n } = useTranslation();
  const units = useUnits();
  const days = useSensorDays(owner, kind);
  if (days.isError && !days.data) {
    return <ErrorAlert error={days.error} />;
  }
  const slots = chartSlots(days.data ?? [], todayIso());
  const shown = slots.filter((day) => day !== null);
  if (shown.length === 0) {
    return null;
  }
  const format = (value: number) => formatReading(kind, value, units, i18n.language);
  const display = (value: number) => chartValue(kind, value, units);
  const range = chartRange(shown);
  const valueLabels = [{ at: display(range.high), label: format(range.high) }];
  if (range.low !== range.high) {
    valueLabels.push({ at: display(range.low), label: format(range.low) });
  }
  return (
    <Chart
      slots={CHART_DAYS}
      series={[
        {
          kind: "band",
          values: slots.map((day) => day && { low: display(day.low), high: display(day.high) }),
        },
        { kind: "line", values: slots.map((day) => day && display(day.mean)) },
      ]}
      valueLabels={valueLabels}
      slotLabels={[
        { at: 0, label: t("sensors.chartStart") },
        { at: CHART_DAYS - 1, label: t("sensors.today") },
      ]}
      testId="sensor-chart"
      summary={t("sensors.chartSummary", {
        low: format(range.low),
        high: format(range.high),
        mean: format(range.mean),
      })}
      table={{
        caption: t("sensors.chartTable", { kind: kindName(kind, t) }),
        head: [t("sensors.day"), t("sensors.lowest"), t("sensors.average"), t("sensors.highest")],
        rows: [...shown].reverse().map((day) => ({
          key: day.date,
          cells: [
            formatDate(day.date, i18n.language),
            format(day.low),
            format(day.mean),
            format(day.high),
          ],
        })),
      }}
    />
  );
}
