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
      HttpResponse.json({ items: [], count: 0, room: [], plugin_on: false }),
    ),
  );
}

async function card() {
  const title = await screen.findByRole("heading", { name: "What Sunfleck noticed" });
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
          still_true: true,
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
        {
          code: "drying_out",
          good: false,
          still_true: true,
          details: { pot_diameter_cm: 14, pot_material: null },
        },
        {
          code: "watering_point",
          good: true,
          still_true: true,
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

  it("puts light in the Light card, once, with its buttons", async () => {
    signInAs(gardener);
    withFindings({
      soil_answers: 8,
      findings: [
        {
          code: "low_light",
          good: false,
          still_true: true,
          details: { dli: 2.8, limit: 3.3, location: "Living room" },
          tried: { on: "2026-04-01", note: "closer", repotted: false, before: null, since: null },
        },
      ],
    });
    server.use(
      http.get("*/api/v1/plants/7/light", () =>
        HttpResponse.json({
          current_season: "winter",
          seasons: [{ season: "winter", dli: 2.8, ideal: 5.5, verdict: "a_bit_low" }],
          sources: [],
        }),
      ),
    );
    renderApp("/plants/7");

    const light = (await screen.findByRole("heading", { name: "Light" })).closest<HTMLElement>(
      ".mantine-Paper-root",
    );
    if (!light) throw new Error("no card");
    const here = within(light);
    expect(await here.findByText("A little too dark here for Monty now.")).toBeVisible();
    expect(await here.findByText(/^You tried this on .*: closer$/)).toBeVisible();
    expect(here.getByRole("button", { name: "I tried this: Too little light" })).toBeVisible();
    expect(here.getByRole("button", { name: "Put aside: Too little light" })).toBeVisible();
    // Nothing else to say: no second card, least of all one saying there's nothing to change.
    expect(screen.queryByRole("heading", { name: "What Sunfleck noticed" })).toBeNull();
    expect(await accessibilityProblems(light)).toEqual([]);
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
          still_true: true,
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
      findings: [
        {
          code: "not_fed",
          good: false,
          still_true: true,
          details: { days: 60, suggested_days: 14 },
        },
      ],
    });

    renderApp("/plants/7");

    expect(await screen.findByRole("heading", { name: "Monty" })).toBeVisible();
    expect(screen.queryByText("What Sunfleck noticed")).not.toBeInTheDocument();
  });

  it("leaves out a finding this version doesn't know", async () => {
    signInAs(gardener);
    withFindings({
      soil_answers: 8,
      findings: [
        { code: "something_new", good: false, still_true: true, details: {} },
        {
          code: "not_fed",
          good: false,
          still_true: true,
          details: { days: 60, suggested_days: 14 },
        },
      ],
    });

    renderApp("/plants/7");

    const here = within(await card());
    expect(here.getByText("Not fed lately")).toBeVisible();
    expect(here.queryByText(/something_new/)).not.toBeInTheDocument();
  });

  it("notes what was tried, and shows the soil answers before and since", async () => {
    signInAs(gardener);
    const finding = {
      code: "drying_out",
      good: false,
      still_true: true,
      details: { pot_diameter_cm: null, pot_material: null },
    };
    let findings: Findings = { soil_answers: 8, findings: [finding] };
    let sent: unknown = null;
    withFindings(findings);
    server.use(
      http.get("*/api/v1/plants/7/findings", () => HttpResponse.json(findings)),
      http.post("*/api/v1/plants/7/findings/respond", async ({ request }) => {
        sent = await request.json();
        findings = {
          soil_answers: 8,
          findings: [
            {
              ...finding,
              tried: {
                on: "2026-04-15",
                note: "Bigger saucer",
                repotted: false,
                before: { too_dry: 3, just_right: 0, still_wet: 0 },
                since: { too_dry: 0, just_right: 0, still_wet: 0 },
              },
            },
          ],
        };
        return HttpResponse.json(findings);
      }),
    );
    const { user } = renderApp("/plants/7");

    const here = within(await card());
    await user.click(here.getByRole("button", { name: "I tried this: Keeps drying out" }));
    expect(here.getByRole("textbox")).toHaveFocus();
    await user.click(here.getByRole("button", { name: "Cancel" }));
    const tried = here.getByRole("button", { name: /^I tried this/ });
    expect(tried).toHaveFocus();
    await user.click(tried);
    await user.type(
      here.getByLabelText("What did you try for “Keeps drying out”? (optional)"),
      "Bigger saucer",
    );
    await user.click(here.getByRole("button", { name: "Save" }));

    expect(await here.findByText("You tried this on Apr 15, 2026: Bigger saucer")).toBeVisible();
    expect(sent).toEqual({ code: "drying_out", kind: "tried", note: "Bigger saucer" });
    expect(here.getByText("Soil answers since: none yet. Before: 3 too dry.")).toBeVisible();
    expect(await accessibilityProblems(await card())).toEqual([]);
  });

  it("puts a finding aside", async () => {
    signInAs(gardener);
    let findings: Findings = {
      soil_answers: 8,
      findings: [
        {
          code: "not_fed",
          good: false,
          still_true: true,
          details: { days: 60, suggested_days: 14 },
        },
      ],
    };
    const before = findings;
    withFindings(findings);
    server.use(
      http.get("*/api/v1/plants/7/findings", () => HttpResponse.json(findings)),
      http.post("*/api/v1/plants/7/findings/respond", () => {
        findings = { soil_answers: 8, findings: [] };
        return HttpResponse.json(findings);
      }),
      http.post("*/api/v1/plants/7/findings/bring-back", () => {
        findings = before;
        return HttpResponse.json(findings);
      }),
    );
    const { user } = renderApp("/plants/7");

    const here = within(await card());
    await user.click(here.getByRole("button", { name: "Put aside: Not fed lately" }));

    expect(await here.findByText(/^Nothing to change\./)).toBeVisible();
    expect(here.queryByText("Not fed lately")).not.toBeInTheDocument();

    expect(await screen.findByText(/^“Not fed lately” is put aside for 30 days\./)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(await here.findByText("Not fed lately")).toBeVisible();
  });

  it("says when what was tried worked", async () => {
    signInAs(gardener);
    withFindings({
      soil_answers: 8,
      findings: [
        {
          code: "drying_out",
          good: false,
          still_true: false,
          details: {},
          tried: {
            on: "2026-03-20",
            note: "",
            repotted: true,
            before: { too_dry: 3, just_right: 0, still_wet: 0 },
            since: { too_dry: 0, just_right: 2, still_wet: 1 },
          },
        },
      ],
    });

    renderApp("/plants/7");

    const here = within(await card());
    expect(here.getByText("No longer showing: Keeps drying out")).toBeVisible();
    expect(here.getByText("You repotted it on Mar 20, 2026.")).toBeVisible();
    expect(
      here.getByText("Soil answers since: 2 just right, 1 still wet. Before: 3 too dry."),
    ).toBeVisible();
    expect(here.queryByRole("button", { name: /^Put aside/ })).not.toBeInTheDocument();
  });
});
