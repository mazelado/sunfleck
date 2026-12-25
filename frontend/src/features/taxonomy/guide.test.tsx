import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import type { Me } from "../../api/accounts";
import type { Site } from "../../api/places";
import type { Plant, PlantSummary } from "../../api/plants";
import type { CareProfile, CareProfileSummary, SpeciesHit } from "../../api/taxonomy";
import { accessibilityProblems } from "../../test/axe";
import { renderApp } from "../../test/render";
import { ada, server, signInAs } from "../../test/server";

const gardener: Me = { ...ada, role: "gardener" };

/** Finds a line by all of its text, which glossary terms split into several elements. */
function wholeLine(text: string) {
  return (_: string, element: Element | null) =>
    element?.tagName === "P" && element.textContent === text;
}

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
  fertilizing: { interval_days: 30, pause_months_north: [11, 12, 1, 2], strength: "half" },
  dormancy_months_north: [],
  status: "draft",
  sources: ["Sunfleck contributors' general horticultural knowledge (2026)."],
  genera: ["Monstera", "Philodendron"],
  kinds: [{ id: 1, scientific_name: "Monstera", common_name: null }],
};

const summaries: CareProfileSummary[] = [
  {
    key: "tropical_aroid",
    name: "Tropical aroid",
    description: "Climbing and clumping rainforest aroids.",
    setting: "indoor",
    genus_count: 12,
    example_names: ["monstera", "pothos"],
  },
  {
    key: "spring_bulb",
    name: "Spring bulb",
    description: "Bulbs that flower in spring.",
    setting: "outdoor",
    genus_count: 6,
    example_names: ["spring bulb"],
  },
];

const deliciosa: SpeciesHit = {
  id: 3,
  scientific_name: "Monstera deliciosa",
  rank: "species",
  family: "Araceae",
  common_name: "Swiss cheese plant",
  common_names: ["Swiss cheese plant", "split-leaf philodendron"],
  synonyms: [],
  kinds: [],
  note: null,
  care_profile: { key: "tropical_aroid", name: "Tropical aroid" },
  matched_name: null,
};

const snakePlant: SpeciesHit = {
  id: 9,
  scientific_name: "Dracaena trifasciata",
  rank: "species",
  family: "Asparagaceae",
  common_name: "snake plant",
  common_names: ["snake plant", "mother-in-law's tongue"],
  synonyms: ["Sansevieria trifasciata"],
  kinds: [],
  note: null,
  care_profile: { key: "low_light_tough", name: "Tough low-light foliage" },
  matched_name: "Sansevieria trifasciata",
};

function withReferenceData() {
  server.use(
    http.get("*/api/v1/care-profiles", () => HttpResponse.json(summaries)),
    http.get("*/api/v1/care-profiles/tropical_aroid", () => HttpResponse.json(aroid)),
    http.get("*/api/v1/species", ({ request }) => {
      const q = new URL(request.url).searchParams.get("q")?.toLowerCase() ?? "";
      return HttpResponse.json(
        [deliciosa, snakePlant].filter((hit) =>
          [hit.scientific_name, ...hit.common_names, ...hit.synonyms].some((name) =>
            name.toLowerCase().includes(q),
          ),
        ),
      );
    }),
    http.get("*/api/v1/species/3", () => HttpResponse.json(deliciosa)),
    http.get("*/api/v1/species/9", () => HttpResponse.json(snakePlant)),
  );
}

