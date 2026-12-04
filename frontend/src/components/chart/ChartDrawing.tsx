import type { MantineColor } from "@mantine/core";

import { type AxisLabel, type Band, chartRuns, chartScale, type Series } from "./chartScale";

export interface ChartDrawingProps {
  /** How many places along the chart: 30 days, 12 months. */
  slots: number;
  series: Series[];
  /** Values to mark on the left, in the units shown. */
  valueLabels: AxisLabel[];
  /** Slots to name along the bottom: the first on the left, the last on the right. */
  slotLabels: AxisLabel[];
  /** A row under the chart, marked at the slots that are true: the months a plant was in
   * flower. */
  strip?: { values: boolean[]; color?: MantineColor };
  testId?: string;
}

const WIDTH = 300;
const HEIGHT = 96;
const LEFT = 48;
const RIGHT = 4;
const TOP = 8;
const BOTTOM = 76;
// The room a strip takes under the chart, and how tall it is.
const STRIP_ROOM = 12;
const STRIP_HEIGHT = 6;
const DIMMED = "var(--mantine-color-dimmed)";
const DEFAULT_COLOR = "leaf";

const strong = (color: MantineColor = DEFAULT_COLOR) => `var(--mantine-color-${color}-6)`;
const light = (color: MantineColor = DEFAULT_COLOR) => `var(--mantine-color-${color}-light)`;

/**
 * The drawing, oldest on the left: lines and bands with a gap where there's no value, bars, and
 * dots. Hidden from screen readers: the chart's summary and table say the same.
 */
export function ChartDrawing({
  slots,
  series,
  valueLabels,
  slotLabels,
  strip,
  testId,
}: ChartDrawingProps) {
  const height = HEIGHT + (strip ? STRIP_ROOM : 0);
  const { top, spread } = chartScale(series);
  // Bars need half a slot of room at each end; points sit right on the ends.
  const inset = series.some((each) => each.kind === "bars") ? 0.5 : 0;
  const step = (WIDTH - LEFT - RIGHT) / Math.max(slots - 1 + 2 * inset, 1);
  const x = (slot: number) => LEFT + (slot + inset) * step;
  const y = (value: number) => TOP + ((top - value) / spread) * (BOTTOM - TOP);
  const point = (slot: number, value: number) => `${String(x(slot))},${String(y(value))}`;

  const draw = (each: Series, index: number) => {
    switch (each.kind) {
      case "band":
        return chartRuns(each.values).map(({ start, values }) =>
          values.length === 1 ? (
            <line
              key={`${String(index)}-${String(start)}`}
              x1={x(start)}
              x2={x(start)}
              y1={y((values[0] as Band).high)}
              y2={y((values[0] as Band).low)}
              stroke={light(each.color)}
              strokeWidth={5}
              strokeLinecap="round"
            />
          ) : (
            <polygon
              key={`${String(index)}-${String(start)}`}
              points={[
                ...values.map((band, at) => point(start + at, band.high)),
                ...values.map((band, at) => point(start + at, band.low)).reverse(),
              ].join(" ")}
              fill={light(each.color)}
            />
          ),
        );
      case "line":
        return chartRuns(each.values).map(({ start, values }) =>
          values.length === 1 ? (
            <circle
              key={`${String(index)}-${String(start)}`}
              cx={x(start)}
              cy={y(values[0] as number)}
              r={2.5}
              fill={strong(each.color)}
            />
          ) : (
            <polyline
              key={`${String(index)}-${String(start)}`}
              points={values.map((value, at) => point(start + at, value)).join(" ")}
              fill="none"
              stroke={strong(each.color)}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeDasharray={each.dashed ? "4 3" : undefined}
            />
          ),
        );
      case "bars":
        return each.values.map((value, slot) =>
          value === null ? null : (
            <rect
              key={`${String(index)}-${String(slot)}`}
              x={x(slot) - step * 0.3}
              width={step * 0.6}
              y={Math.min(y(value), y(0))}
              height={Math.abs(y(0) - y(value))}
              rx={1}
              fill={strong(each.color)}
            />
          ),
        );
      case "dots":
        return each.dots.map((dot, at) => (
          <circle
            key={`${String(index)}-${String(at)}`}
            cx={x(dot.at)}
            cy={y(dot.value)}
            r={3}
            fill={strong(dot.color)}
          />
        ));
    }
  };

  return (
    <svg
      viewBox={`0 0 ${String(WIDTH)} ${String(height)}`}
      width="100%"
      style={{ maxWidth: 420, display: "block" }}
      aria-hidden="true"
      data-testid={testId}
    >
      {[TOP, BOTTOM].map((at) => (
        <line key={at} x1={LEFT} x2={WIDTH} y1={at} y2={at} stroke={DIMMED} strokeDasharray="2 4" />
      ))}
      {valueLabels.map(({ at, label }) => (
        <text key={at} x={0} y={y(at) + 3} fontSize={10} fill={DIMMED}>
          {label}
        </text>
      ))}
      {slotLabels.map(({ at, label }) => {
        const first = at === 0;
        const last = at === slots - 1;
        return (
          <text
            key={at}
            x={first ? LEFT : last ? WIDTH : x(at)}
            y={height - 4}
            fontSize={10}
            fill={DIMMED}
            textAnchor={first ? "start" : last ? "end" : "middle"}
          >
            {label}
          </text>
        );
      })}
      {series.map(draw)}
      {strip &&
        chartRuns(strip.values.map((on) => (on ? true : null))).map(({ start, values }) => {
          // Each slot's share of the row: half a step either side, within the chart.
          const from = Math.max(x(start) - step / 2, LEFT);
          const to = Math.min(x(start + values.length - 1) + step / 2, WIDTH);
          return (
            <rect
              key={start}
              x={from}
              width={to - from}
              y={BOTTOM + (STRIP_ROOM - STRIP_HEIGHT) / 2 + 2}
              height={STRIP_HEIGHT}
              rx={STRIP_HEIGHT / 2}
              fill={strong(strip.color)}
              data-testid="chart-strip"
            />
          );
        })}
    </svg>
  );
}
