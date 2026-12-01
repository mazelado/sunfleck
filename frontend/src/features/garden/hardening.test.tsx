import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { Me } from "../../api/accounts";
import type { HardeningOff, Sowing } from "../../api/garden";
import { montyPlant, withPlant } from "../../test/plant";
import { renderApp } from "../../test/render";
import { ada, server, signInAs } from "../../test/server";
import { todayIso } from "./dates";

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
