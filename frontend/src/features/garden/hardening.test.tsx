import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { Me } from "../../api/accounts";
import type { HardeningOff, PlantingOut, Sowing } from "../../api/garden";
import type { Site } from "../../api/places";
import { accessibilityProblems } from "../../test/axe";
import { montyPlant, withPlant } from "../../test/plant";
import { renderApp } from "../../test/render";
import { ada, server, signInAs } from "../../test/server";
import { todayIso } from "../../lib/dates";

const gardener: Me = { ...ada, role: "gardener" };
const viewer: Me = { ...ada, role: "viewer" };

function item(overrides: Partial<HardeningOff> = {}): HardeningOff {
  return {
    plant_id: 7,
    nickname: "Tomatoes",
    state: "start",
    days: 14,
    day: null,
    hours: null,
    plant_out_from: "2027-04-22",
    plant_out_until: "2027-05-06",
    nights_min_c: 10,
    ...overrides,
  };
}

function withHardening(items: HardeningOff[]) {
  server.use(
    http.get("*/api/v1/hardening-off", () => HttpResponse.json({ items, count: items.length })),
  );
}

const sowing: Sowing = {
  sown_on: "2027-03-01",
  indoors: true,
  seed_id: 1,
  came_up_on: "2027-03-09",
  hardening_from: null,
  planted_out_on: null,
};

