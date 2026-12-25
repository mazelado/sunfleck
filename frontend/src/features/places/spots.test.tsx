import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { Spot, Spots } from "../../api/places";
import type { Wish } from "../../api/wishlist";
import { accessibilityProblems } from "../../test/axe";
import { location, site } from "../../test/place";
import { montyPlant, withPlant } from "../../test/plant";
import { renderApp } from "../../test/render";
import { ada, listOf, server, signInAs } from "../../test/server";

const seasons = (verdicts: string[]) =>
  (["spring", "summer", "autumn", "winter"] as const).map((season, index) => ({
    season,
    dli: 10,
    ideal: 10,
    verdict: verdicts[index] ?? "good",
  }));

function spot(overrides: Partial<Spot> = {}): Spot {
  return {
    location_id: 12,
    location_name: "Bedroom",
    site_id: 1,
    site_name: "Home",
    kind: "window",
    light_source_id: 4,
    light_name: "",
    direction: "S",
    seasons: seasons(["good", "good", "good", "good"]),
    good_seasons: 4,
    compared_to_now: 4.5,
    ...overrides,
  };
}

function spots(overrides: Partial<Spots> = {}): Spots {
  return {
    care_profile: "Tropical aroid",
    current: {
      location_name: "Hallway",
      seasons: seasons(["low", "low", "low", "low"]),
      good_seasons: 0,
    },
    rooms: 5,
    site_id: 1,
    items: [
      spot(),
      spot({
        location_id: 13,
        location_name: "Office",
        kind: "grow_light",
        light_source_id: 5,
        light_name: "Shelf light",
        direction: null,
        seasons: seasons(["good", "a_bit_low", "good", "bright"]),
        good_seasons: 2,
        compared_to_now: 1.1,
      }),
    ],
    count: 2,
    ...overrides,
  };
}

describe("finding the best spot", () => {
  it("compares the plant's rooms with its spot now, when asked", async () => {
    signInAs(ada);
    withPlant(montyPlant());
    server.use(http.get("*/api/v1/plants/7/spots", () => HttpResponse.json(spots())));
    const { user } = renderApp("/plants/7");

    // In the Light card, not in a card of its own.
    const card = (await screen.findByRole("heading", { name: "Light" })).closest<HTMLElement>(
      ".mantine-Paper-root",
    );
    if (!card) throw new Error("no card");
    await user.click(within(card).getByRole("button", { name: "Find the best spot" }));

    expect(
      await screen.findByText("Now, in Hallway, the light suits it in 0 of 4 seasons."),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: /^Bedroom, south window/ })).toHaveTextContent(
      "Good all yearAbout 4.5 times the light it gets now",
    );
    expect(screen.getByRole("link", { name: /^Office, Shelf light/ })).toHaveTextContent(
      "Good in spring and autumnAbout as much light as it gets now",
    );
    expect(screen.getByRole("link", { name: /^Bedroom/ })).toHaveAttribute(
      "href",
      "/places/1/locations/12",
    );
    // Enough rooms to compare: no prompt.
    expect(screen.queryByText(/Sunfleck knows/)).not.toBeInTheDocument();
  });

  it("asks for the other rooms when there are too few to compare", async () => {
    signInAs(ada);
    withPlant(montyPlant());
    server.use(
      http.get("*/api/v1/plants/7/spots", () =>
        HttpResponse.json(spots({ rooms: 2, items: [], count: 0 })),
      ),
    );
    const { user } = renderApp("/plants/7");

    await user.click(await screen.findByRole("button", { name: "Find the best spot" }));

    expect(
      await screen.findByText(
        "Sunfleck knows 2 rooms with their light. Add the others where a plant could go, with their windows, to compare them all.",
      ),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Add several rooms" }));
    expect(await screen.findByRole("dialog", { name: "Add several rooms" })).toBeVisible();
  });

  it("needs a care profile to compare with", async () => {
    signInAs(ada);
    withPlant(montyPlant());
    server.use(
      http.get("*/api/v1/plants/7/spots", () =>
        HttpResponse.json(spots({ care_profile: null, current: null, items: [], count: 0 })),
      ),
    );
    const { user } = renderApp("/plants/7");

    await user.click(await screen.findByRole("button", { name: "Find the best spot" }));

    expect(
      await screen.findByText("It needs its species or a care profile to compare with."),
    ).toBeVisible();
  });

  it("starts from Places too, with a plant to choose", async () => {
    signInAs(ada);
    const monty = {
      ...montyPlant(),
      cover_thumbnail_url: null,
      glance: { water: null, fertilizer: null, light: null },
    };
    server.use(
      http.get("*/api/v1/sites", () => HttpResponse.json([site({ locations: [location()] })])),
      http.get("*/api/v1/plants", () =>
        HttpResponse.json(listOf([monty, { ...monty, id: 8, nickname: "Fern", status: "dead" }])),
      ),
      http.get("*/api/v1/plants/7/spots", () => HttpResponse.json(spots())),
    );
    const { user, container } = renderApp("/places");

    await user.click(await screen.findByRole("combobox", { name: "Plant" }));
    // Only plants that are looked after.
    expect((await screen.findAllByRole("option")).map((option) => option.textContent)).toEqual([
      "Monty",
    ]);
    await user.click(screen.getByRole("option", { name: "Monty" }));

    expect(await screen.findByRole("link", { name: /^Bedroom, south window/ })).toHaveTextContent(
      "Good all year",
    );
    expect(await accessibilityProblems(container)).toEqual([]);
  });

  it("asks for every plant only once there's one to choose, and the rooms' plants once", async () => {
    signInAs(ada);
    const asked: string[] = [];
    server.use(
      http.get("*/api/v1/sites", () => HttpResponse.json([site({ locations: [location()] })])),
      http.get("*/api/v1/plants/by-location", () => {
        asked.push("rooms");
        return HttpResponse.json([
          { location_id: location().id, count: 1, cover_thumbnail_urls: [] },
        ]);
      }),
      http.get("*/api/v1/plants", () => {
        asked.push("plants");
        return HttpResponse.json(listOf([{ ...montyPlant(), cover_thumbnail_url: null }]));
      }),
    );
    const { user } = renderApp("/places");

    const field = await screen.findByRole("combobox", { name: "Plant" });
    await screen.findByText("1 plant · 1 room or spot");
    expect(asked).toEqual(["rooms"]);

    await user.click(field);
    expect(await screen.findByRole("option", { name: "Monty" })).toBeVisible();
    expect(asked).toEqual(["rooms", "plants"]);
  });

  it("says where a wish would do well, before buying it", async () => {
    signInAs(ada);
    const wish: Wish = {
      id: 1,
      name: "Monstera",
      species: { id: 3, scientific_name: "Monstera deliciosa", common_name: "Swiss cheese plant" },
      link: "",
      notes: "",
      created_at: "2026-11-01T10:00:00Z",
    };
    server.use(
      http.get("*/api/v1/wishlist", () => HttpResponse.json(listOf([wish]))),
      http.get("*/api/v1/wishlist/1/spots", () =>
        HttpResponse.json(
          spots({ current: null, items: [spot({ compared_to_now: null })], count: 1 }),
        ),
      ),
    );
    const { user } = renderApp("/plants/wishlist");

    await user.click(await screen.findByRole("button", { name: "Where it would do well" }));
    const dialog = await screen.findByRole("dialog", { name: "Where Monstera would do well" });
    expect(
      await within(dialog).findByRole("link", { name: /^Bedroom, south window/ }),
    ).toHaveTextContent("Good all year");
    expect(await accessibilityProblems(dialog)).toEqual([]);
  });
});
