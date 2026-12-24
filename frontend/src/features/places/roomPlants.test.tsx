import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { LightSource } from "../../api/places";
import type { Task } from "../../api/today";
import { accessibilityProblems } from "../../test/axe";
import { location, site } from "../../test/place";
import { renderApp } from "../../test/render";
import { ada, apiError, server, signInAs } from "../../test/server";

const attic = location({ id: 9, name: "Attic" });
const kitchen = location({
  name: "Kitchen",
  light_sources: [{ id: 1, kind: "window", direction: "E", enabled: true } as LightSource],
  light_estimate: true,
  light_now: 6,
});

/** Care due in the kitchen: only what's counted for the room. */
function due(plantId: number, daysUntil: number): Task {
  const plant = { id: plantId, location: { id: kitchen.id } };
  return { schedule_id: plantId, plant, care_type: { id: 1 }, days_until: daysUntil } as Task;
}

describe("the plants in each room", () => {
  it("shows how many there are and which need care, rooms with plants first", async () => {
    signInAs(ada);
    server.use(
      http.get("*/api/v1/sites", () => HttpResponse.json([site({ locations: [attic, kitchen] })])),
      http.get("*/api/v1/plants/by-location", () =>
        HttpResponse.json([
          { location_id: kitchen.id, count: 5, cover_thumbnail_urls: ["/a.jpg", "/b.jpg"] },
        ]),
      ),
      http.get("*/api/v1/today", () =>
        HttpResponse.json({
          sites: [],
          // Two things to do for one plant is one plant; tomorrow's care isn't today's.
          tasks: [due(1, -2), due(1, 0), due(2, 0), due(3, 1)],
          warnings: [],
          unscheduled_plants: 0,
          unscheduled_plant_id: null,
        }),
      ),
    );

    const { container } = renderApp("/places");

    expect(await screen.findByText("5 plants · 2 rooms and spots")).toBeVisible();
    await screen.findByText("2 need care");
    const [first, second] = screen.getAllByRole("link", { name: /^(Attic|Kitchen)/ });
    expect(first).toHaveTextContent("KitchenEast window · medium light now5 plants · 2 need care");
    expect(second).toHaveTextContent("AtticNo window or grow light addedNo plants yet");
    // The photos are decoration: the count says it in words.
    expect(within(first as HTMLElement).queryByRole("img")).not.toBeInTheDocument();
    expect(first?.querySelectorAll("img")).toHaveLength(2);
    expect(await accessibilityProblems(container)).toEqual([]);
  });

  it("still lists the rooms when their plants can't be loaded", async () => {
    signInAs(ada);
    server.use(
      http.get("*/api/v1/sites", () => HttpResponse.json([site({ locations: [kitchen] })])),
      http.get("*/api/v1/plants/by-location", () => apiError(403, "forbidden")),
    );

    renderApp("/places");

    const row = await screen.findByRole("link", { name: /^Kitchen/ });
    expect(row).toHaveTextContent("KitchenEast window · medium light now");
    expect(screen.queryByText("No plants yet")).not.toBeInTheDocument();
  });
});
