import { todayIso } from "../../lib/dates";
import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import { accessibilityProblems } from "../../test/axe";
import { montyPlant, withPlant } from "../../test/plant";
import { renderApp } from "../../test/render";
import { ada, listOf, server, signInAs } from "../../test/server";
import { addDays } from "../today/grouping";

// Leaflet can't draw maps in the test environment.
vi.mock("../places/MapPicker", () => ({ default: () => null }));

const pages: [string, string, string][] = [
  ["First-run flow", "/welcome", "What do you grow?"],
  ["Today", "/", "Today"],
  ["Plants", "/plants", "Plants"],
  ["Seeds", "/plants/seeds", "Seeds"],
  ["Wishlist", "/plants/wishlist", "Wishlist"],
  ["New plant", "/plants/new", "New plant"],
  ["Places", "/places", "Places"],
  ["Looking back", "/plants/looking-back", "Looking back"],
  ["Going away", "/away", "Going away"],
  ["Not sent", "/care/not-sent", "Not sent"],
  ["Care guide", "/guide", "Care guide"],
  ["Glossary", "/guide/glossary", "Glossary"],
  ["Profile", "/settings/profile", "Profile"],
  ["Household", "/settings/household", "Household"],
  ["Fertilizers", "/settings/fertilizers", "Fertilizers"],
  ["Notifications", "/settings/notifications", "Notifications"],
  ["Plugins", "/settings/plugins", "Plugins"],
  ["Export and import", "/settings/data", "Export and import"],
];

describe("accessibility", () => {
  it.each(pages)("%s has no problems axe can find", async (_, path, heading) => {
    signInAs(ada);
    server.use(
      http.get("*/api/v1/household/members", () => HttpResponse.json([])),
      http.get("*/api/v1/household/invitations", () => HttpResponse.json([])),
      http.get("*/api/v1/plugins", () => HttpResponse.json({ plugins: [], problems: [] })),
      http.get("*/api/v1/wishlist", () => HttpResponse.json(listOf([]))),
    );
    renderApp(path);
    await screen.findByRole("heading", { level: 1, name: heading });

    expect(await accessibilityProblems()).toEqual([]);
  });

  it("the symptom guide, with a ranking, has no problems axe can find", async () => {
    signInAs(ada);
    withPlant(montyPlant());
    server.use(
      http.get("*/api/v1/plants/7/symptoms", () =>
        HttpResponse.json({
          symptoms: ["yellow_lower_leaves", "brown_tips"],
          ranking: {
            symptom: "yellow_lower_leaves",
            most_likely: "too_much_water",
            causes: [
              {
                key: "too_much_water",
                signals: [{ code: "soil_still_wet", details: { count: 2, of: 3 } }],
              },
              { key: "old_leaves", signals: [] },
            ],
            unchecked: ["low_light"],
          },
        }),
      ),
    );
    renderApp("/plants/7/symptoms?symptom=yellow_lower_leaves");
    await screen.findByRole("heading", { level: 2, name: "Most likely for Monty" });

    expect(await accessibilityProblems()).toEqual([]);
  });

  it("looking back at a plant that died has no problems axe can find", async () => {
    signInAs(ada);
    withPlant(montyPlant({ status: "deceased", status_since: "2026-04-10" }));
    server.use(
      http.get("*/api/v1/plants/7/looking-back", () =>
        HttpResponse.json({
          arrived_on: "2025-09-01",
          died_on: "2026-04-10",
          watering: { days: 183, waterings: 40, every_days: 3, suggested_days: 9 },
          soil: { too_dry: 0, just_right: 1, still_wet: 5 },
          light: { dli: 2, ideal: 10 },
          last_care: null,
        }),
      ),
    );
    renderApp("/plants/7/looking-back");
    await screen.findByRole("heading", { level: 1, name: "Looking back at Monty" });

    expect(await accessibilityProblems()).toEqual([]);
  });

  it("a plant's page, with its sensors, has no problems axe can find", async () => {
    signInAs(ada);
    withPlant(montyPlant());
    const today = todayIso();
    server.use(
      http.get("*/api/v1/plants/7/sensors", () =>
        HttpResponse.json({
          items: [
            {
              kind: "soil_moisture",
              plugin_id: "homeassistant",
              sensor_id: "sensor.monstera_moisture",
              name: "Monstera moisture",
              value: 42,
              measured_at: new Date().toISOString(),
            },
          ],
          count: 1,
          room: [],
          plugin_on: true,
        }),
      ),
      http.get("*/api/v1/plants/7/sensors/soil_moisture/days", () =>
        HttpResponse.json(
          listOf(
            [0, 1, 3].map((ago) => ({
              date: addDays(today, -ago),
              low: 30,
              high: 60,
              mean: 45,
              last: 45,
              count: 96,
            })),
          ),
        ),
      ),
    );
    renderApp("/plants/7");
    await screen.findByRole("heading", { level: 1, name: "Monty" });
    await screen.findByRole("table", { name: "Soil moisture, day by day" });

    expect(await accessibilityProblems()).toEqual([]);
  });

  it("a part of the app that's turned off has no problems axe can find", async () => {
    signInAs({
      ...ada,
      household: {
        id: 1,
        name: "Fern Gully",
        garden: false,
        collection: false,
        learn_water_amounts: true,
      },
    });
    renderApp("/plants/seeds");
    await screen.findByRole("heading", { level: 1, name: "Garden" });

    expect(await accessibilityProblems()).toEqual([]);
  });

  it("the sign-in page has no problems axe can find", async () => {
    renderApp("/sign-in");
    await screen.findByRole("heading", { level: 1, name: "Sign in" });

    expect(await accessibilityProblems()).toEqual([]);
  });

  it("a plant's page, with what its data shows, has no problems axe can find", async () => {
    signInAs(ada);
    withPlant(montyPlant());
    const answers = { too_dry: 3, just_right: 0, still_wet: 0 };
    server.use(
      http.get("*/api/v1/plants/7/findings", () =>
        HttpResponse.json({
          soil_answers: 8,
          findings: [
            {
              code: "at_limit",
              good: false,
              still_true: true,
              details: { answer: "too_dry", count: 4, of: 5, limit: 0.6 },
              tried: {
                on: "2026-04-01",
                note: "",
                repotted: false,
                before: answers,
                since: answers,
              },
            },
            {
              code: "not_fed",
              good: false,
              still_true: true,
              details: { days: 60, suggested_days: 14 },
            },
            {
              code: "drying_out",
              good: false,
              still_true: false,
              details: {},
              tried: {
                on: "2026-03-20",
                note: "",
                repotted: true,
                before: answers,
                since: answers,
              },
            },
          ],
        }),
      ),
    );
    renderApp("/plants/7");
    await screen.findByText("No longer showing: Keeps drying out");

    expect(await accessibilityProblems()).toEqual([]);
  });

  it("looking back, with plants worth a look, has no problems axe can find", async () => {
    signInAs(ada);
    server.use(
      http.get("*/api/v1/household/worth-a-look", () =>
        HttpResponse.json(
          listOf([
            { plant_id: 7, nickname: "Monty", findings: ["drying_out", "not_fed"] },
            { plant_id: 8, nickname: "Fern", findings: ["low_light"] },
          ]),
        ),
      ),
    );
    renderApp("/plants/looking-back");
    await screen.findByRole("link", { name: /Fern/ });

    expect(await accessibilityProblems()).toEqual([]);
  });
});
