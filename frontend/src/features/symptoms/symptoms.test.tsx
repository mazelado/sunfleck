import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { SymptomGuide } from "../../api/symptoms";
import { montyPlant, withPlant } from "../../test/plant";
import { renderApp } from "../../test/render";
import { ada, apiError, server, signInAs } from "../../test/server";

const SYMPTOMS = ["yellow_lower_leaves", "brown_tips", "leggy"];

const yellow: SymptomGuide = {
  symptoms: SYMPTOMS,
  ranking: {
    symptom: "yellow_lower_leaves",
    most_likely: "too_much_water",
    causes: [
      {
        key: "too_much_water",
        signals: [
          { code: "soil_still_wet", details: { count: 3, of: 3 } },
          { code: "watered_often", details: { every_days: 3, suggested_days: 9 } },
        ],
      },
      { key: "settling_in", signals: [] },
      { key: "old_leaves", signals: [] },
    ],
    unchecked: ["not_fed", "low_light"],
  },
};

function withGuide() {
  const asked: (string | null)[] = [];
  server.use(
    http.get("*/api/v1/plants/7/symptoms", ({ request }) => {
      const symptom = new URL(request.url).searchParams.get("symptom");
      asked.push(symptom);
      if (symptom === "yellow_lower_leaves") return HttpResponse.json(yellow);
      if (symptom === "brown_tips") {
        return HttpResponse.json({
          symptoms: SYMPTOMS,
          ranking: {
            symptom: "brown_tips",
            most_likely: null,
            causes: [
              { key: "dry_air", signals: [] },
              { key: "too_little_water", signals: [] },
            ],
            unchecked: [],
          },
        } satisfies SymptomGuide);
      }
      return HttpResponse.json({ symptoms: SYMPTOMS, ranking: null });
    }),
  );
  return asked;
}

describe("the symptom guide", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("brings the result into view after a tap, but not for the arrow keys", async () => {
    signInAs(ada);
    withPlant(montyPlant());
    withGuide();
    // Below the symptoms, off a phone's screen.
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, window.innerHeight + 20, 300, 20),
    );
    const scrolledTo: Element[] = [];
    vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(function (this: Element) {
      scrolledTo.push(this);
    });

    const { user } = renderApp("/plants/7/symptoms");
    await user.click(await screen.findByRole("radio", { name: "Yellow lower leaves" }));

    const result = await screen.findByRole("heading", { name: "Most likely for Monty" });
    await waitFor(() => {
      expect(scrolledTo).toHaveLength(1);
    });
    expect(scrolledTo[0]).toContainElement(result);

    await user.keyboard("{ArrowDown}");
    expect(await screen.findByRole("heading", { name: /can't tell/ })).toBeVisible();
    expect(scrolledTo).toHaveLength(1);
  });

  it("is one tap away on a plant that's looked after", async () => {
    signInAs({ ...ada, role: "viewer" });
    withPlant(montyPlant());
    server.use(
      http.get("*/api/v1/plants/:plantId/sensors", () =>
        HttpResponse.json({ items: [], count: 0, room: [], plugin_on: false }),
      ),
    );

    renderApp("/plants/7");

    expect(await screen.findByRole("link", { name: "What's wrong?" })).toHaveAttribute(
      "href",
      "/plants/7/symptoms",
    );
  });

  it("ranks the causes of what you pick by the plant's own data", async () => {
    signInAs(ada);
    withPlant(montyPlant());
    const asked = withGuide();

    const { user } = renderApp("/plants/7/symptoms");

    expect(
      await screen.findByRole("heading", { level: 1, name: "What's wrong with Monty?" }),
    ).toBeVisible();
    const picker = screen.getByRole("radiogroup", { name: /Pick what you see/ });
    await user.click(within(picker).getByRole("radio", { name: "Yellow lower leaves" }));

    expect(await screen.findByRole("heading", { name: "Most likely for Monty" })).toBeVisible();
    const first = screen
      .getByRole("heading", { name: "Too much water" })
      .closest(".mantine-Card-root") as HTMLElement;
    expect(
      within(first)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual([
      "3 of the last 3 soil answers were still wet.",
      "Watered about every 3 days; Sunfleck suggested every 9.",
    ]);
    expect(within(first).getByText(/Let the top of the soil dry/)).toBeVisible();
    expect(screen.getByRole("heading", { name: "Also possible" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Settling in" })).toBeVisible();
    expect(
      screen.getByText(
        "Sunfleck couldn't check its feeding and its light, so they don't count here.",
      ),
    ).toBeVisible();
    expect(asked).toContain("yellow_lower_leaves");
  });

  it("says when it can't tell, and keeps the usual order", async () => {
    signInAs(ada);
    withPlant(montyPlant());
    withGuide();

    renderApp("/plants/7/symptoms?symptom=brown_tips");

    expect(
      await screen.findByRole("heading", {
        name: "Sunfleck can't tell from Monty's data. The usual causes, most common first:",
      }),
    ).toBeVisible();
    expect(screen.getByText(/Brown tips won't turn green again/)).toBeVisible();
    const titles = screen
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);
    expect(titles).toEqual(["Dry air", "Too little water"]);
    expect(screen.getByRole("radio", { name: "Brown, crispy tips or edges" })).toBeChecked();
  });

  it("offers diagnosis from a photo underneath when an AI plugin is on", async () => {
    signInAs(ada);
    withPlant(montyPlant());
    withGuide();
    server.use(
      http.get("*/api/v1/care-profile-suggestions", () => HttpResponse.json({ available: true })),
    );

    renderApp("/plants/7/symptoms");

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Diagnose from a photo" })).toBeVisible();
    });
  });

  it("keeps the list, and says why, when a symptom's causes can't load", async () => {
    signInAs(ada);
    withPlant(montyPlant());
    server.use(
      http.get("*/api/v1/plants/7/symptoms", ({ request }) =>
        new URL(request.url).searchParams.has("symptom")
          ? apiError(403, "permission_denied")
          : HttpResponse.json({ symptoms: SYMPTOMS, ranking: null }),
      ),
    );
    const { user } = renderApp("/plants/7/symptoms");
    await user.click(await screen.findByRole("radio", { name: "Yellow lower leaves" }));

    expect(await screen.findByRole("button", { name: "Try again" })).toBeVisible();
    expect(screen.getByRole("radio", { name: "Yellow lower leaves" })).toBeChecked();
  });

  it("doesn't say it can't tell when several causes fit", async () => {
    signInAs(ada);
    withPlant(montyPlant());
    server.use(
      http.get("*/api/v1/plants/7/symptoms", () =>
        HttpResponse.json({
          symptoms: SYMPTOMS,
          ranking: {
            symptom: "leggy",
            most_likely: null,
            causes: ["low_light", "settling_in"].map((key) => ({
              key,
              signals: [{ code: "new_plant", details: { days: 0 } }],
            })),
            unchecked: [],
          },
        }),
      ),
    );
    renderApp("/plants/7/symptoms?symptom=leggy");
    expect(
      await screen.findByRole("heading", { name: "More than one cause fits Monty's data" }),
    ).toBeVisible();
    expect(screen.getAllByText("Arrived today.")).toHaveLength(2);
  });
});