describe("care guide", () => {
  it("shows indoor or outdoor care profiles at a tap", async () => {
    signInAs(gardener);
    withReferenceData();
    const { user } = renderApp("/guide");

    expect(await screen.findByRole("link", { name: /^Tropical aroid/ })).toBeVisible();
    await user.click(screen.getByRole("radio", { name: "Outdoor" }));

    expect(screen.queryByRole("link", { name: /^Tropical aroid/ })).not.toBeInTheDocument();
  });

  it("groups the care profiles, with your own plants first", async () => {
    signInAs(gardener);
    withReferenceData();
    server.use(
      http.get("*/api/v1/plants/care-profiles", () =>
        HttpResponse.json([
          { care_profile: "spring_bulb", nicknames: ["Tulips", "Tess"], cover_thumbnail_url: null },
        ]),
      ),
    );
    renderApp("/guide");

    expect(await screen.findByRole("heading", { name: "Leafy houseplants" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Vegetables and herbs" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Tropical aroid Monstera, pothos" })).toHaveAttribute(
      "href",
      "/guide/profiles/tropical_aroid",
    );
    expect(await screen.findByRole("heading", { name: "For your plants" })).toBeVisible();
    // Yours first, then the same profile in its group, where a name isn't repeated as an example.
    expect(
      screen.getAllByRole("link", { name: /^Spring bulb/ }).map((link) => link.textContent),
    ).toEqual(["Spring bulbTulips, Tess", "Spring bulb"]);
  });

  it("waits for your own plants, so the page doesn't move, but not if they can't be loaded", async () => {
    signInAs(gardener);
    withReferenceData();
    let fail = () => {};
    const waiting = new Promise<void>((resolve) => {
      fail = resolve;
    });
    let profilesAnswered = false;
    server.use(
      http.get("*/api/v1/care-profiles", () => {
        profilesAnswered = true;
        return HttpResponse.json(summaries);
      }),
      http.get("*/api/v1/plants/care-profiles", async () => {
        await waiting;
        return HttpResponse.json({ code: "broken" }, { status: 400 });
      }),
    );
    renderApp("/guide");

    expect(await screen.findByRole("searchbox", { name: "Search plants" })).toBeVisible();
    await waitFor(() => {
      expect(profilesAnswered).toBe(true);
    });
    expect(screen.queryByRole("heading", { name: "Leafy houseplants" })).not.toBeInTheDocument();

    fail();
    expect(await screen.findByRole("heading", { name: "Leafy houseplants" })).toBeVisible();
  });

  it("finds care profiles by name too, and says how many matches there are", async () => {
    signInAs(gardener);
    withReferenceData();
    const { user } = renderApp("/guide");
    const search = await screen.findByRole("searchbox", { name: "Search plants" });

    await user.type(search, "aroids");
    expect(await screen.findByText("1 match")).toHaveAttribute("role", "status");
    expect(screen.getByRole("link", { name: "Tropical aroid Care profile" })).toHaveAttribute(
      "href",
      "/guide/profiles/tropical_aroid",
    );

    await user.clear(search);
    await user.type(search, "zzz");
    expect(await screen.findByText(/^No plants found/)).toHaveAttribute("role", "status");
  });

  it("gives the months for a home in the southern hemisphere", async () => {
    signInAs(gardener);
    withReferenceData();
    server.use(
      http.get("*/api/v1/sites", () =>
        HttpResponse.json([{ id: 1, name: "Home", latitude: -33.9, locations: [] }]),
      ),
    );
    renderApp("/guide/profiles/tropical_aroid");

    expect(
      await screen.findByText(wholeLine("Every 30 days, but not in May–Aug, at half strength")),
    ).toBeVisible();
  });

  it("names a genus's kinds that are known to be toxic", async () => {
    signInAs(gardener);
    withReferenceData();
    server.use(
      http.get("*/api/v1/species/3", () =>
        HttpResponse.json({
          ...deliciosa,
          scientific_name: "Monstera",
          rank: "genus",
          harmful_kinds: {
            to_pets: [
              { id: 4, scientific_name: "Monstera adansonii", common_name: null },
              { id: 5, scientific_name: "Monstera deliciosa", common_name: "Swiss cheese plant" },
            ],
            to_people: [],
          },
        }),
      ),
    );
    renderApp("/guide/species/3");

    expect(await screen.findByText("Some kinds are known to be toxic to pets")).toBeVisible();
    expect(screen.getByRole("link", { name: "Monstera adansonii" })).toHaveAttribute(
      "href",
      "/guide/species/4",
    );
    expect(screen.queryByText(/^Toxicity to pets: not known/)).not.toBeInTheDocument();
    expect(screen.getByText(/^Toxicity to people: not known/)).toBeVisible();
  });

  it("finds plants by older names and lists care profiles by setting", async () => {
    signInAs(gardener);
    withReferenceData();
    const { user } = renderApp("/guide");

    expect(await screen.findByRole("link", { name: /^Tropical aroid/ })).toBeVisible();
    await user.type(screen.getByRole("searchbox", { name: "Search plants" }), "sansevieria");

    const result = await screen.findByRole("link", { name: /Snake plant/ });
    expect(result).toHaveAttribute("href", "/guide/species/9");
    expect(within(result).getByText("also known as Sansevieria trifasciata")).toBeVisible();
    expect(within(result).getByText("Tough low-light foliage")).toBeVisible();
  });

  it("shows a species with its care in plain words", async () => {
    signInAs({ ...gardener, unit_system: "imperial" });
    withReferenceData();

    renderApp("/guide/species/3");

    expect(await screen.findByRole("heading", { name: "Swiss cheese plant" })).toBeVisible();
    expect(screen.getByText("split-leaf philodendron")).toBeVisible();
    expect(await screen.findByText("About every 6–12 days")).toBeVisible();
    expect(screen.getByText("when the top third of the soil is dry")).toBeVisible();
    expect(screen.getByText("Bright indirect light")).toBeVisible();
    expect(screen.getByText("Best at 64°F–81°F; survives 55°F to 90°F")).toBeVisible();
    expect(
      screen.getByText(wholeLine("Every 30 days, but not in Nov–Feb, at half strength")),
    ).toBeVisible();
  });

  it("keeps the search and the filter for the way back, by a link or the browser's Back", async () => {
    signInAs(gardener);
    withReferenceData();
    server.use(
      http.get("*/api/v1/species/9", () => HttpResponse.json(snakePlant)),
      http.get("*/api/v1/care-profiles/low_light_tough", () => HttpResponse.json(aroid)),
    );
    const { user, router } = renderApp("/guide?show=outdoor");

    expect(await screen.findByRole("link", { name: /^Spring bulb/ })).toBeVisible();
    expect(screen.queryByRole("link", { name: /^Tropical aroid/ })).not.toBeInTheDocument();
    const field = screen.getByRole("searchbox", { name: "Search plants" });
    await user.type(field, "s");
    expect(screen.getByRole("status")).toHaveTextContent("Type at least 2 letters.");
    await user.type(field, "nake");
    await user.click(await screen.findByRole("link", { name: /^Snake plant/ }));
    await screen.findByRole("heading", { level: 1, name: "Snake plant" });

    await user.click(screen.getByRole("link", { name: /Care guide$/, current: false }));
    expect(await screen.findByRole("searchbox")).toHaveValue("snake");
    expect(router.state.location.search).toBe("?show=outdoor&q=snake");

    await router.navigate("/guide/profiles/tropical_aroid");
    await screen.findByRole("heading", { level: 1, name: "Tropical aroid" });
    await router.navigate(-1);
    expect(await screen.findByRole("searchbox")).toHaveValue("snake");
  });

  it("says which result is a whole genus, as its species can have the same name", async () => {
    signInAs(gardener);
    withReferenceData();
    server.use(
      http.get("*/api/v1/species", () =>
        HttpResponse.json([
          { ...deliciosa, id: 1, scientific_name: "Spathiphyllum", rank: "genus" },
          deliciosa,
        ]),
      ),
    );
    renderApp("/guide?q=peace");

    expect(await screen.findByText("All kinds · Tropical aroid")).toBeVisible();
    expect(screen.getAllByText(/^All kinds/)).toHaveLength(1);
  });

  it("tries again when the care profiles can't be loaded", async () => {
    signInAs(gardener);
    withReferenceData();
    let broken = true;
    server.use(
      http.get("*/api/v1/care-profiles", () => {
        return broken
          ? HttpResponse.json({ code: "broken" }, { status: 400 })
          : HttpResponse.json(summaries);
      }),
    );
    const { user } = renderApp("/guide");

    const again = await screen.findByRole("button", { name: "Try again" });
    broken = false;
    await user.click(again);

    expect(await screen.findByRole("link", { name: /^Tropical aroid/ })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
  });

  it("lists a genus's kinds, each with its own page", async () => {
    signInAs(gardener);
    withReferenceData();
    server.use(
      http.get("*/api/v1/species/3", () =>
        HttpResponse.json({
          ...deliciosa,
          scientific_name: "Hosta",
          common_name: "hosta",
          rank: "genus",
          kinds: [{ id: 5, scientific_name: "Hosta sieboldiana", common_name: null }],
        }),
      ),
    );
    renderApp("/guide/species/3");

    expect(await screen.findByRole("heading", { level: 1, name: "Hosta" })).toBeVisible();
    // Its scientific name is the same, so only the family is under the title.
    expect(screen.getByText("Araceae family")).toBeVisible();
    expect(screen.getByRole("link", { name: "Hosta sieboldiana" })).toHaveAttribute(
      "href",
      "/guide/species/5",
    );
    expect(await accessibilityProblems()).toEqual([]);
  });

  it("links a profile's sources, once they're opened", async () => {
    signInAs(gardener);
    withReferenceData();
    server.use(
      http.get("*/api/v1/care-profiles/tropical_aroid", () =>
        HttpResponse.json({
          ...aroid,
          sources: [
            "Pothos. Penn State Extension. https://example.edu/pothos, accessed 2026-11-15",
          ],
        }),
      ),
    );
    const { user } = renderApp("/guide/profiles/tropical_aroid");

    await user.click(await screen.findByRole("button", { name: "1 source" }));

    expect(
      await screen.findByRole("link", { name: "Pothos. Penn State Extension." }),
    ).toHaveAttribute("href", "https://example.edu/pothos");
  });

  it("says when a species is on the wishlist already, so it isn't added twice", async () => {
    signInAs(gardener);
    withReferenceData();
    server.use(
      http.get("*/api/v1/wishlist", () =>
        HttpResponse.json({
          items: [
            {
              id: 1,
              name: "Swiss cheese plant",
              species: { ...deliciosa },
              link: "",
              notes: "",
              created_at: "2026-05-01T10:00:00Z",
            },
          ],
          count: 1,
        }),
      ),
    );
    renderApp("/guide/species/3");

    expect(await screen.findByRole("link", { name: "On your wishlist" })).toHaveAttribute(
      "href",
      "/plants/wishlist",
    );
    expect(screen.queryByRole("button", { name: "Add to the wishlist" })).toBeNull();
  });

  it("adds a species to the wishlist", async () => {
    signInAs({ ...ada, role: "gardener" });
    withReferenceData();
    let sent: unknown;
    server.use(
      http.post("*/api/v1/wishlist", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({}, { status: 201 });
      }),
    );
    const { user } = renderApp("/guide/species/3");

    await user.click(await screen.findByRole("button", { name: "Add to the wishlist" }));

    expect(await screen.findByText("Swiss cheese plant is on the wishlist.")).toBeVisible();
    expect(sent).toEqual({ name: "Swiss cheese plant", taxon_id: 3, link: "", notes: "" });
  });

  it("shows known toxicity to pets with its source, and says when it isn't known", async () => {
    signInAs(gardener);
    withReferenceData();
    server.use(
      http.get("*/api/v1/species/3", () =>
        HttpResponse.json({
          ...deliciosa,
          toxicity: {
            cats: true,
            dogs: true,
            sources: ["https://www.aspca.org/pet-care/animal-poison-control/example"],
            note: "Insoluble calcium oxalates",
          },
        }),
      ),
    );

    renderApp("/guide/species/3");

    expect(await screen.findByText("Known to be toxic to cats and dogs")).toBeVisible();
    expect(screen.getByText("Insoluble calcium oxalates")).toBeVisible();
    expect(screen.getByRole("link", { name: "aspca.org" })).toHaveAttribute(
      "href",
      "https://www.aspca.org/pet-care/animal-poison-control/example",
    );
  });

  it("shows known harm to people: how serious if eaten, and touching it", async () => {
    signInAs(gardener);
    withReferenceData();
    server.use(
      http.get("*/api/v1/species/3", () =>
        HttpResponse.json({
          ...deliciosa,
          harmful_to_people: {
            if_eaten: "high",
            skin: true,
            sources: ["https://plants.ces.ncsu.edu/plants/dieffenbachia-seguine/"],
            note: "Calcium oxalate crystals and oxalic acid",
          },
        }),
      ),
    );

    renderApp("/guide/species/3");

    expect(await screen.findByText("Seriously harmful to people if eaten")).toBeVisible();
    expect(
      screen.getByText("Its sap can irritate skin or cause an allergy: wear gloves to handle it."),
    ).toBeVisible();
    expect(screen.getByText("Calcium oxalate crystals and oxalic acid")).toBeVisible();
    expect(screen.getByRole("link", { name: "plants.ces.ncsu.edu" })).toHaveAttribute(
      "href",
      "https://plants.ces.ncsu.edu/plants/dieffenbachia-seguine/",
    );
  });

  it("says when only touching a plant is known to harm, or that nothing is known", async () => {
    signInAs(gardener);
    withReferenceData();
    server.use(
      http.get("*/api/v1/species/3", () =>
        HttpResponse.json({
          ...deliciosa,
          harmful_to_people: {
            if_eaten: null,
            skin: true,
            sources: [
              "https://www.rhs.org.uk/prevention-protection/potentially-harmful-garden-plants",
            ],
            note: null,
          },
        }),
      ),
    );
    const { unmount } = renderApp("/guide/species/3");

    expect(
      await screen.findByText("Touching it can irritate skin or cause an allergy"),
    ).toBeVisible();
    expect(screen.queryByText(/if eaten/)).not.toBeInTheDocument();
    unmount();

    server.use(http.get("*/api/v1/species/3", () => HttpResponse.json(deliciosa)));
    renderApp("/guide/species/3");

    // Unknown is said as such: never "safe".
    expect(await screen.findByText(/^Toxicity to people: not known/)).toBeVisible();
  });

  it("says when to sow, plant out and harvest a crop", async () => {
    signInAs(gardener);
    withReferenceData();
    server.use(
      http.get("*/api/v1/species/3", () =>
        HttpResponse.json({
          ...deliciosa,
          crop: {
            steps: [
              { action: "sow_indoors", after: "last_frost", weeks: [-8, -6] },
              { action: "plant_out", after: "last_frost", weeks: [-1, 2] },
            ],
            harvest_days: [60, 85],
            note: null,
          },
        }),
      ),
    );

    renderApp("/guide/species/3");

    expect(await screen.findByRole("heading", { name: "Growing from seed" })).toBeVisible();
    expect(screen.getByText("Sow indoors: 8 to 6 weeks before the last frost")).toBeVisible();
    expect(
      screen.getByText("Plant out: from 1 week before the last frost to 2 weeks after it"),
    ).toBeVisible();
    expect(screen.getByText("First harvest: 60 to 85 days after planting out")).toBeVisible();
    expect(screen.queryByText(/can also be sown straight in the garden/i)).not.toBeInTheDocument();
  });

  it("says when a flower sown indoors can also be sown in the garden", async () => {
    signInAs(gardener);
    withReferenceData();
    server.use(
      http.get("*/api/v1/species/3", () =>
        HttpResponse.json({
          ...deliciosa,
          crop: {
            steps: [
              { action: "sow_indoors", after: "last_frost", weeks: [-6, -4] },
              { action: "plant_out", after: "last_frost", weeks: [1, 2] },
            ],
            harvest_days: null,
            also_sow_outdoors: true,
            note: null,
          },
        }),
      ),
    );

    renderApp("/guide/species/3");

    expect(
      await screen.findByText("Can also be sown straight in the garden, after the last frost."),
    ).toBeVisible();
  });

  it("gives a crop's dates at each place, and what's left when it's too late", async () => {
    signInAs(gardener);
    withReferenceData();
    const steps = [
      { action: "sow_indoors", starts_on: "2027-02-25", ends_on: "2027-03-11" },
      { action: "plant_out", starts_on: "2027-04-22", ends_on: "2027-05-06" },
      { action: "harvest", starts_on: "2027-06-21", ends_on: "2027-07-30" },
    ];
    server.use(
      http.get("*/api/v1/species/3", () =>
        HttpResponse.json({
          ...deliciosa,
          crop: {
            steps: [
              { action: "sow_indoors", after: "last_frost", weeks: [-7, -5] },
              { action: "plant_out", after: "last_frost", weeks: [1, 3] },
            ],
            harvest_days: [60, 85],
            note: null,
          },
        }),
      ),
      http.get("*/api/v1/species/3/sowing-dates", () =>
        HttpResponse.json({
          items: [
            {
              site_id: 1,
              site_name: "Home",
              frost: "known",
              today: "2027-03-20",
              steps,
              too_late: { sow_outdoors_from: null, plant_out_from: "2027-04-22" },
            },
            // Frost dates not known: not timed, so not shown.
            {
              site_id: 2,
              site_name: "Allotment",
              frost: "unknown",
              today: "2027-03-20",
              steps: [],
              too_late: null,
            },
          ],
          count: 2,
        }),
      ),
    );

    renderApp("/guide/species/3");

    expect(
      await screen.findByText(
        "At Home: sow indoors Feb 25 – Mar 11 · plant out Apr 22 – May 6 · first harvest from Jun 21.",
      ),
    ).toBeVisible();
    expect(
      screen.getByText(
        "It's too late to sow indoors this year at Home. Buy young plants instead, and plant them out from Apr 22.",
      ),
    ).toBeVisible();
    expect(screen.queryByText(/Allotment/)).not.toBeInTheDocument();
  });

  it("doesn't call a plant safe when its toxicity isn't known", async () => {
    signInAs(gardener);
    withReferenceData();

    renderApp("/guide/species/3");

    expect(
      await screen.findByText(
        "Toxicity to pets: not known. That doesn't mean it's safe: check with your vet or the " +
          "ASPCA's list.",
      ),
    ).toBeVisible();
  });

  it("shows a care profile's seasons, plants, and where its values come from", async () => {
    signInAs(gardener);
    withReferenceData();

    renderApp("/guide/profiles/tropical_aroid");

    expect(await screen.findByRole("heading", { name: "Tropical aroid" })).toBeVisible();
    const seasons = screen.getByRole("heading", { name: "Days between waterings" }).parentElement;
    expect(
      within(seasons as HTMLElement)
        .getAllByRole("listitem")
        .map((season) => season.textContent.replace(" (now)", "")),
    ).toEqual(["Spring7", "Summer6", "Autumn9", "Winter12"]);
    expect(screen.getByRole("link", { name: "Monstera" })).toHaveAttribute(
      "href",
      "/guide/species/1",
    );
    expect(screen.getByText("Starting values")).toBeVisible();
  });

  it.each([
    [51, "winter", "No water while it rests", "Winter (now)At rest"],
    [-34, "summer", "Only in long dry spells", "Summer (now)Dry spells only"],
  ])("says how to water this season, at latitude %i", async (latitude, season, water, cell) => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-15T12:00:00Z") });
    try {
      signInAs(gardener);
      withReferenceData();
      server.use(
        http.get("*/api/v1/sites", () =>
          HttpResponse.json([{ id: 1, name: "Home", latitude, locations: [] }]),
        ),
        http.get("*/api/v1/care-profiles/tropical_aroid", () =>
          HttpResponse.json({
            ...aroid,
            watering: {
              ...aroid.watering,
              interval_days: { spring: 7, summer: null, autumn: 21, winter: null },
            },
            dormancy_months_north: [12, 1, 2],
          }),
        ),
      );
      renderApp("/guide/profiles/tropical_aroid");

      expect(await screen.findByRole("heading", { name: `Water this ${season}` })).toBeVisible();
      expect(screen.getByText(water)).toBeVisible();
      expect(screen.getByText(/\(now\)/).closest("li")).toHaveTextContent(cell);
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps the title and the way back when a profile can't be loaded", async () => {
    signInAs(gardener);
    server.use(
      http.get("*/api/v1/care-profiles/nope", () =>
        HttpResponse.json({ detail: "Not found" }, { status: 404 }),
      ),
    );
    renderApp("/guide/profiles/nope");

    expect(await screen.findByRole("alert")).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: "Care profile" })).toBeVisible();
  });

  it("lists your plants that use a care profile, and none on one they don't", async () => {
    signInAs(gardener);
    withReferenceData();
    const monty: PlantSummary = {
      id: 7,
      nickname: "Monty",
      status: "active",
      location: null,
      cover_thumbnail_url: null,
      last_watered_at: null,
      species: { id: 3, scientific_name: "Monstera deliciosa", common_name: null },
      needs_routine: false,
      glance: { water: null, fertilizer: null, light: null },
    };
    server.use(
      http.get("*/api/v1/plants", ({ request }) => {
        const profile = new URL(request.url).searchParams.get("care_profile");
        const items = profile === "tropical_aroid" ? [monty] : [];
        return HttpResponse.json({ items, count: items.length });
      }),
      http.get("*/api/v1/care-profiles/spring_bulb", () =>
        HttpResponse.json({ ...aroid, key: "spring_bulb", name: "Spring bulb" }),
      ),
    );
    const { router } = renderApp("/guide/profiles/tropical_aroid");

    const yours = await screen.findByRole("heading", { name: "Your plants with this profile" });
    const card = yours.closest("div.mantine-Paper-root") as HTMLElement;
    expect(within(card).getByRole("link", { name: /^Monty/ })).toHaveAttribute("href", "/plants/7");

    await router.navigate("/guide/profiles/spring_bulb");
    expect(await screen.findByRole("heading", { name: "Spring bulb" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Your plants with this profile" })).toBeNull();
  });

  it("explains a profile's numbers with the glossary", async () => {
    signInAs(gardener);
    withReferenceData();
    const { user } = renderApp("/guide/profiles/tropical_aroid");

    const figures = await screen.findByRole("button", { name: "Exact figures" });
    expect(figures).toHaveAttribute("aria-expanded", "false");
    await user.click(figures);
    expect(await accessibilityProblems()).toEqual([]);
    await user.click(await screen.findByRole("button", { name: "DLI" }));

    expect(await screen.findByRole("dialog")).toHaveTextContent(/^Daily light integral \(DLI\)/);
    expect(
      screen.getByRole("button", { name: "when the top third of the soil is dry" }),
    ).toBeVisible();
  });
});

describe("species and care profile of a plant", () => {
  it("picks a species, which names the plant and sets its care profile", async () => {
    signInAs(gardener);
    withReferenceData();
    let sent: Record<string, unknown> = {};
    server.use(
      http.post("*/api/v1/plants", async ({ request }) => {
        sent = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({}, { status: 422 });
      }),
    );
    const { user } = renderApp("/plants/new");

    const species = await screen.findByRole("combobox", { name: /Species/ });
    await user.type(species, "cheese");
    await user.click(
      await screen.findByRole("option", { name: /Swiss cheese plant/, hidden: true }),
    );

    expect(screen.getByLabelText(/^Name/)).toHaveValue("Swiss cheese plant");
    // Its care comes from the species; choosing another care profile is for the edit form.
    expect(screen.getByText("Its care comes from its species: Tropical aroid.")).toBeVisible();
    expect(screen.queryByRole("combobox", { name: /Care profile/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(sent).toMatchObject({ taxon_id: 3, care_profile_key: null });
    });
  });

  it("shows the plant's care, with months for the southern hemisphere", async () => {
    signInAs(gardener);
    withReferenceData();
    const sydney: Site = {
      id: 1,
      name: "Home",
      latitude: -33.87,
      longitude: 151.21,
      timezone: "Australia/Sydney",
      last_frost: null,
      first_frost: null,
      frost_source: null,
      frost_years: null,
      locations: [],
    };
    const plant: Plant = {
      id: 7,
      nickname: "Monty",
      status: "active",
      status_since: null,
      location: { id: 10, name: "Living room", kind: "indoor", site_id: 1, site_name: "Home" },
      container_diameter_cm: null,
      container_height_cm: null,
      container_material: null,
      soil_type: null,
      acquired_on: null,
      notes: "",
      sitter_note: "",
      cover_photo: null,
      light_sources: [],
      last_watered_at: null,
      species: { id: 3, scientific_name: "Monstera deliciosa", common_name: "Swiss cheese plant" },
      care_profile: { key: "tropical_aroid", name: "Tropical aroid", chosen: false },
      created_at: "2026-04-01T10:00:00Z",
      lineage: { parent: null, propagation_method: null, offspring: [] },
      glance: { water: null, fertilizer: null, light: null },
    };
    server.use(
      http.get("*/api/v1/sites", () => HttpResponse.json([sydney])),
      http.get("*/api/v1/plants/7", () => HttpResponse.json(plant)),
      http.get("*/api/v1/plants/7/photos", () => HttpResponse.json({ items: [], count: 0 })),
    );

    renderApp("/plants/7");

    expect(await screen.findByRole("link", { name: /Swiss cheese plant/ })).toHaveAttribute(
      "href",
      "/guide/species/3",
    );
    expect(screen.getByText("From its species")).toBeVisible();
    // November–February in the north is May–August in the south.
    expect(
      await screen.findByText(wholeLine("Every 30 days, but not in May–Aug, at half strength")),
    ).toBeVisible();
  });
});
