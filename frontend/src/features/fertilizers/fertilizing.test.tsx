import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { Me } from "../../api/accounts";
import type { CareEvent, TimelineItem } from "../../api/care";
import type { Fertilizer } from "../../api/fertilizers";
import { montyPlant, withPlant } from "../../test/plant";
import { renderApp } from "../../test/render";
import { ada, builtinCareTypes, listOf, server, signInAs } from "../../test/server";

const gardener: Me = { ...ada, role: "gardener" };
function builtin(key: string) {
  const type = builtinCareTypes.find((each) => each.key === key);
  if (!type) throw new Error(`No built-in care type ${key}`);
  return type;
}
const fertilize = builtin("fertilize");

const feed: Fertilizer = {
  id: 3,
  name: "Tomato feed",
  form: "liquid",
  nitrogen: 4,
  phosphorus: 1.5,
  potassium: 8,
  dose_amount: 20,
  dose_unit: "ml",
  dose_water_litres: 4.5,
  lasts_weeks: null,
  notes: "",
  bottle: null,
};
const granules: Fertilizer = {
  ...feed,
  id: 4,
  name: "Granules",
  form: "slow_release",
  dose_amount: null,
  dose_unit: null,
  dose_water_litres: null,
  lasts_weeks: 12,
};

function fertilized(overrides: Partial<CareEvent> = {}): CareEvent {
  return {
    id: 30,
    plant_id: 7,
    care_type: fertilize,
    performed_at: "2026-04-15T10:00:00Z",
    performed_by: null,
    sitter_name: "",
    notes: "",
    feedback: null,
    amount_ml: null,
    fertilizer: { id: feed.id, name: feed.name },
    strength: "half",
    skipped: false,
    estimated: false,
    ...overrides,
  };
}

function setUp(fertilizers: Fertilizer[], timeline: TimelineItem[] = []) {
  signInAs(gardener);
  withPlant(montyPlant());
  let logged: Record<string, unknown> = {};
  server.use(
    http.get("*/api/v1/plants/7/timeline", () =>
      HttpResponse.json({ items: timeline, next_cursor: null }),
    ),
    http.get("*/api/v1/fertilizers", () => HttpResponse.json(listOf(fertilizers))),
    http.get("*/api/v1/plants/7/last-fertilizing", () =>
      HttpResponse.json({ fertilizer: feed, strength: "half" }),
    ),
    http.post("*/api/v1/plants/7/care-events", async ({ request }) => {
      logged = (await request.json()) as Record<string, unknown>;
      return HttpResponse.json(fertilized(), { status: 201 });
    }),
  );
  return () => logged;
}

async function openFertilizing(user: ReturnType<typeof renderApp>["user"]) {
  await user.click(await screen.findByRole("button", { name: "Add earlier care" }));
  const dialog = await screen.findByRole("dialog", { name: "Log care" });
  await user.click(within(dialog).getByRole("combobox", { name: "What did you do?" }));
  await user.click(await screen.findByRole("option", { name: "Fertilize" }));
  return dialog;
}

describe("logging fertilizing", () => {
  it("starts from what was used last time, and says how much to mix", async () => {
    const logged = setUp([feed, granules]);
    const { user } = renderApp("/plants/7");

    const dialog = await openFertilizing(user);

    expect(
      await within(dialog).findByText("Half strength: 10 ml in 4.5 litres of water"),
    ).toBeVisible();
    // The selects show their labels once they've caught up with the chosen values.
    await waitFor(() => {
      expect(within(dialog).getByRole("combobox", { name: /Fertilizer used/ })).toHaveValue(
        "Tomato feed",
      );
    });
    expect(within(dialog).getByRole("combobox", { name: /Strength/ })).toHaveValue("Half strength");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(logged()).toMatchObject({
      care_type_id: fertilize.id,
      fertilizer_id: feed.id,
      strength: "half",
    });
  });

  it("asks how much water it was mixed with, for a liquid fertilizer only", async () => {
    const logged = setUp([feed, granules]);
    const { user } = renderApp("/plants/7");

    const dialog = await openFertilizing(user);
    await within(dialog).findByText("Half strength: 10 ml in 4.5 litres of water");
    await user.type(
      within(dialog).getByRole("textbox", { name: /^How much water did you mix it with\?/ }),
      "1.5",
    );
    await user.selectOptions(within(dialog).getByRole("combobox", { name: "Unit" }), "litres");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(logged()).toMatchObject({ fertilizer_id: feed.id, amount_ml: 1500 });

    const again = await openFertilizing(user);
    await within(again).findByText("Half strength: 10 ml in 4.5 litres of water");
    await user.click(within(again).getByRole("combobox", { name: /Fertilizer used/ }));
    await user.click(await screen.findByRole("option", { name: "Granules" }));
    expect(
      within(again).queryByRole("textbox", { name: /^How much water did you mix it with/ }),
    ).not.toBeInTheDocument();
  });

  it("has no strength for a slow-release fertilizer", async () => {
    const logged = setUp([feed, granules]);
    const { user } = renderApp("/plants/7");

    const dialog = await openFertilizing(user);
    await within(dialog).findByText("Half strength: 10 ml in 4.5 litres of water");
    await user.click(within(dialog).getByRole("combobox", { name: /Fertilizer used/ }));
    await user.click(await screen.findByRole("option", { name: "Granules" }));

    expect(within(dialog).queryByRole("combobox", { name: /Strength/ })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(logged()).toMatchObject({ fertilizer_id: granules.id, strength: null });
  });

  it("starts from the care profile's strength when none was used before", async () => {
    setUp([feed]);
    server.use(
      http.get("*/api/v1/plants/7/last-fertilizing", () =>
        HttpResponse.json({ fertilizer: null, strength: null }),
      ),
      http.get("*/api/v1/plants/7/schedules", () =>
        HttpResponse.json([
          {
            id: 2,
            plant_id: 7,
            care_type: fertilize,
            mode: "predicted",
            fixed_interval_days: null,
            origin: "suggested",
            enabled: true,
            started_on: "2026-04-01",
            snoozed_until: null,
            due_on: "2026-05-01",
            routine_suggestion: null,
            routine_since: null,
            interval_days: 30,
            next_due: "2026-05-01",
            factors: [
              { code: "fertilize_interval", multiplier: 1, details: { days: 30 } },
              { code: "fertilize_strength", multiplier: 1, details: { strength: "half" } },
            ],
          },
        ]),
      ),
    );
    const { user } = renderApp("/plants/7");

    const dialog = await openFertilizing(user);

    await waitFor(() => {
      expect(within(dialog).getByRole("combobox", { name: /Strength/ })).toHaveValue(
        "Half strength",
      );
    });
    expect(within(dialog).getByRole("combobox", { name: /Fertilizer used/ })).toHaveValue("");
  });

  it("asks nothing in a household without fertilizers", async () => {
    const logged = setUp([]);
    const { user } = renderApp("/plants/7");

    const dialog = await openFertilizing(user);

    expect(within(dialog).queryByText(/Fertilizer used/)).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    // Left out, so the server keeps to what it knows.
    expect(logged()).not.toHaveProperty("fertilizer_id");
    expect(logged()).not.toHaveProperty("strength");
  });

  it("shows what was used in the timeline", async () => {
    const event = fertilized();
    setUp([feed], [{ kind: "care", at: event.performed_at, care_event: event, photo: null }]);
    renderApp("/plants/7");

    expect(await screen.findByText("Tomato feed, half strength")).toBeVisible();
  });
});
