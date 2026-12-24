import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { Me } from "../../api/accounts";
import type { Fertilizer } from "../../api/fertilizers";
import { accessibilityProblems } from "../../test/axe";
import { renderApp } from "../../test/render";
import { ada, apiError, listOf, server, signInAs } from "../../test/server";

const gardener: Me = { ...ada, role: "gardener" };
const viewer: Me = { ...ada, role: "viewer" };
const american: Me = { ...gardener, unit_system: "imperial" };

function fertilizer(overrides: Partial<Fertilizer> = {}): Fertilizer {
  return {
    id: 1,
    name: "Tomato feed",
    form: "liquid",
    nitrogen: 4,
    phosphorus: 1.5,
    potassium: 8,
    dose_amount: 20,
    dose_unit: "ml",
    dose_water_litres: 4.5,
    lasts_weeks: null,
    notes: "",
    bottle: null,
    ...overrides,
  };
}

const granules = fertilizer({
  id: 2,
  name: "Granules",
  form: "slow_release",
  nitrogen: null,
  phosphorus: null,
  potassium: null,
  dose_amount: null,
  dose_unit: null,
  dose_water_litres: null,
  lasts_weeks: 12,
});

describe("fertilizers", () => {
  it("lists the household's fertilizers, read-only for viewers", async () => {
    signInAs(viewer);
    server.use(
      http.get("*/api/v1/fertilizers", () => HttpResponse.json(listOf([granules, fertilizer()]))),
    );
    renderApp("/settings/fertilizers");

    expect(await screen.findByText("Tomato feed")).toBeVisible();
    expect(screen.getByText("N-P-K 4-1.5-8")).toBeVisible();
    expect(screen.getByText("20 ml in 4.5 liters of water")).toBeVisible();
    expect(screen.getByText("Slow-release: lasts about 12 weeks")).toBeVisible();
    expect(screen.getByRole("heading", { name: "What N-P-K means" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Add fertilizer" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Edit/ })).not.toBeInTheDocument();
  });

  it("adds a liquid feed with its dose, in spoons and gallons", async () => {
    signInAs(american);
    let sent: unknown;
    server.use(
      http.post("*/api/v1/fertilizers", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(fertilizer(), { status: 201 });
      }),
    );
    const { user } = renderApp("/settings/fertilizers");

    expect(await screen.findByText(/None yet/)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Add fertilizer" }));
    const dialog = await screen.findByRole("dialog", { name: "New fertilizer" });
    expect(await accessibilityProblems(dialog)).toEqual([]);
    await user.type(within(dialog).getByLabelText(/Name/), "Rose feed");
    await user.type(within(dialog).getByLabelText("N (%)"), "6");
    await user.type(within(dialog).getByLabelText("P (%)"), "3");
    await user.type(within(dialog).getByLabelText("K (%)"), "9");
    await user.type(within(dialog).getByLabelText("Dose"), "1");
    await user.type(within(dialog).getByLabelText("Water"), "1");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await screen.findByText(/None yet/);
    expect(sent).toEqual({
      name: "Rose feed",
      form: "liquid",
      nitrogen: 6,
      phosphorus: 3,
      potassium: 9,
      dose_amount: 4.93,
      dose_unit: "ml",
      dose_water_litres: 3.79,
      lasts_weeks: null,
      notes: "",
      bottle_amount: 0,
    });
  });

  it("says how much is left in a bottle and how long it lasts, and opens a new one", async () => {
    signInAs(gardener);
    const opened = { amount: 500, opened_on: "2026-03-01", used: 180, left: 320, months_left: 7.9 };
    let newBottles = 0;
    server.use(
      http.get("*/api/v1/fertilizers", () =>
        HttpResponse.json(listOf([fertilizer({ bottle: opened })])),
      ),
      http.post("*/api/v1/fertilizers/1/new-bottle", () => {
        newBottles += 1;
        return HttpResponse.json(fertilizer({ bottle: { ...opened, used: 0, left: 500 } }));
      }),
    );
    const { user } = renderApp("/settings/fertilizers");

    expect(
      await screen.findByText(
        "Bottle opened Mar 1, 2026: about 320 ml left, for about 7.9 more months.",
      ),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "New bottle" }));
    // The count can't be brought back, so it asks first.
    expect(newBottles).toBe(0);
    await user.click(await screen.findByRole("button", { name: "Start a new bottle" }));

    await waitFor(() => {
      expect(newBottles).toBe(1);
    });
  });

  it("keeps a bottle's size with a liquid feed's dose", async () => {
    signInAs(gardener);
    let sent: Record<string, unknown> = {};
    server.use(
      http.get("*/api/v1/fertilizers", () => HttpResponse.json(listOf([fertilizer()]))),
      http.put("*/api/v1/fertilizers/1", async ({ request }) => {
        sent = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(fertilizer());
      }),
    );
    const { user } = renderApp("/settings/fertilizers");

    await user.click(await screen.findByRole("button", { name: "Edit Tomato feed" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(/^Bottle size \(ml\)/), "500");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(sent).toMatchObject({ dose_unit: "ml", bottle_amount: 500 });
    });
  });

  it("doesn't say there are none when they couldn't be loaded", async () => {
    signInAs(gardener);
    server.use(http.get("*/api/v1/fertilizers", () => apiError(500, "server_error")));
    renderApp("/settings/fertilizers");

    expect(await screen.findByRole("alert", {}, { timeout: 9000 })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Fertilizers" })).toBeVisible();
    expect(screen.queryByText(/None yet/)).not.toBeInTheDocument();
  }, 10_000);

  it("asks for both parts of a dose", async () => {
    signInAs(gardener);
    const { user } = renderApp("/settings/fertilizers");

    await user.click(await screen.findByRole("button", { name: "Add fertilizer" }));
    const dialog = await screen.findByRole("dialog", { name: "New fertilizer" });
    await user.type(within(dialog).getByLabelText(/Name/), "Rose feed");
    await user.type(within(dialog).getByLabelText("Dose"), "5");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(
      await within(dialog).findByText("Give both how much and how much water, or neither."),
    ).toBeVisible();
    await waitFor(() => {
      expect(within(dialog).getByLabelText("Dose")).toHaveFocus();
    });
  });

  it("changes a feed to slow-release, and sends no dose with it", async () => {
    signInAs(gardener);
    let sent: unknown;
    server.use(
      http.get("*/api/v1/fertilizers", () => HttpResponse.json(listOf([fertilizer()]))),
      http.put("*/api/v1/fertilizers/1", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(fertilizer());
      }),
    );
    const { user } = renderApp("/settings/fertilizers");

    await user.click(await screen.findByRole("button", { name: "Edit Tomato feed" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit Tomato feed" });
    expect(within(dialog).getByLabelText("Dose")).toHaveValue("20");
    await user.click(within(dialog).getByText("Slow-release"));
    await user.type(within(dialog).getByLabelText(/Lasts about/), "8");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await screen.findByRole("button", { name: "Edit Tomato feed" });
    expect(sent).toMatchObject({
      form: "slow_release",
      dose_amount: null,
      dose_unit: null,
      dose_water_litres: null,
      lasts_weeks: 8,
    });
  });
});
