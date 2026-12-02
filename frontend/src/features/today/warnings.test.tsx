import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { EarlyWarning } from "../../api/today";
import { montyPlant, withPlant } from "../../test/plant";
import { renderApp } from "../../test/render";
import { ada, server, signInAs } from "../../test/server";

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

function withWarnings(warnings: EarlyWarning[]) {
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

  it("opens the signs it's time to repot when linked to them", async () => {
    signInAs(ada);
    server.use(
      http.get("*/api/v1/plants/:plantId/sensors", () =>
        HttpResponse.json({ items: [], count: 0, plugin_on: false }),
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
