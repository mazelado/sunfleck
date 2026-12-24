import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { Fertilizer } from "../../api/fertilizers";
import type { Schedule } from "../../api/schedules";
import type { PlantSensor } from "../../api/sensors";
import { montyPlant, withPlant } from "../../test/plant";
import { renderApp } from "../../test/render";
import { ada, builtinCareTypes, server, signInAs } from "../../test/server";

const [water, fertilize] = builtinCareTypes;
if (!water || !fertilize) throw new Error("care types");

const watering: Schedule = {
  id: 1,
  plant_id: 7,
  care_type: water,
  mode: "predicted",
  fixed_interval_days: null,
  origin: "suggested",
  enabled: true,
  started_on: "2026-04-01",
  snoozed_until: null,
  due_on: "2026-04-20",
  routine_suggestion: null,
  routine_since: null,
  interval_days: 6,
  next_due: "2026-04-20",
  factors: [
    { code: "season", multiplier: 1, details: { season: "spring", days: 7 } },
    { code: "light", multiplier: 1.1, details: { dli: 6, expected: 10 } },
    { code: "pot_size", multiplier: 0.8, details: { diameter_cm: 12 } },
    { code: "water_amount", multiplier: 1, details: { litres: 0.3 } },
  ],
};

const feeding: Schedule = {
  ...watering,
  id: 2,
  care_type: fertilize,
  interval_days: 30,
  factors: [
    { code: "fertilize_interval", multiplier: 1, details: { days: 30 } },
    { code: "fertilize_strength", multiplier: 1, details: { strength: "half" } },
  ],
};

const grow: Fertilizer = {
  id: 3,
  name: "Grow",
  form: "liquid",
  nitrogen: 4,
  phosphorus: 1,
  potassium: 8,
  dose_amount: 5,
  dose_unit: "ml",
  dose_water_litres: 1,
  lasts_weeks: null,
  notes: "",
  bottle: null,
};

function withSchedules(schedules: Schedule[], sensors: PlantSensor[] = []) {
  signInAs({ ...ada, role: "viewer" });
  withPlant(montyPlant());
  server.use(
    http.get("*/api/v1/plants/7/schedules", () => HttpResponse.json(schedules)),
    http.get("*/api/v1/care-schedules/:id/history", () => HttpResponse.json([])),
    http.get("*/api/v1/care-schedules/:id/soil-summary", () =>
      HttpResponse.json({
        recent: {
          since: "2026-01-16",
          until: "2026-04-15",
          too_dry: 0,
          just_right: 0,
          still_wet: 0,
        },
        earlier: {
          since: "2025-10-18",
          until: "2026-01-15",
          too_dry: 0,
          just_right: 0,
          still_wet: 0,
        },
      }),
    ),
    http.get("*/api/v1/plants/7/last-fertilizing", () =>
      HttpResponse.json({ fertilizer: grow, strength: "half" }),
    ),
    http.get("*/api/v1/plants/7/sensors", () =>
      HttpResponse.json({ items: sensors, count: sensors.length, room: [], plugin_on: true }),
    ),
    http.get("*/api/v1/plants/7/sensors/:kind/days", () => HttpResponse.json([])),
  );
}

/** The plant page's Care card (the timeline and sensors cards say some of the same things). */
function careCard(): HTMLElement {
  const heading = screen.getByRole("heading", { name: "Care" });
  return heading.closest("div.mantine-Paper-root") as HTMLElement;
}

/** The Care card, once the plant's page has loaded. */
async function careCardLoaded(): Promise<HTMLElement> {
  await screen.findByRole("heading", { name: "Care" });
  return careCard();
}

