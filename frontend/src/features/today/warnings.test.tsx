import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { CareType } from "../../api/care";
import type { EarlyWarning, Task } from "../../api/today";
import { montyPlant, withPlant } from "../../test/plant";
import { renderApp } from "../../test/render";
import { ada, builtinCareTypes, server, signInAs } from "../../test/server";

function warning(kind: EarlyWarning["kind"], id: number, nickname: string, days?: number) {
  return {
    kind,
    plant: { id, nickname, cover_thumbnail_url: null, location: null },
    can_put_aside: kind === "drying_out" || kind === "still_here",
    days: days ?? null,
    on: null,
    temperature_c: null,
    limit_c: null,
  } satisfies EarlyWarning;
}

function withWarnings(warnings: EarlyWarning[], tasks: Task[] = []) {
  server.use(
    http.get("*/api/v1/today", () =>
      HttpResponse.json({
        sites: [],
        tasks,
        warnings,
        unscheduled_plants: 0,
        unscheduled_plant_id: null,
      }),
    ),
  );
}

describe("early warnings on Today", () => {
  it("says a plant keeps drying out, linking to when to repot", async () => {
    signInAs(ada);
    withWarnings([warning("drying_out", 7, "Monty")]);

    renderApp("/");

    const note = (await screen.findByText("Monty's soil was too dry the last 3 times."))
      .parentElement as HTMLElement;
    expect(within(note).getByText(/Sunfleck already waters it sooner/)).toBeVisible();
    expect(within(note).getByRole("link", { name: "When to repot?" })).toHaveAttribute(
      "href",
      "/plants/7#repotting",
    );
  });

  it("asks whether a plant is still there, with ways to answer", async () => {
    signInAs(ada);
    withWarnings([warning("still_here", 8, "Fern", 45)]);

    renderApp("/");

    const note = (await screen.findByText("Is Fern still with you?")).parentElement as HTMLElement;
    expect(within(note).getByText("Nothing has been logged for it in 45 days.")).toBeVisible();
    expect(within(note).getByRole("link", { name: "Log care" })).toHaveAttribute(
      "href",
      "/plants/8",
    );
    expect(within(note).getByRole("link", { name: "Change its status" })).toHaveAttribute(
      "href",
      "/plants/8/edit",
    );
  });

  it("puts today's care first, and folds several plants' warnings into one note", async () => {
    signInAs(ada);
    withWarnings(
      [
        warning("drying_out", 7, "Monty"),
        warning("drying_out", 8, "Fern"),
        warning("still_here", 9, "Aloe", 45),
      ],
      [
        {
          schedule_id: 1,
          plant: { id: 3, nickname: "Basil", cover_thumbnail_url: null, location: null },
          care_type: builtinCareTypes[0] as CareType,
          due_on: "2026-04-15",
          days_until: 0,
          mode: "fixed",
          interval_days: 7,
          snoozed_until: null,
          water_ml: null,
        },
      ],
    );
    const { user } = renderApp("/");

    const done = await screen.findByRole("button", { name: "Done: Water Basil" });
    const note = screen.getByText("2 plants keep drying out");
    expect(done.compareDocumentPosition(note)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.getByText("Monty and Fern")).toBeVisible();
    expect(screen.queryByText(/Monty's soil was too dry/)).not.toBeInTheDocument();
    // One plant's warning needs no folding.
    expect(screen.getByText("Is Aloe still with you?")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Show all 2" }));
    expect(screen.getByText("Monty's soil was too dry the last 3 times.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Not now, for Fern" })).toBeVisible();
  });

  it("doesn't repeat frost for a night with a note naming the plants", async () => {
    signInAs(ada);
    const cold = {
      ...warning("cold", 7, "Monty"),
      plant: {
        id: 7,
        nickname: "Monty",
        cover_thumbnail_url: null,
        location: { id: 1, name: "Balcony", kind: "outdoor", site_id: 1, site_name: "Home" },
      },
      on: "2026-04-16",
      temperature_c: -1,
      limit_c: 5,
    } satisfies EarlyWarning;
    server.use(
      http.get("*/api/v1/today", () =>
        HttpResponse.json({
          sites: [
            {
              site_id: 1,
              site_name: "Home",
              today: "2026-04-15",
              plugin_id: "weather_openmeteo",
              attribution: "Weather data by Open-Meteo.com",
              updated_at: "2026-04-15T10:00:00Z",
              temperature_c: 4,
              today_min_c: 0,
              today_max_c: 6,
              precipitation_mm: 0,
              weather_code: 0,
              alerts: [
                { kind: "frost", on: "2026-04-16", details: { min_c: -1 } },
                { kind: "frost", on: "2026-04-17", details: { min_c: -2 } },
              ],
            },
          ],
          tasks: [],
          warnings: [cold],
          unscheduled_plants: 0,
          unscheduled_plant_id: null,
        }),
      ),
    );

    renderApp("/");

    expect(await screen.findByRole("link", { name: "Monty" })).toBeVisible();
    expect(screen.getByText(/^Frost likely tomorrow night/)).toBeVisible();
    expect(screen.queryByText(/^Frost likely tonight/)).toBeNull();
  });

  it("puts a warning aside with Not now", async () => {
    signInAs(ada);
    let warnings = [warning("still_here", 8, "Fern", 45)];
    const sent: unknown[] = [];
    server.use(
      http.get("*/api/v1/today", () =>
        HttpResponse.json({
          sites: [],
          tasks: [],
          warnings,
          unscheduled_plants: 0,
          unscheduled_plant_id: null,
        }),
      ),
      http.post("*/api/v1/plants/:plantId/warnings/put-aside", async ({ request, params }) => {
        sent.push({ plant: params.plantId, ...((await request.json()) as object) });
        warnings = [];
        return new HttpResponse(null, { status: 204 });
      }),
    );

    const { user } = renderApp("/");

    await user.click(await screen.findByRole("button", { name: "Not now, for Fern" }));

    await waitFor(() => {
      expect(screen.queryByText("Is Fern still with you?")).not.toBeInTheDocument();
    });
    expect(sent).toEqual([{ plant: "8", kind: "still_here" }]);
  });

  it("groups plants outside that a day will be too cold or too hot for", async () => {
    signInAs(ada);
    const outside = (id: number, nickname: string) => ({
      id,
      nickname,
      cover_thumbnail_url: null,
      location: { id: 3, name: "Balcony", kind: "outdoor" as const, site_id: 1, site_name: "Home" },
    });
    const weather = (
      kind: "cold" | "hot",
      id: number,
      nickname: string,
      on: string,
      temperature: number,
      limit: number,
    ): EarlyWarning => ({
      ...warning(kind, id, nickname),
      plant: outside(id, nickname),
      on,
      temperature_c: temperature,
      limit_c: limit,
    });
    server.use(
      http.get("*/api/v1/today", () =>
        HttpResponse.json({
          sites: [
            {
              site_id: 1,
              site_name: "Home",
              today: "2026-04-15",
              plugin_id: "weather_openmeteo",
              attribution: "Weather data by Open-Meteo.com",
              updated_at: "2026-04-15T10:00:00Z",
              temperature_c: 13,
              today_min_c: 6,
              today_max_c: 15,
              precipitation_mm: 0,
              weather_code: 0,
              alerts: [],
            },
          ],
          tasks: [],
          warnings: [
            weather("cold", 1, "Basil", "2026-04-17", 9, 13),
            weather("cold", 2, "Lemon", "2026-04-17", 9, 10),
            weather("hot", 1, "Basil", "2026-04-17", 35, 32),
          ],
          unscheduled_plants: 0,
          unscheduled_plant_id: null,
        }),
      ),
    );

    renderApp("/");

    const cold = (await screen.findByText("Too cold tomorrow night for plants outside"))
      .parentElement as HTMLElement;
    const items = within(cold).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "Basil: a low of 9°C, and plants like it need 13°C or more.",
      "Lemon: a low of 9°C, and plants like it need 10°C or more.",
    ]);
    expect(within(cold).getByRole("link", { name: "Lemon" })).toHaveAttribute("href", "/plants/2");
    expect(within(cold).getByText(/Bring pots inside for the night/)).toBeVisible();
    expect(within(cold).queryByRole("button", { name: /Not now/ })).not.toBeInTheDocument();

    const hot = screen.getByText("Too hot on Friday for plants outside")
      .parentElement as HTMLElement;
    expect(within(hot).getByRole("listitem")).toHaveTextContent(
      "Basil: a high of 35°C, more than plants like it take (32°C).",
    );
    expect(within(hot).getByText(/Water them well early that morning/)).toBeVisible();
  });

  it("folds a long list of plants to the first three, so care stays near the top", async () => {
    signInAs(ada);
    withWarnings(
      ["Aloe", "Basil", "Croton", "Fern", "Mint"].map((nickname, index) => ({
        ...warning("cold", index + 1, nickname),
        on: "2026-04-16",
        temperature_c: index === 4 ? 6 : 7,
        limit_c: 10 + index,
      })),
    );

    const { user } = renderApp("/");

    // The coldest of them, when the plants are in different places.
    expect(await screen.findByText(/A low of 6°C is too cold for these 5 plants:/)).toBeVisible();
    expect(screen.getByRole("link", { name: "Croton" })).toHaveAttribute("href", "/plants/3");
    expect(screen.queryByRole("link", { name: "Fern" })).not.toBeInTheDocument();
    expect(screen.getByText(/Bring pots inside for the night/)).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Show all 5" }));

    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toContain(
      "Fern: a low of 7°C, and plants like it need 13°C or more.",
    );
    await user.click(screen.getByRole("button", { name: "Show fewer" }));
    expect(screen.queryByRole("link", { name: "Fern" })).not.toBeInTheDocument();
  });

  it("opens the signs it's time to repot when linked to them", async () => {
    signInAs(ada);
    server.use(
      http.get("*/api/v1/plants/:plantId/sensors", () =>
        HttpResponse.json({ items: [], count: 0, room: [], plugin_on: false }),
      ),
    );
    withPlant(montyPlant());

    renderApp("/plants/7#repotting");

    expect(await screen.findByRole("button", { name: "When to repot?" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });
});
