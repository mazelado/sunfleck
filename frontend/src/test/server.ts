import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import type { Me, Member } from "../api/accounts";
import type { CareType } from "../api/care";

/** A list as the API answers the lists that can be paged: `{ items, count }`. */
export function listOf<T>(items: T[]) {
  return { items, count: items.length };
}

/** The built-in care types, as the API returns them. */
export const builtinCareTypes: CareType[] = [
  ["water", "Water", "droplet", true],
  ["fertilize", "Fertilize", "flask", true],
  ["repot", "Repot", "bucket", true],
  ["prune", "Prune", "scissors", false],
  ["mist", "Mist", "spray", false],
  ["rotate", "Rotate", "rotate", false],
  ["clean_leaves", "Clean leaves", "sparkles", false],
  ["pest_check", "Check for pests", "bug", false],
].map(([key, name, icon, affects], index) => ({
  id: index + 1,
  key: key as string,
  name: name as string,
  icon: icon as string,
  is_builtin: true,
  affects_prediction: affects as boolean,
  counts_as_watering: key === "water",
}));

/** A fake backend for tests. By default: setup is done, nobody is signed in, no places, plants, or care. */
export const server = setupServer(
  http.get("*/api/v1/setup", () =>
    HttpResponse.json({ needs_setup: false, email_configured: true }),
  ),
  http.get("*/api/v1/me", () => notSignedIn()),
  http.get("*/api/v1/sites", () => HttpResponse.json([])),
  http.get("*/api/v1/wishlist", () => HttpResponse.json(listOf([]))),
  http.get("*/api/v1/plants/care-profiles", () => HttpResponse.json([])),
  http.get("*/api/v1/plants/by-location", () => HttpResponse.json([])),
  http.get("*/api/v1/seeds", () => HttpResponse.json(listOf([]))),
  http.get("*/api/v1/fertilizers", () => HttpResponse.json(listOf([]))),
  http.get("*/api/v1/plants/:plantId/harvests", () =>
    HttpResponse.json({
      items: [],
      this_year: { year: 2026, grams: null, pieces: null, bunches: null },
    }),
  ),
  // No milestones yet, unless a test says so.
  http.get("*/api/v1/milestones", () => HttpResponse.json(listOf([]))),
  http.get("*/api/v1/plants/:plantId/milestones", () => HttpResponse.json(listOf([]))),
  // Nothing its data shows yet, unless a test says so.
  http.get("*/api/v1/plants/:plantId/findings", () =>
    HttpResponse.json({ findings: [], soil_answers: 0 }),
  ),
  http.get("*/api/v1/household/worth-a-look", () => HttpResponse.json(listOf([]))),
  // Never in flower, unless a test says so.
  http.get("*/api/v1/plants/:plantId/flowerings", () => HttpResponse.json(listOf([]))),
  // Nothing to look back on yet, unless a test says so.
  http.get("*/api/v1/household/report", () =>
    HttpResponse.json({
      today: "2026-04-15",
      ready: false,
      months: [],
      best: [],
      worst: [],
      trouble: { items: [], count: 0 },
      plants: { years: [], unknown_given_away: 0, unknown_lost: 0 },
      usage: { water: [], fertilizers: [] },
    }),
  ),
  // Going away: no plants, unless a test says so.
  http.get("*/api/v1/household/away", ({ request }) => {
    const query = new URL(request.url).searchParams;
    const lastDay = query.get("last_day") ?? "2026-04-26";
    const back = new Date(`${lastDay}T12:00:00Z`);
    back.setUTCDate(back.getUTCDate() + 1);
    return HttpResponse.json({
      first_day: query.get("first_day"),
      last_day: lastDay,
      last_day_home: query.get("first_day"),
      back_on: back.toISOString().slice(0, 10),
      plants: [],
    });
  }),
  // No year of watering to show, unless a test says so.
  http.get("*/api/v1/care-schedules/:id/year", () =>
    HttpResponse.json({ months: [], usage: { water: [], fertilizers: [] } }),
  ),
  // Nothing to start now, unless a test says so.
  http.get("*/api/v1/calendar/start-now", () =>
    HttpResponse.json({
      site_id: 1,
      site_name: "Home",
      frost: "known",
      today: "2027-02-20",
      items: [],
      count: 0,
    }),
  ),
  // A species' dates at the household's places: none, unless a test says so.
  http.get("*/api/v1/species/:taxonId/sowing-dates", () =>
    HttpResponse.json({ items: [], count: 0 }),
  ),
  // No seedlings to harden off, unless a test says so.
  http.get("*/api/v1/hardening-off", () => HttpResponse.json({ items: [], count: 0 })),
  // Not known to be grown from seed, unless a test says so.
  http.get("*/api/v1/plants/:plantId/sowing", () =>
    HttpResponse.json({ sowing: null, from_seed: false }),
  ),
  // Only its humidity estimate is read from here; the rest comes with the sites.
  http.get("*/api/v1/locations/:id", () => HttpResponse.json({ humidity_estimate: null })),
  // No plugin that reads sensors is on, so a room's page has no Sensors card.
  http.get("*/api/v1/locations/:id/sensors", () =>
    HttpResponse.json({ items: [], count: 0, plugin_on: false }),
  ),
  // The plant page's label asks for the public address: none set, unless a test says so.
  http.get("*/api/v1/about", () =>
    HttpResponse.json({
      version: "0.8.0",
      release_name: "Hibiscus",
      care_dataset: null,
      source_url: "https://github.com/mazelado/sunfleck",
      release_notes_url: "https://github.com/mazelado/sunfleck/releases/tag/v0.8.0",
      public_url: null,
    }),
  ),
  // Nothing known about the light, unless a test says otherwise.
  http.get("*/api/v1/plants/:id/light", () => HttpResponse.json(null)),
  http.get("*/api/v1/locations/:id/light", () => HttpResponse.json([])),
  http.get("*/api/v1/plants", () => HttpResponse.json({ items: [], count: 0 })),
  http.get("*/api/v1/care-types", () => HttpResponse.json(builtinCareTypes)),
  http.get("*/api/v1/care-profiles", () => HttpResponse.json([])),
  http.get("*/api/v1/today", () =>
    HttpResponse.json({
      sites: [],
      tasks: [],
      warnings: [],
      unscheduled_plants: 0,
      unscheduled_plant_id: null,
    }),
  ),
  http.get("*/api/v1/import", () => HttpResponse.json({ allowed: true })),
  http.get("*/api/v1/identify", () => HttpResponse.json({ available: false })),
  http.get("*/api/v1/care-profile-suggestions", () => HttpResponse.json({ available: false })),
  http.get("*/api/v1/plants/:plantId/conversations", () => HttpResponse.json(listOf([]))),
  http.get("*/api/v1/notifications", () =>
    HttpResponse.json({
      preferences: { digest_time: "08:00:00", reminder_time: null, timezone: "Europe/Amsterdam" },
      channels: [],
    }),
  ),
  http.get("*/api/v1/notifications/preview", () => HttpResponse.json({ message: null })),
  http.get("*/api/v1/notifications/calendar", () =>
    HttpResponse.json({ active: false, created_at: null, last_read_at: null }),
  ),
  http.get("*/api/v1/plants/:plantId/schedules", () => HttpResponse.json([])),
  http.get("*/api/v1/plants/:plantId/routine-suggestion", () => HttpResponse.json([])),
  // No plugin that reads sensors is on, so the plant page has no Sensors card.
  http.get("*/api/v1/plants/:plantId/sensors", () =>
    HttpResponse.json({ items: [], count: 0, room: [], plugin_on: false }),
  ),
  http.get("*/api/v1/plants/:plantId/timeline", () =>
    HttpResponse.json({ items: [], next_cursor: null }),
  ),
  http.get("*/api/v1/household/sitter-links", () => HttpResponse.json(listOf([]))),
);

function notSignedIn() {
  return HttpResponse.json(
    { error: { code: "not_authenticated", message: "Please sign in.", details: {} } },
    { status: 401 },
  );
}

export function apiError(status: number, code: string, details: Record<string, unknown> = {}) {
  return HttpResponse.json({ error: { code, message: code, details } }, { status });
}

export const ada: Me = {
  id: 1,
  email: "ada@example.com",
  display_name: "Ada",
  avatar_url: null,
  avatar_source_url: null,
  avatar_crop: null,
  locale: "en",
  unit_system: "metric",
  milestones: true,
  household: {
    id: 1,
    name: "Fern Gully",
    garden: true,
    collection: true,
    learn_water_amounts: true,
  },
  role: "admin",
};

export const basil: Member = {
  id: 2,
  user_id: 2,
  email: "basil@example.com",
  display_name: "Basil",
  avatar_url: null,
  role: "gardener",
};

/** Make the fake backend treat requests as coming from `me`. */
export function signInAs(me: Me) {
  server.use(http.get("*/api/v1/me", () => HttpResponse.json(me)));
}
