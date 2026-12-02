import { Stack, Text } from "@mantine/core";
import type { ReactNode } from "react";

import { ChartDrawing, type ChartDrawingProps } from "./ChartDrawing";
import { ChartTable, type ChartTableData } from "./ChartTable";

interface ChartProps extends ChartDrawingProps {
  /** What the chart shows, in a sentence. Required: the drawing alone says nothing to many. */
  summary: ReactNode;
  /** The same numbers as a table, for screen readers. Required for the same reason. */
  table: ChartTableData;
}

/**
 * A small chart drawn by Sunfleck itself (no chart library): lines, bands, bars and dots over
 * days or months, with a summary in words below it and a table for screen readers.
 */
export function Chart({ summary, table, ...drawing }: ChartProps) {
  return (
    <Stack gap={4}>
      <ChartDrawing {...drawing} />
      <Text size="sm" c="dimmed">
        {summary}
      </Text>
      <ChartTable {...table} />
    </Stack>
  );
}
