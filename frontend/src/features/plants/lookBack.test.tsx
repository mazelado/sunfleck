import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { LookBack } from "../../api/lookBack";
import { builtinCareTypes } from "../../test/server";
import { montyPlant, withPlant } from "../../test/plant";
import { renderApp } from "../../test/render";
import { ada, server, signInAs } from "../../test/server";

const [, fertilize] = builtinCareTypes;
if (!fertilize) throw new Error("care types");

const died = montyPlant({
  status: "deceased",
  status_since: "2026-04-10",
  acquired_on: "2025-09-01",
  last_repotted_at: "2025-10-01T09:00:00Z",
  care_profile: { key: "tropical_aroid", name: "Tropical aroid", chosen: false },
});

const facts: LookBack = {
  arrived_on: "2025-09-01",
  died_on: "2026-04-10",
  watering: { days: 183, waterings: 40, every_days: 3, suggested_days: 9 },
  soil: { too_dry: 0, just_right: 1, still_wet: 5 },
  light: { dli: 2, ideal: 10 },
  last_care: { care_type: fertilize, performed_at: "2026-03-20T09:00:00Z" },
};

function withFacts(body: LookBack = facts) {
  server.use(http.get("*/api/v1/plants/7/looking-back", () => HttpResponse.json(body)));
}

describe("looking back at a plant that died", () => {
  it("is offered on the plant's page, not shown unasked", async () => {
    signInAs(ada);
    withPlant({ ...died, care_profile: null });
    server.use(
      http.get("*/api/v1/plants/:plantId/sensors", () =>
        HttpResponse.json({ items: [], count: 0, room: [], plugin_on: false }),
      ),
    );

    renderApp("/plants/7");

    expect(await screen.findByText(/I'm sorry about Monty\./)).toBeVisible();
    expect(screen.getByRole("link", { name: "See what happened?" })).toHaveAttribute(
      "href",
      "/plants/7/looking-back",
    );
    expect(screen.queryByText("What Sunfleck knows")).not.toBeInTheDocument();
  });

  it("isn't offered for a plant that's alive", async () => {
    signInAs(ada);
    withPlant(montyPlant());
    server.use(
      http.get("*/api/v1/plants/:plantId/sensors", () =>
        HttpResponse.json({ items: [], count: 0, room: [], plugin_on: false }),
      ),
    );

    renderApp("/plants/7");

    await screen.findByRole("heading", { level: 1, name: "Monty" });
    expect(screen.queryByText(/I'm sorry about/)).not.toBeInTheDocument();
  });

  it("shows the facts, never a verdict", async () => {
    signInAs(ada);
    withPlant(died);
    withFacts();

    renderApp("/plants/7/looking-back");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Looking back at Monty" }),
    ).toBeVisible();
    expect(screen.getByText(/Monty was with you for 7 months/)).toBeVisible();
    expect(screen.getByText(/They're not a verdict\./)).toBeVisible();
    expect(
      screen.getByText("About every 3 days in its last 6 months; Sunfleck suggested every 9."),
    ).toBeVisible();
    expect(screen.getByText("0 too dry, 1 just right, 5 still wet.")).toBeVisible();
    expect(screen.getByText("Low for plants like it, at Living room.")).toBeVisible();
    expect(screen.getByText(/^20 cm, Terracotta, Chunky aroid mix\. Repotted/)).toBeVisible();
    expect(screen.getByText(/^Fertilize on /)).toBeVisible();
    expect(
      screen.getByRole("link", {
        name: "If you'd like another, the Tropical aroid profile is still here.",
      }),
    ).toHaveAttribute("href", "/guide/profiles/tropical_aroid");
  });

  it("says when there's nothing to show", async () => {
    signInAs(ada);
    withPlant(died);
    withFacts({ ...facts, watering: null, soil: null, light: null, last_care: null });
    withPlant({ ...died, container_diameter_cm: null, container_material: null, soil_type: null });

    renderApp("/plants/7/looking-back");

    expect(
      await screen.findByText("Sunfleck has no care, soil answers or light for it to show."),
    ).toBeVisible();
  });

  it("lets a gardener note what they think happened, Not sure first", async () => {
    signInAs(ada);
    let plant = died;
    const sent: unknown[] = [];
    server.use(
      http.get("*/api/v1/plants/7", () => HttpResponse.json(plant)),
      http.put("*/api/v1/plants/7/loss-cause", async ({ request }) => {
        const body = (await request.json()) as { cause: string | null };
        sent.push(body.cause);
        plant = { ...plant, loss_cause: body.cause as never };
        return HttpResponse.json(plant);
      }),
    );
    withFacts();

    const { user } = renderApp("/plants/7/looking-back");

    const field = await screen.findByRole("combobox", { name: "What do you think happened?" });
    await user.click(field);
    const options = await screen.findAllByRole("option");
    expect(options[0]).toHaveTextContent("Not sure");
    await user.click(screen.getByRole("option", { name: "Old age" }));

    await waitFor(() => {
      expect(sent).toEqual(["old_age"]);
    });
  });

  it("shows viewers the cause without a way to change it", async () => {
    signInAs({ ...ada, role: "viewer" });
    withPlant({ ...died, loss_cause: "light" });
    withFacts();

    renderApp("/plants/7/looking-back");

    const main = await screen.findByRole("main");
    expect(await within(main).findByText("What do you think happened? Light")).toBeVisible();
    expect(within(main).queryByRole("combobox")).not.toBeInTheDocument();
  });
});