describe("a care card's steps", () => {
  it("goes from why, to the numbers, to your measurements, each saying what it adds", async () => {
    withSchedules([watering]);
    const { user } = renderApp("/plants/7");

    await user.click(
      await within(await careCardLoaded()).findByRole("button", { name: "Why? Water" }),
    );
    expect(screen.getByRole("list", { name: "Why Water is due then" })).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "The numbers: how the days are worked out" }),
    );

    const numbers = screen.getByRole("list", { name: "The numbers for Water" });
    expect(
      within(numbers)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual([
      "7 days for Spring, from its care profile",
      "× 1.1 for the light",
      "× 0.8 for the pot's size",
      "= 6.2: about every 6 days",
      "Under 1 means sooner, over 1 later.",
    ]);
    await user.click(
      screen.getByRole("button", {
        name: "Your measurements: what you did and what was measured",
      }),
    );
    expect(await within(careCard()).findByText("Nothing logged yet.")).toBeVisible();
  });

  it("closes the steps after one that's closed", async () => {
    withSchedules([watering]);
    const { user } = renderApp("/plants/7");
    await user.click(
      await within(await careCardLoaded()).findByRole("button", { name: "Why? Water" }),
    );
    await user.click(screen.getByRole("button", { name: /^The numbers/ }));
    await user.click(screen.getByRole("button", { name: /^Your measurements/ }));

    await user.click(within(careCard()).getByRole("button", { name: "Why? Water" }));

    expect(screen.queryByRole("list", { name: "The numbers for Water" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Your measurements/ })).not.toBeInTheDocument();
    expect(within(careCard()).queryByText("Nothing logged yet.")).not.toBeInTheDocument();
  });

  it("says when the interval was kept within its limits", async () => {
    withSchedules([
      {
        ...watering,
        interval_days: 3,
        factors: [
          { code: "season", multiplier: 1, details: { season: "summer", days: 5 } },
          { code: "pot_size", multiplier: 0.5, details: { diameter_cm: 6 } },
          { code: "hot_spell", multiplier: 0.7, details: { max_c: 34, ideal_max_c: 27 } },
          { code: "limit", multiplier: 1, details: { min_days: 3, max_days: 10 } },
        ],
      },
    ]);
    const { user } = renderApp("/plants/7");
    await user.click(
      await within(await careCardLoaded()).findByRole("button", { name: "Why? Water" }),
    );

    await user.click(screen.getByRole("button", { name: /^The numbers/ }));

    const numbers = screen.getByRole("list", { name: "The numbers for Water" });
    expect(within(numbers).getByText("× 0.7 for the weather")).toBeVisible();
    expect(
      within(numbers).getByText("= 1.8, kept between 3 and 10 days: about every 3 days"),
    ).toBeVisible();
  });

  it("gives fertilizing's numbers: how often, how strong, and how much to mix", async () => {
    withSchedules([feeding]);
    const { user } = renderApp("/plants/7");
    await user.click(
      await within(await careCardLoaded()).findByRole("button", { name: "Why? Fertilize" }),
    );

    await user.click(
      screen.getByRole("button", { name: "The numbers: how often, how strong, how much" }),
    );

    const numbers = screen.getByRole("list", { name: "The numbers for Fertilize" });
    expect(
      await within(numbers).findByText("Last given: Grow,", { exact: false }),
    ).toHaveTextContent("Last given: Grow, N-P-K 4-1-8");
    expect(
      within(numbers)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual([
      "Every 30 days while growing, from its care profile",
      "Half strength, from its care profile",
      "Last given: Grow, N-P-K 4-1-8",
      "At half strength: 2.5 ml in 1 liter of water (the label says 5 ml in 1 liter of water)",
    ]);
  });

  it("shows what the soil sensor learned with your measurements", async () => {
    withSchedules(
      [watering],
      [
        {
          kind: "soil_moisture",
          plugin_id: "homeassistant",
          sensor_id: "sensor.monty",
          name: "Monty's soil",
          value: 40,
          measured_at: "2026-04-15T09:00:00Z",
          daily_light: null,
          weekly_air: null,
          calibration: {
            watering_point: 28,
            answers: 5,
            needed: 3,
            agrees: true,
            ready: true,
            since: "2026-03-01T00:00:00Z",
          },
        },
      ],
    );
    const { user } = renderApp("/plants/7");

    await user.click(await screen.findByRole("button", { name: "History Water" }));

    expect(await within(careCard()).findByText(/learned from 5 answers/)).toBeVisible();
    expect(within(careCard()).getByRole("button", { name: "Water at about 28%" })).toBeVisible();
  });

  it("has no numbers for a schedule you set yourself", async () => {
    withSchedules([
      {
        ...watering,
        mode: "fixed",
        fixed_interval_days: 5,
        interval_days: 5,
        factors: [{ code: "fixed", multiplier: 1, details: { days: 5 } }],
      },
    ]);
    const { user } = renderApp("/plants/7");

    await user.click(
      await within(await careCardLoaded()).findByRole("button", { name: "Why? Water" }),
    );

    expect(screen.queryByRole("button", { name: /^The numbers/ })).not.toBeInTheDocument();
  });
});
