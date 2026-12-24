import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { Me } from "../../api/accounts";
import type { PlantSowing, Sowing } from "../../api/garden";
import { accessibilityProblems } from "../../test/axe";
import { montyPlant, withPlant } from "../../test/plant";
import { renderApp, testQueryClient } from "../../test/render";
import { ada, apiError, server, signInAs } from "../../test/server";

const gardener: Me = { ...ada, role: "gardener" };
const viewer: Me = { ...ada, role: "viewer" };
const tomato = montyPlant({ nickname: "Tomato" });

function sowing(overrides: Partial<Sowing> = {}): Sowing {
  return {
    sown_on: "2027-02-14",
    indoors: true,
    seed_id: 1,
    came_up_on: null,
    hardening_from: null,
    planted_out_on: null,
    ...overrides,
  };
}

function withSowing(answer: PlantSowing) {
  withPlant(tomato);
  server.use(http.get("*/api/v1/plants/7/sowing", () => HttpResponse.json(answer)));
}

describe("a plant grown from seed", () => {
  it("says when and where it was sown", async () => {
    signInAs(viewer);
    withSowing({ sowing: sowing(), from_seed: true });
    renderApp("/plants/7");

    expect(await screen.findByRole("heading", { name: "Grown from seed" })).toBeVisible();
    expect(screen.getByText("Sown indoors on Feb 14, 2027.")).toBeVisible();
    // Viewers can't change it.
    expect(screen.queryByRole("button", { name: "Change" })).not.toBeInTheDocument();
  });

  it("stays when it can't be loaded again, as does what was harvested", async () => {
    signInAs(viewer);
    withPlant({
      ...tomato,
      care_profile: { key: "fruiting_vegetable", name: "Fruiting vegetable", chosen: false },
      lineage: { parent: null, propagation_method: "seed", offspring: [] },
    });
    let failing = false;
    const once = (answer: object) => () =>
      failing ? apiError(500, "server_error") : HttpResponse.json(answer);
    server.use(
      // The plant's care card, not tested here.
      http.get("*/api/v1/care-profiles/fruiting_vegetable", () => apiError(404, "not_found")),
      http.get("*/api/v1/plants/7/sowing", once({ sowing: sowing(), from_seed: true })),
      http.get(
        "*/api/v1/plants/7/harvests",
        once({ items: [], this_year: { year: 2027, grams: null, pieces: 5, bunches: null } }),
      ),
    );
    const queryClient = testQueryClient();
    renderApp("/plants/7", queryClient);
    expect(await screen.findByText("Sown indoors on Feb 14, 2027.")).toBeVisible();
    expect(await screen.findByText(/5 pieces/)).toBeVisible();

    failing = true;
    await act(() => queryClient.refetchQueries({ queryKey: ["plants", 7] }));

    expect(screen.getByText("Sown indoors on Feb 14, 2027.")).toBeVisible();
    expect(screen.getByText(/5 pieces/)).toBeVisible();
  });

  it("offers a gardener to say when a crop was sown, and saves it", async () => {
    signInAs(gardener);
    withSowing({ sowing: null, from_seed: true });
    let sent: unknown;
    server.use(
      http.put("*/api/v1/plants/7/sowing", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(sowing({ indoors: false }));
      }),
    );
    const { user } = renderApp("/plants/7");

    expect(await screen.findByText(/Grown from seed this year\?/)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Add when it was sown" }));
    const dialog = await screen.findByRole("dialog", { name: "When Tomato was sown" });
    expect(await accessibilityProblems(dialog)).toEqual([]);
    const date = within(dialog).getByLabelText(/Sown on/);
    await user.clear(date);
    await user.type(date, "2027-02-14");
    await user.click(within(dialog).getByText("Outdoors, where it grows"));
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(sent).toEqual({ sown_on: "2027-02-14", indoors: false });
    });
  });

  it("shows why a sowing date was refused", async () => {
    signInAs(gardener);
    withSowing({ sowing: sowing(), from_seed: true });
    server.use(
      http.put("*/api/v1/plants/7/sowing", () =>
        apiError(422, "sown_after_next_step", { field: "sown_on" }),
      ),
    );
    const { user } = renderApp("/plants/7");

    await user.click(await screen.findByRole("button", { name: "Change" }));
    const dialog = await screen.findByRole("dialog", { name: "When Tomato was sown" });
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(await within(dialog).findByRole("alert")).toBeVisible();
  });

  it("asks before removing a sowing added by mistake", async () => {
    signInAs(gardener);
    withSowing({ sowing: sowing(), from_seed: true });
    let removed = false;
    server.use(
      http.delete("*/api/v1/plants/7/sowing", () => {
        removed = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = renderApp("/plants/7");

    await user.click(
      await screen.findByRole("button", {
        name: "Not grown from seed: remove when it was sown",
      }),
    );
    const dialog = await screen.findByRole("dialog", { name: "Remove when it was sown?" });
    expect(
      within(dialog).getByText(
        "Tomato stays, with its care and photos. Only the sowing is removed.",
      ),
    ).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Remove" }));

    await waitFor(() => {
      expect(removed).toBe(true);
    });
  });

  it.each([
    ["plants that aren't grown from seed", gardener, false],
    ["viewers", viewer, true],
  ])("offers nothing to %s", async (_, me, fromSeed) => {
    signInAs(me);
    // A crop, so its page also has a harvests card, after this one.
    withPlant({
      ...tomato,
      care_profile: { key: "fruiting_vegetable", name: "Fruiting vegetable", chosen: false },
    });
    let answered = false;
    server.use(
      // The plant's care card, not tested here.
      http.get("*/api/v1/care-profiles/fruiting_vegetable", () => apiError(404, "not_found")),
      http.get("*/api/v1/plants/7/sowing", () => {
        answered = true;
        return HttpResponse.json({ sowing: null, from_seed: fromSeed });
      }),
    );
    renderApp("/plants/7");

    expect(await screen.findByRole("heading", { name: "Tomato" })).toBeVisible();
    await waitFor(() => {
      expect(answered).toBe(true);
    });
    // Once the harvests card is there, so is everything above it.
    expect(await screen.findByRole("heading", { name: "Harvests" })).toBeVisible();
    expect(screen.queryByText(/Grown from seed/)).not.toBeInTheDocument();
  });

  it("says how long seeds usually take, and records when they're up", async () => {
    signInAs(gardener);
    withSowing({
      sowing: sowing(),
      from_seed: true,
      coming_up: { days: [7, 14], expected_by: "2027-02-28", late: false, sow_by: null },
    });
    let sent: unknown;
    server.use(
      http.put("*/api/v1/plants/7/sowing/came-up", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(sowing({ came_up_on: "2027-02-22" }));
      }),
    );
    const { user } = renderApp("/plants/7");

    expect(
      await screen.findByText("Sprouts usually show in 7 to 14 days, by Feb 28, 2027."),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "They're up" }));
    const dialog = await screen.findByRole("dialog", { name: "When Tomato came up" });
    expect(await accessibilityProblems(dialog)).toEqual([]);
    const date = within(dialog).getByLabelText(/Came up on/);
    await user.clear(date);
    await user.type(date, "2027-02-22");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(sent).toEqual({ came_up_on: "2027-02-22" });
    });
  });

  it('asks "Nothing yet?" when it\'s been longer, with what to do', async () => {
    signInAs(gardener);
    withSowing({
      sowing: sowing(),
      from_seed: true,
      coming_up: { days: [7, 14], expected_by: "2027-02-28", late: true, sow_by: 2025 },
    });
    renderApp("/plants/7");

    expect(await screen.findByText("Nothing yet?")).toBeVisible();
    expect(
      screen.getByText(/They were sown after their packet's sow-by year \(2025\)/),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "sow again" })).toHaveAttribute(
      "href",
      "/plants/seeds",
    );
    expect(screen.getByRole("link", { name: "change its status" })).toHaveAttribute(
      "href",
      "/plants/7/edit",
    );
    expect(screen.getByRole("button", { name: "They're up" })).toBeVisible();
  });

  it("says when it came up, and can take it back", async () => {
    signInAs(gardener);
    withSowing({ sowing: sowing({ came_up_on: "2027-02-22" }), from_seed: true, coming_up: null });
    let sent: unknown;
    server.use(
      http.put("*/api/v1/plants/7/sowing/came-up", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(sowing());
      }),
    );
    const { user } = renderApp("/plants/7");

    expect(await screen.findByText("Came up on Feb 22, 2027, 8 days after sowing.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Not up yet" }));

    await waitFor(() => {
      expect(sent).toEqual({ came_up_on: null });
    });
  });
});