describe("hardening off, on Today", () => {
  it("says when to start, and starts it today", async () => {
    signInAs(gardener);
    withHardening([item()]);
    let sent: unknown;
    server.use(
      http.put("*/api/v1/plants/7/sowing/hardening-off", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ ...sowing, hardening_from: todayIso() });
      }),
    );
    const { user } = renderApp("/");

    expect(await screen.findByRole("heading", { name: "Hardening off" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Tomatoes" })).toHaveAttribute("href", "/plants/7");
    expect(
      screen.getByText(
        "Time to start hardening off: 14 days before planting out, typically from Apr 22, 2027.",
      ),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Start hardening off Tomatoes" }));

    await waitFor(() => {
      expect(sent).toEqual({ hardening_from: todayIso() });
    });
  });

  it.each([
    [
      item({ state: "hardening", day: 2, hours: [2, 3] }),
      "Day 2 of 14: about 2 to 3 hours outside, in the warmest part of the day, in shade and out of the wind.",
    ],
    [
      item({ state: "hardening", day: 8, hours: [6, 8] }),
      "Day 8 of 14: about 6 to 8 hours outside, with a little more direct sun than yesterday.",
    ],
    [
      item({ state: "hardening", day: 14 }),
      "Day 14 of 14: outside all day and night, unless frost is forecast.",
    ],
    [
      item({ state: "hardening", day: 16 }),
      "Hardened off: ready to plant out, typically from Apr 22, 2027.",
    ],
  ])("gives each day's step (%#)", async (hardening, step) => {
    signInAs({ ...viewer, unit_system: "imperial" });
    withHardening([hardening]);
    renderApp("/");

    expect(await screen.findByText(step)).toBeVisible();
    expect(screen.queryByRole("button", { name: /^Start/ })).not.toBeInTheDocument();
    if ((hardening.day ?? 0) <= 14) {
      // In the person's units.
      expect(screen.getByText(/until nights stay at 50°F or warmer/)).toBeVisible();
    }
  });
});

describe("hardening off, on the plant's page", () => {
  it("shows today's step under Grown from seed", async () => {
    signInAs(viewer);
    withPlant(montyPlant({ nickname: "Tomatoes" }));
    server.use(
      http.get("*/api/v1/plants/7/sowing", () =>
        HttpResponse.json({
          sowing: { ...sowing, hardening_from: "2027-04-08" },
          from_seed: true,
          coming_up: null,
          hardening_off: item({ state: "hardening", day: 3, hours: [2, 3] }),
        }),
      ),
    );
    renderApp("/plants/7");

    expect(await screen.findByText(/^Day 3 of 14: about 2 to 3 hours outside/)).toBeVisible();
  });
});

function hardeningWith(check: PlantingOut): HardeningOff {
  return item({ state: "hardening", day: 9, hours: [6, 8], planting_out: check });
}

const location = {
  temperature_min_c: null,
  temperature_max_c: null,
  humidity: null,
  exposure: null,
  bed_type: null,
  bed_width_cm: null,
  bed_length_cm: null,
  light_sources: [],
  light_estimate: false,
  light_now: null,
};
const home: Site = {
  id: 1,
  name: "Home",
  latitude: 52.37,
  longitude: 4.89,
  timezone: "Europe/Amsterdam",
  last_frost: "04-15",
  first_frost: "10-25",
  frost_source: "estimated",
  frost_years: 20,
  locations: [
    { ...location, id: 10, site_id: 1, name: "Windowsill", kind: "indoor" },
    { ...location, id: 11, site_id: 1, name: "Vegetable bed", kind: "outdoor" },
  ],
};

describe("planting out with the forecast", () => {
  it.each([
    [
      { verdict: "frost", warm_nights: true, days: 7, on: "2027-04-23", min_c: -1 },
      "Wait: frost likely on Thursday night (low of -1°C).",
    ],
    [
      { verdict: "cold_nights", warm_nights: true, days: 7, on: "2027-04-24", min_c: 6 },
      "Wait for warmer nights: below 10°C until Saturday.",
    ],
    [
      { verdict: "good", warm_nights: true, days: 7, on: null, min_c: null },
      "Good to plant out: no frost, and nights of 10°C or more, in the next 7 days.",
    ],
    [
      { verdict: "good", warm_nights: false, days: 7, on: null, min_c: null },
      "Good to plant out: no frost in the next 7 days.",
    ],
    [
      { verdict: "typical", warm_nights: true, days: 0, on: null, min_c: null },
      "From Apr 22, 2027, typically. Check the forecast for frost and cold nights.",
    ],
  ] satisfies [PlantingOut, string][])(
    "says whether to plant out now (%#)",
    async (check, line) => {
      signInAs(viewer);
      withHardening([hardeningWith(check)]);
      renderApp("/");

      expect(await screen.findByText(line)).toBeVisible();
    },
  );

  it("records the day it was planted out, and the bed it went to", async () => {
    signInAs(gardener);
    withHardening([
      hardeningWith({ verdict: "good", warm_nights: true, days: 7, on: null, min_c: null }),
    ]);
    let sent: unknown;
    server.use(
      http.get("*/api/v1/sites", () => HttpResponse.json([home])),
      http.put("*/api/v1/plants/7/sowing/planted-out", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ ...sowing, planted_out_on: todayIso() });
      }),
    );
    const { user } = renderApp("/");

    await user.click(await screen.findByRole("button", { name: "Planted out: Tomatoes" }));
    const dialog = await screen.findByRole("dialog", { name: "Tomatoes, planted out" });
    expect(await accessibilityProblems(dialog)).toEqual([]);
    const where = within(dialog).getByRole("combobox", { name: /Where outdoors/ });
    await user.click(where);
    const listbox = document.getElementById(where.getAttribute("aria-controls") ?? "");
    if (!listbox) throw new Error("The location dropdown didn't open");
    // Only places outdoors.
    expect(within(listbox).queryByRole("option", { name: /Windowsill/, hidden: true })).toBeNull();
    await user.click(within(listbox).getByRole("option", { name: /Vegetable bed/, hidden: true }));
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(sent).toEqual({ planted_out_on: todayIso(), location_id: 11 });
    });
  });

  it("says when it was planted out, on its page, and can take it back", async () => {
    signInAs(gardener);
    withPlant(montyPlant({ nickname: "Tomatoes" }));
    let sent: unknown;
    server.use(
      http.get("*/api/v1/plants/7/sowing", () =>
        HttpResponse.json({
          sowing: { ...sowing, planted_out_on: "2027-04-23" },
          from_seed: true,
          coming_up: null,
          hardening_off: null,
        }),
      ),
      http.put("*/api/v1/plants/7/sowing/planted-out", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(sowing);
      }),
    );
    const { user } = renderApp("/plants/7");

    expect(await screen.findByText("Planted out on Apr 23, 2027.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Not planted out yet" }));

    await waitFor(() => {
      expect(sent).toEqual({ planted_out_on: null, location_id: null });
    });
  });
});

describe("hardening off, on the plant's page", () => {
  it("can be taken back, and a seedling ready early planted out", async () => {
    signInAs(gardener);
    withPlant(montyPlant());
    let sent: unknown;
    server.use(
      http.get("*/api/v1/plants/7/sowing", () =>
        HttpResponse.json({
          from_seed: true,
          sowing: { ...sowing, hardening_from: "2027-03-20" },
          coming_up: null,
          seedling_light: null,
          hardening_off: item({ state: "hardening", day: 20 }),
        }),
      ),
      http.put("*/api/v1/plants/7/sowing/hardening-off", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(sowing);
      }),
    );
    const { user } = renderApp("/plants/7");

    expect(await screen.findByText("Hardening off")).toBeVisible();
    expect(screen.getByRole("button", { name: "Planted out: Tomatoes" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Not started yet" }));
    await waitFor(() => {
      expect(sent).toEqual({ hardening_from: null });
    });
  });
});
