import { MantineProvider } from "@mantine/core";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { accessibilityProblems } from "../../test/axe";
import { Chart } from "./Chart";

function renderChart() {
  return render(
    <MantineProvider>
      <Chart
        slots={4}
        series={[
          { kind: "bars", values: [3, null, 5, 4] },
          { kind: "line", values: [6, 6, null, 7], dashed: true },
          { kind: "dots", dots: [{ at: 2, value: 1, color: "yellow" }] },
        ]}
        valueLabels={[{ at: 7, label: "7 days" }]}
        slotLabels={[
          { at: 0, label: "Jan" },
          { at: 3, label: "Apr" },
        ]}
        testId="chart"
        summary="Watered about every 4 days."
        table={{
          caption: "Watering, month by month",
          head: ["Month", "Days between"],
          rows: [
            { key: "jan", cells: ["January", "3"] },
            { key: "mar", cells: ["March", "5"] },
          ],
        }}
      />
    </MantineProvider>,
  );
}

describe("Chart", () => {
  it("says what it shows in words, and as a table for screen readers", async () => {
    const { container } = renderChart();

    expect(screen.getByText("Watered about every 4 days.")).toBeVisible();
    const table = screen.getByRole("table", { name: "Watering, month by month" });
    expect(
      within(table)
        .getAllByRole("row")
        .map((row) => row.textContent),
    ).toEqual(["MonthDays between", "January3", "March5"]);
    expect(screen.getByTestId("chart")).toHaveAttribute("aria-hidden", "true");
    expect(await accessibilityProblems(container)).toEqual([]);
  });

  it("draws a bar for each value, a line in runs with a gap, and the dots", () => {
    renderChart();

    const chart = screen.getByTestId("chart");
    expect(chart.querySelectorAll("rect")).toHaveLength(3);
    // Two months in a row, then the gap, then one month on its own (a point), and the dot.
    const line = chart.querySelectorAll("polyline");
    expect(line).toHaveLength(1);
    expect(line[0]).toHaveAttribute("stroke-dasharray", "4 3");
    expect(chart.querySelectorAll("circle")).toHaveLength(2);
    expect(chart).toHaveTextContent("7 days");
    expect(chart).toHaveTextContent("Jan");
  });
});
