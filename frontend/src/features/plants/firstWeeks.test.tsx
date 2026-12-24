import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { Schedule } from "../../api/schedules";
import type { CareProfile } from "../../api/taxonomy";
import { accessibilityProblems } from "../../test/axe";
import { montyPlant, withPlant } from "../../test/plant";
import { renderApp } from "../../test/render";
import { ada, builtinCareTypes, server, signInAs } from "../../test/server";

const water = builtinCareTypes.find((type) => type.key === "water");
if (!water) throw new Error("No built-in Water");

const aroid: CareProfile = {
  key: "tropical_aroid",
  name: "Tropical aroid",
  description: "Climbing and clumping rainforest aroids.",
  notes: null,
  setting: "indoor",
  examples: ["Monstera"],
  watering: {
    interval_days: { spring: 7, summer: 6, autumn: 9, winter: 12 },
    let_dry: "top_third",
  },
  light: { dli_min: 6, dli_ideal: 10, dli_max: 20, outdoor_exposure: [] },
  humidity: "medium_high",
  temperature_c: { min: 13, ideal_min: 18, ideal_max: 27, max: 32 },
  fertilizing: { interval_days: 30, pause_months_north: [11, 12, 1, 2] },
  dormancy_months_north: [],
  status: "draft",
  sources: ["Sunfleck contributors' general horticultural knowledge (2026)."],
  genera: ["Monstera"],
  kinds: [],
};

function withNoSensors() {
  server.use(
    http.get("*/api/v1/plants/:plantId/sensors", () =>
      HttpResponse.json({ items: [], count: 0, room: [], plugin_on: false }),
    ),
  );
}

async function card(): Promise<HTMLElement> {
  return screen.findByRole("region", { name: "Monty's first weeks" });
}

describe("a new plant's first weeks", () => {
  it("starts with settling in, and can be closed for good", async () => {
    signInAs(ada);
    withNoSensors();
    let closed = false;
    withPlant(montyPlant({ first_weeks_day: 0 }));
    server.use(
      http.delete("*/api/v1/plants/7/first-weeks", () => {
        closed = true;
        withPlant(montyPlant({ first_weeks_day: null }));
        return HttpResponse.json(montyPlant({ first_weeks_day: null }));
      }),
      http.post("*/api/v1/plants/7/first-weeks", () => {
        withPlant(montyPlant({ first_weeks_day: 0 }));
        return HttpResponse.json(montyPlant({ first_weeks_day: 0 }));
      }),
    );

    const { user, container } = renderApp("/plants/7");

    const tips = await card();
    expect(within(tips).getByText("Week 1 of 4")).toBeVisible();
    expect(within(tips).getByText("Settling in")).toBeVisible();
    expect(within(tips).getByText(/a few yellow or dropped leaves/)).toBeVisible();
    expect(await accessibilityProblems(container)).toEqual([]);
    await user.click(
      within(tips).getByRole("button", { name: "Close the tips for Monty's first weeks for good" }),
    );

    await waitFor(() => {
      expect(screen.queryByRole("region", { name: "Monty's first weeks" })).not.toBeInTheDocument();
    });
    expect(closed).toBe(true);

    await user.click(await screen.findByRole("button", { name: "Undo" }));
    expect(await card()).toBeVisible();
  });

  it("in the second week, says how dry its soil should get", async () => {
    signInAs({ ...ada, role: "viewer" });
    withNoSensors();
    withPlant(
      montyPlant({
        first_weeks_day: 9,
        care_profile: { key: "tropical_aroid", name: "Tropical aroid", chosen: false },
      }),
    );
    server.use(http.get("*/api/v1/care-profiles/tropical_aroid", () => HttpResponse.json(aroid)));

    renderApp("/plants/7");

    const tips = await card();
    expect(within(tips).getByText("Week 2 of 4")).toBeVisible();
    expect(
      await within(tips).findByRole("button", { name: /when the top third of the soil is dry/ }),
    ).toBeVisible();
    // Viewers can't close it.
    expect(within(tips).queryByRole("button", { name: /for good/ })).not.toBeInTheDocument();
  });

  it("in the third week, asks for a look for pests, which can be logged", async () => {
    signInAs(ada);
    withNoSensors();
    withPlant(montyPlant({ first_weeks_day: 15 }));

    const { user } = renderApp("/plants/7");

    const tips = await card();
    expect(within(tips).getByText("A look for pests")).toBeVisible();
    await user.click(await within(tips).findByRole("button", { name: "Log a check for pests" }));
    const dialog = await screen.findByRole("dialog", { name: "Log care" });
    expect(within(dialog).getByRole("combobox", { name: "What did you do?" })).toHaveValue(
      "Check for pests",
    );
  });

  it("in the fourth week, says what the soil answers taught Sunfleck", async () => {
    signInAs(ada);
    withNoSensors();
    withPlant(montyPlant({ first_weeks_day: 25 }));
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
      factors: [],
    };
    server.use(
      http.get("*/api/v1/plants/7/schedules", () => HttpResponse.json([watering])),
      http.get("*/api/v1/care-schedules/1/soil-summary", () =>
        HttpResponse.json({
          recent: { since: "", until: "", too_dry: 0, just_right: 2, still_wet: 1 },
          earlier: { since: "", until: "", too_dry: 0, just_right: 0, still_wet: 0 },
        }),
      ),
    );

    renderApp("/plants/7");

    const tips = await card();
    expect(
      await within(tips).findByText(
        /^3 answers to “How was the soil\?” so far: 2 just right, 0 too dry, 1 still wet\./,
      ),
    ).toBeVisible();
  });

  it("isn't there for a plant that's settled in", async () => {
    signInAs(ada);
    withNoSensors();
    withPlant(montyPlant({ first_weeks_day: null }));

    renderApp("/plants/7");

    expect(await screen.findByRole("heading", { name: "About" })).toBeVisible();
    expect(screen.queryByRole("region", { name: "Monty's first weeks" })).not.toBeInTheDocument();
  });
});
