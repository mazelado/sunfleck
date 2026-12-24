import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { Milestone } from "../../api/milestones";
import { accessibilityProblems } from "../../test/axe";
import { montyPlant, withPlant } from "../../test/plant";
import { renderApp } from "../../test/render";
import { ada, listOf, server, signInAs } from "../../test/server";

function milestone(fields: Partial<Milestone>): Milestone {
  return {
    kind: "year",
    plant_id: 7,
    plant_nickname: "Monty",
    reached_on: "2026-12-04",
    years: 1,
    ...fields,
  };
}

function withMilestones(items: Milestone[]) {
  server.use(
    http.get("*/api/v1/plants/:plantId/sensors", () =>
      HttpResponse.json({ items: [], count: 0, room: [], plugin_on: false }),
    ),
    http.get("*/api/v1/plants/7/milestones", () => HttpResponse.json(listOf(items))),
  );
}

describe("a plant's milestones", () => {
  it("lists them, newest first, with their days", async () => {
    signInAs({ ...ada, role: "viewer" });
    withPlant(montyPlant());
    withMilestones([
      milestone({ reached_on: "2026-12-04", years: 2 }),
      milestone({ kind: "learned", reached_on: "2026-06-09", years: null }),
      milestone({ reached_on: "2025-12-04", years: 1 }),
    ]);

    const { container } = renderApp("/plants/7");

    const card = await screen.findByRole("region", { name: "Milestones" });
    const items = within(card).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "2 years with MontyDec 4, 2026",
      "Monty's watering, learned togetherThe soil was just right 5 times in a row, after it wasn't.Jun 9, 2026",
      "A year with MontyDec 4, 2025",
    ]);
    expect(await accessibilityProblems(container)).toEqual([]);
  });

  it("names first flowers, flowering again and a first harvest", async () => {
    signInAs({ ...ada, role: "viewer" });
    withPlant(montyPlant());
    withMilestones([
      milestone({ kind: "harvest", reached_on: "2026-07-12", years: null }),
      milestone({
        kind: "flowered_again",
        reached_on: "2026-03-03",
        years: null,
        first_flowered_on: "2025-03-10",
      }),
      milestone({ kind: "flowered", reached_on: "2025-03-10", years: null }),
    ]);

    renderApp("/plants/7");

    const card = await screen.findByRole("region", { name: "Milestones" });
    expect(
      within(card)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual([
      "First harvest from MontyJul 12, 2026",
      "Monty flowered againIts first flowers were in March 2025.Mar 3, 2026",
      "Monty's first flowersMar 10, 2025",
    ]);
  });

  it("says where a plant that took was grown from, and its About says when", async () => {
    signInAs({ ...ada, role: "viewer" });
    withPlant(
      montyPlant({
        lineage: {
          parent: { id: 3, nickname: "Big Monty" },
          propagation_method: "cutting",
          took_on: "2026-04-20",
          offspring: [],
        },
      }),
    );
    withMilestones([
      milestone({
        kind: "took",
        reached_on: "2026-04-20",
        years: null,
        propagation_method: "cutting",
        parent_nickname: "Big Monty",
      }),
    ]);

    renderApp("/plants/7");

    const card = await screen.findByRole("region", { name: "Milestones" });
    expect(within(card).getByText("Monty took")).toBeVisible();
    expect(within(card).getByText("Grown from a cutting of Big Monty.")).toBeVisible();
    expect(screen.getByText("Took on Apr 20, 2026")).toBeVisible();
  });

  it("isn't shown to someone who turned milestones off", async () => {
    signInAs({ ...ada, milestones: false });
    withPlant(montyPlant());
    withMilestones([milestone({})]);

    renderApp("/plants/7");

    await screen.findByRole("heading", { name: "Monty", level: 1 });
    expect(screen.queryByRole("region", { name: "Milestones" })).not.toBeInTheDocument();
  });

  it("shows nothing before the first", async () => {
    signInAs(ada);
    withPlant(montyPlant());
    withMilestones([]);

    renderApp("/plants/7");

    await screen.findByRole("heading", { name: "Monty", level: 1 });
    expect(screen.queryByRole("region", { name: "Milestones" })).not.toBeInTheDocument();
  });
});
