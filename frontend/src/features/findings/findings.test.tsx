import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { Me } from "../../api/accounts";
import type { Findings } from "../../api/findings";
import { accessibilityProblems } from "../../test/axe";
import { montyPlant, withPlant } from "../../test/plant";
import { renderApp } from "../../test/render";
import { ada, server, signInAs } from "../../test/server";

const gardener: Me = { ...ada, role: "gardener" };

function withFindings(body: Findings) {
  withPlant(montyPlant());
  server.use(
    http.get("*/api/v1/plants/7/findings", () => HttpResponse.json(body)),
    http.get("*/api/v1/plants/:plantId/sensors", () =>
      HttpResponse.json({ items: [], count: 0, plugin_on: false }),
    ),
  );
}

async function card() {
  const title = await screen.findByRole("heading", { name: "What its data shows" });
  const found = title.closest<HTMLElement>(".mantine-Paper-root");
  if (!found) throw new Error("no card");
  return found;
}

describe("what its data shows", () => {
  it("says when timing can't fix it, what to try, and the numbers when asked", async () => {
    signInAs(gardener);
    withFindings({
      soil_answers: 8,
      findings: [
        {
          code: "at_limit",
          good: false,
          details: { answer: "too_dry", count: 4, of: 5, limit: 0.6 },
        },
      ],
    });
    const { user } = renderApp("/plants/7");

    const here = within(await card());
    expect(here.getByText("Timing can't fix this")).toBeVisible();
    expect(
      here.getByText(
        "Monty's soil was too dry 4 of the last 5 times, and Sunfleck already waters it as " +
          "often as it will.",
      ),
    ).toBeVisible();
    expect(here.getByText(/^Something besides timing is going on\./)).toBeVisible();
    expect(here.getByRole("link", { name: "Open the symptom guide" })).toHaveAttribute(
      "href",
      "/plants/7/symptoms",
    );
    expect(here.queryByText(/It's at ×0\.6/)).not.toBeInTheDocument();

    await user.click(here.getByRole("button", { name: "Show the numbers" }));

    expect(here.getByText(/It's at ×0\.6, as far as it goes\./)).toBeVisible();
    expect(here.getByText(/^Shown when at least 4 of the last 5 soil answers/)).toBeVisible();
    expect(await accessibilityProblems(await card())).toEqual([]);
  });

  it("puts good news last, and words the pot in the household's units", async () => {
    signInAs(gardener);
    withFindings({
      soil_answers: 6,
      findings: [
        { code: "drying_out", good: false, details: { pot_diameter_cm: 14, pot_material: null } },
        {
          code: "watering_point",
          good: true,
          details: { value: 32, answers: 6, sensor: "Monty's soil" },
        },
      ],
    });

    renderApp("/plants/7");

    const here = within(await card());
    expect(here.getByText(/It may have outgrown its 14 cm pot\./)).toBeVisible();
    expect(here.getByText("Water when Monty's soil reads below 32%.")).toBeVisible();
    const titles = here.getAllByText(/^(Keeps drying out|Its sensor knows when to water)$/);
    expect(titles.map((title) => title.textContent)).toEqual([
      "Keeps drying out",
      "Its sensor knows when to water",
    ]);
  });

  it("tells nothing to change from not enough answers yet", async () => {
    signInAs(gardener);
    withFindings({ soil_answers: 2, findings: [] });

    renderApp("/plants/7");

    expect(
      await within(await card()).findByText(
        "Sunfleck needs a few more soil answers to say anything about this plant.",
      ),
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: "Show the numbers" })).not.toBeInTheDocument();
  });

  it("says when there's nothing to change", async () => {
    signInAs(gardener);
    withFindings({ soil_answers: 9, findings: [] });

    renderApp("/plants/7");

    expect(
      await within(await card()).findByText(
        "Nothing to change. Its soil answers are mostly just right.",
      ),
    ).toBeVisible();
  });

  it("matches watering to the routine from the card", async () => {
    signInAs(gardener);
    let findings: Findings = {
      soil_answers: 0,
      findings: [
        {
          code: "routine",
          good: false,
          details: { schedule_id: 1, schedule_days: 6, your_days: 9 },
        },
      ],
    };
    withFindings(findings);
    let matched = false;
    server.use(
      http.get("*/api/v1/plants/7/findings", () => HttpResponse.json(findings)),
      http.post("*/api/v1/care-schedules/1/routine", () => {
        matched = true;
        findings = { soil_answers: 0, findings: [] };
        return HttpResponse.json({});
      }),
    );
    const { user } = renderApp("/plants/7");

    const here = within(await card());
    expect(
      here.getByText(
        "You've been watering about every 9 days, but the schedule says every 6. Match the " +
          "schedule to your routine?",
      ),
    ).toBeVisible();
    await user.click(here.getByRole("button", { name: "Water every 9 days" }));

    await waitFor(() => {
      expect(matched).toBe(true);
    });
    expect(await here.findByText(/^Sunfleck needs a few more soil answers/)).toBeVisible();
  });

  it("isn't shown to viewers, who can't act on it", async () => {
    signInAs({ ...ada, role: "viewer" });
    withFindings({
      soil_answers: 8,
      findings: [{ code: "not_fed", good: false, details: { days: 60, suggested_days: 14 } }],
    });

    renderApp("/plants/7");

    expect(await screen.findByRole("heading", { name: "Monty" })).toBeVisible();
    expect(screen.queryByText("What its data shows")).not.toBeInTheDocument();
  });

  it("leaves out a finding this version doesn't know", async () => {
    signInAs(gardener);
    withFindings({
      soil_answers: 8,
      findings: [
        { code: "something_new", good: false, details: {} },
        { code: "not_fed", good: false, details: { days: 60, suggested_days: 14 } },
      ],
    });

    renderApp("/plants/7");

    const here = within(await card());
    expect(here.getByText("Not fed lately")).toBeVisible();
    expect(here.queryByText(/something_new/)).not.toBeInTheDocument();
  });
});
