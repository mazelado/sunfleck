import type { MantineColor } from "@mantine/core";

/** One value for each place along the chart (a day or a month), oldest first; null is a gap. */
export type Slots<T> = (T | null)[];

/** From the lowest to the highest value of one slot. */
export interface Band {
  low: number;
  high: number;
}

/** A dot at one slot, such as an answer to "How was the soil?". */
interface Dot {
  at: number;
  value: number;
  color: MantineColor;
}

/** What a chart draws. Every value is in the units the chart shows. */
export type Series =
  | { kind: "band"; values: Slots<Band>; color?: MantineColor }
  | { kind: "line"; values: Slots<number>; color?: MantineColor; dashed?: boolean }
  | { kind: "bars"; values: Slots<number>; color?: MantineColor }
  | { kind: "dots"; dots: Dot[] };

/** A label on an axis: a value (or a slot) and what it says. */
export interface AxisLabel {
  at: number;
  label: string;
}

/** Slots in a row that have a value, and the slot the run starts at. */
export interface Run<T> {
  start: number;
  values: T[];
}

/** The slots that have a value, in runs of slots in a row: a gap ends a run. */
export function chartRuns<T>(values: Slots<T>): Run<T>[] {
  const runs: Run<T>[] = [];
  let current: Run<T> | null = null;
  values.forEach((value, index) => {
    if (value === null) {
      current = null;
    } else if (current) {
      current.values.push(value);
    } else {
      current = { start: index, values: [value] };
      runs.push(current);
    }
  });
  return runs;
}

function seriesValues(series: Series): number[] {
  switch (series.kind) {
    case "band":
      return series.values.flatMap((band) => (band ? [band.low, band.high] : []));
    case "line":
    case "bars":
      return series.values.filter((value) => value !== null);
    case "dots":
      return series.dots.map((dot) => dot.value);
  }
}

/** The top of the chart and how far down it reaches, in the units shown. */
export interface Scale {
  top: number;
  spread: number;
}

/**
 * The values the chart has room for: from the lowest to the highest of every series (and from
 * zero when there are bars, so bars can be compared). A flat chart sits in the middle.
 */
export function chartScale(series: Series[]): Scale {
  const values = series.flatMap(seriesValues);
  if (series.some((each) => each.kind === "bars")) {
    values.push(0);
  }
  if (values.length === 0) {
    return { top: 1, spread: 2 };
  }
  const low = Math.min(...values);
  const high = Math.max(...values);
  return high === low ? { top: high + 1, spread: 2 } : { top: high, spread: high - low };
}
