import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { Report } from "../../api/report";
import { accessibilityProblems } from "../../test/axe";
import { renderApp } from "../../test/render";
import { ada, listOf, server, signInAs } from "../../test/server";

function months(): Report["months"] {
  return Array.from({ length: 12 }, (_, index) => {
    const at = new Date(2025, 4 + index, 1);
    return {
      month: `${String(at.getFullYear())}-${String(at.getMonth() + 1).padStart(2, "0")}-01`,
      on_time: 0,
      late: 0,
      skipped: 0,
    };
  });
}

function withReport(report: Partial<Report>) {
  server.use(
    http.get("*/api/v1/household/report", () =>
      HttpResponse.json({
        today: "2026-04-15",
        ready: true,
        months: months(),
        best: [],
        worst: [],
        trouble: { items: [], count: 0 },
        plants: {
          years: [{ year: 2026, added: 1, given_away: 0, lost: 0 }],
          unknown_given_away: 0,
          unknown_lost: 0,
        },
        usage: { water: [], fertilizers: [] },
        ...report,
      }),
    ),
  );
}

describe("looking back", () => {
  it("says how much care was on time, month by month", async () => {
    signInAs({ ...ada, role: "viewer" });
    const year = months();
    Object.assign(year[10] ?? {}, { on_time: 8, late: 1, skipped: 1 });
    Object.assign(year[11] ?? {}, { on_time: 9, late: 1 });
    withReport({ months: year });

    renderApp("/plants/looking-back");

    expect(
      await screen.findByText(
        "In the last 12 months, 85% of care was on time: 17 of 20. 2 late, 1 skipped.",
      ),
    ).toBeVisible();
    const table = screen.getByRole("table", { name: "Care on time, month by month" });
    const rows = within(table).getAllByRole("row");
    expect(rows[11]).toHaveTextContent("March 2026811");
    expect(screen.getByTestId("on-time-chart").querySelectorAll("rect")).toHaveLength(2);
    expect(screen.getByText(/^On time means by the day it was due/)).toBeVisible();
    expect(await accessibilityProblems()).toEqual([]);
  });

  it("names the plants predicted best and worst, and those that keep getting one answer", async () => {
    signInAs({ ...ada, role: "viewer" });
    const answers = (id: number, nickname: string, right: number, dry: number) => ({
      plant_id: id,
      nickname,
      too_dry: dry,
      just_right: right,
      still_wet: 0,
    });
    withReport({
      best: [answers(1, "Fern", 4, 0)],
      worst: [answers(2, "Monty", 1, 3)],
      trouble: {
        items: [
          { plant_id: 2, nickname: "Monty", answer: "too_dry", times: 3, of: 4 },
          { plant_id: 3, nickname: "Ivy", answer: "still_wet", times: 3, of: 5 },
        ],
        count: 3,
      },
    });

    renderApp("/plants/looking-back");

    const best = await screen.findByRole("heading", { name: "Predicted best" });
    expect(best.nextElementSibling).toHaveTextContent("Fern: just right 4 of 4 times");
    const worst = screen.getByRole("heading", { name: "Predicted worst" });
    expect(worst.nextElementSibling).toHaveTextContent("Monty: just right 1 of 4 times");
    const trouble = screen.getByRole("heading", { name: "Keeps getting the same answer" });
    expect(trouble.nextElementSibling).toHaveTextContent(
      "Monty: too dry 3 of its last 4 answersIvy: still wet 3 of its last 5 answers",
    );
    expect(screen.getByText("And 1 more plant.")).toBeVisible();
    expect(
      within(trouble.parentElement as HTMLElement).getByRole("link", { name: "Ivy" }),
    ).toHaveAttribute("href", "/plants/3");
  });

  it("counts the plants added, given away and lost, by year", async () => {
    signInAs({ ...ada, role: "viewer" });
    withReport({
      plants: {
        years: [
          { year: 2026, added: 3, given_away: 1, lost: 0 },
          { year: 2025, added: 12, given_away: 0, lost: 2 },
        ],
        unknown_given_away: 1,
        unknown_lost: 2,
      },
    });

    renderApp("/plants/looking-back");

    const heading = await screen.findByRole("heading", { name: "Plants, year by year" });
    const table = within(heading.parentElement as HTMLElement).getByRole("table");
    expect(
      within(table)
        .getAllByRole("row")
        .map((row) => row.textContent),
    ).toEqual(["YearAddedGiven awayLost", "2026310", "20251202"]);
    expect(
      screen.getByText("Changed before 2.2, so the year isn't known: 1 given away, 2 lost."),
    ).toBeVisible();
  });

  it("says how much water and fertilizer were used", async () => {
    signInAs({ ...ada, role: "viewer" });
    const water = months().map((month) => ({
      month: month.month,
      measured_ml: 0,
      estimated_ml: 0,
      without_amount: 0,
    }));
    Object.assign(water[11] ?? {}, { measured_ml: 2000, estimated_ml: 1000 });
    withReport({
      usage: {
        water,
        fertilizers: [
          {
            fertilizer_id: 3,
            name: "Tomato feed",
            unit: "ml",
            months: water.map((month) => ({
              month: month.month,
              measured: month.measured_ml ? 4 : 0,
              estimated: 0,
              feeds: month.measured_ml ? 1 : 0,
            })),
          },
        ],
      },
    });

    renderApp("/plants/looking-back");

    expect(
      await screen.findByText(
        "About 3 L of water in the last 12 months, 2 L of it measured. Tomato feed: 4 ml.",
      ),
    ).toBeVisible();
    const table = screen.getByRole("table", { name: "Water given, month by month" });
    expect(within(table).getAllByRole("row").at(-1)).toHaveTextContent("April 20263 L2 L");
    expect(screen.getByTestId("usage-chart").querySelectorAll("rect")).toHaveLength(1);
    expect(await accessibilityProblems()).toEqual([]);
  });

  it("asks to come back after a month of care", async () => {
    signInAs({ ...ada, role: "viewer" });

    renderApp("/plants/looking-back");

    expect(
      await screen.findByText("Nothing to look back on yet. Come back after a month of care."),
    ).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Care on time" })).not.toBeInTheDocument();
  });

  it("offers the care log as a spreadsheet, even before there's a month to look back on", async () => {
    signInAs({ ...ada, role: "viewer" });

    renderApp("/plants/looking-back");

    const download = await screen.findByRole("link", { name: "Download the care log (CSV)" });
    expect(download).toHaveAttribute("href", "/api/v1/household/care-log.csv");
    expect(download).toHaveAttribute("download");
    expect(screen.getByText(/^It's not a backup/)).toBeVisible();
  });

  it("is reached from the plant list", async () => {
    signInAs({ ...ada, role: "viewer" });
    server.use(http.get("*/api/v1/plants", () => HttpResponse.json(listOf([]))));
    const { user } = renderApp("/plants");

    await user.click(await screen.findByRole("button", { name: "More actions" }));
    await user.click(await screen.findByRole("menuitem", { name: "Looking back" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Looking back" })).toBeVisible();
  });
});
