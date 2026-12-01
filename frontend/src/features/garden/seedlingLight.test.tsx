import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { SeedlingLightInfo, Sowing } from "../../api/garden";
import { montyPlant, withPlant } from "../../test/plant";
import { renderApp } from "../../test/render";
import { ada, server, signInAs } from "../../test/server";

const sowing: Sowing = {
  sown_on: "2027-02-01",
  indoors: true,
  seed_id: 1,
  came_up_on: null,
  hardening_from: null,
  planted_out_on: null,
};

const bedroom: NonNullable<SeedlingLightInfo["brightest"]> = {
  location_id: 12,
  location_name: "Bedroom",
  site_id: 1,
  kind: "window",
  light_name: "",
  direction: "S",
  dli: 2.8,
};

function light(overrides: Partial<SeedlingLightInfo> = {}): SeedlingLightInfo {
  return {
    needs: 12,
    months: [
      { year: 2027, month: 2, dli: 3.8 },
      { year: 2027, month: 3, dli: 7.9 },
      { year: 2027, month: 4, dli: 7.9 },
    ],
    brightest: bedroom,
    rooms: 2,
    grow_light_hours: [14, 16],
    grow_light_distance_cm: [5, 10],
    ...overrides,
  };
}

function withLight(seedlingLight: SeedlingLightInfo) {
  withPlant(montyPlant({ nickname: "Tomatoes" }));
  server.use(
    http.get("*/api/v1/plants/7/sowing", () =>
      HttpResponse.json({
        sowing,
        from_seed: true,
        coming_up: null,
        hardening_off: null,
        seedling_light: seedlingLight,
      }),
    ),
  );
}

describe("a bright enough spot for seedlings", () => {
  it("says when it's too weak, with the brightest spot and a grow light", async () => {
    signInAs(ada);
    withLight(light());
    renderApp("/plants/7");

    expect(
      await screen.findByText("February: about 3.8 · March: about 7.9 · April: about 7.9"),
    ).toBeVisible();
    expect(screen.getByText(/^Seedlings need about 12 mol\/m²\/day\. With less/)).toBeVisible();
    expect(
      screen.getByText(
        "The brightest spot Sunfleck knows, Bedroom, south window, gives about 2.8: not enough either.",
      ),
    ).toBeVisible();
    expect(
      screen.getByText(
        "A grow light would give enough: 14 to 16 hours a day, 5 to 10 cm above the seedlings, raised as they grow.",
      ),
    ).toBeVisible();
    // Only 2 rooms to compare: ask for the others.
    expect(screen.getByText(/^Sunfleck knows 2 rooms with their light/)).toBeVisible();
  });

  it("says when it's bright enough, and suggests nothing", async () => {
    signInAs(ada);
    withLight(
      light({
        months: [{ year: 2027, month: 3, dli: 13 }],
        brightest: null,
      }),
    );
    renderApp("/plants/7");

    expect(
      await screen.findByText("Bright enough: seedlings need about 12 mol/m²/day."),
    ).toBeVisible();
    expect(screen.queryByText(/A grow light would give enough/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Sunfleck knows/)).not.toBeInTheDocument();
  });

  it("asks for the light that reaches them when it isn't known", async () => {
    signInAs(ada);
    withLight(
      light({
        months: [],
        brightest: { ...bedroom, dli: 13 },
        rooms: 5,
      }),
    );
    renderApp("/plants/7");

    expect(
      await screen.findByText("Sunfleck can't estimate the light where they are yet."),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Add the window or grow light that reaches them." }),
    ).toHaveAttribute("href", "/plants/7/edit");
    expect(
      screen.getByText(
        "The brightest spot Sunfleck knows would be enough: Bedroom, south window, about 13.",
      ),
    ).toBeVisible();
  });
});
