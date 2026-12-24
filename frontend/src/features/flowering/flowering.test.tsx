import { screen, waitFor, within } from "@testing-library/react";
import i18next from "i18next";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { Flowering, FloweringInput } from "../../api/flowering";
import { accessibilityProblems } from "../../test/axe";
import { montyPlant, withPlant } from "../../test/plant";
import { renderApp } from "../../test/render";
import { ada, listOf, server, signInAs } from "../../test/server";
import { todayIso } from "../../lib/dates";
import { floweringLength } from "./floweringWords";

function flowering(fields: Partial<Flowering>): Flowering {
  return {
    id: 1,
    started_on: "2026-03-03",
    ended_on: "2026-04-20",
    notes: "",
    logged_by: "Ada",
    ask_if_still_in_flower: false,
    ...fields,
  };
}

/** A plant's flowering, kept as the server would. */
function withFlowerings(initial: Flowering[]) {
  let items = initial;
  const sent: { method: string; url: string; body: unknown }[] = [];
  server.use(
    http.get("*/api/v1/plants/:plantId/sensors", () =>
      HttpResponse.json({ items: [], count: 0, room: [], plugin_on: false }),
    ),
    http.get("*/api/v1/plants/7/flowerings", () => HttpResponse.json(listOf(items))),
    http.post("*/api/v1/plants/7/flowerings", async ({ request }) => {
      const body = (await request.json()) as FloweringInput;
      sent.push({ method: "POST", url: request.url, body });
      const added = flowering({ ...body, id: 9, ended_on: body.ended_on ?? null });
      items = [added, ...items];
      return HttpResponse.json(added, { status: 201 });
    }),
    http.put("*/api/v1/flowerings/:id", async ({ request, params }) => {
      const body = (await request.json()) as FloweringInput;
      sent.push({ method: "PUT", url: request.url, body });
      items = items.map((item) =>
        item.id === Number(params.id)
          ? { ...item, ...body, ended_on: body.ended_on ?? null, ask_if_still_in_flower: false }
          : item,
      );
      return HttpResponse.json(items.find((item) => item.id === Number(params.id)));
    }),
    http.post("*/api/v1/flowerings/:id/still-in-flower", ({ request, params }) => {
      sent.push({ method: "POST", url: request.url, body: null });
      items = items.map((item) =>
        item.id === Number(params.id) ? { ...item, ask_if_still_in_flower: false } : item,
      );
      return HttpResponse.json(items.find((item) => item.id === Number(params.id)));
    }),
  );
  return sent;
}

describe("a plant's flowering", () => {
  it("lists the times it flowered, the latest first, and viewers only see them", async () => {
    signInAs({ ...ada, role: "viewer" });
    withPlant(montyPlant());
    withFlowerings([
      flowering({ id: 2, started_on: "2026-03-03", ended_on: "2026-04-20", notes: "Two spathes" }),
      flowering({ id: 1, started_on: "2025-05-01", ended_on: "2025-05-09" }),
    ]);

    const { container } = renderApp("/plants/7");

    const card = await screen.findByRole("region", { name: "Flowering" });
    expect(
      within(card)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual([
      "Mar 3, 2026 to Apr 20, 2026 · 7 weeksTwo spathes",
      "May 1, 2025 to May 9, 2025 · 9 days",
    ]);
    expect(within(card).queryByRole("button")).not.toBeInTheDocument();
    expect(await accessibilityProblems(container)).toEqual([]);
  });

  it("is in flower from the page's menu, then finished flowering", async () => {
    signInAs(ada);
    withPlant(montyPlant());
    const sent = withFlowerings([]);

    const { user } = renderApp("/plants/7");

    await screen.findByRole("heading", { name: "Monty" });
    expect(screen.queryByRole("region", { name: "Flowering" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "More actions" }));
    await user.click(await screen.findByRole("menuitem", { name: "In flower" }));
    const dialog = await screen.findByRole("dialog", { name: "Monty in flower" });
    expect(within(dialog).getByLabelText(/In flower from/)).toHaveValue(todayIso());
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    const card = await screen.findByRole("region", { name: "Flowering" });
    expect(sent[0]?.body).toEqual({ started_on: todayIso(), ended_on: null, notes: "" });
    expect(within(card).getByText(/In flower since .* \(1 day\)/)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "More actions" }));
    expect(screen.queryByRole("menuitem", { name: "In flower" })).not.toBeInTheDocument();
    await user.keyboard("{Escape}");

    await user.click(within(card).getByRole("button", { name: "Finished flowering" }));
    const finish = await screen.findByRole("dialog", { name: "Monty finished flowering" });
    await user.click(within(finish).getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(sent[1]).toEqual({
        method: "PUT",
        url: expect.stringContaining("/api/v1/flowerings/9") as string,
        body: { started_on: todayIso(), ended_on: todayIso(), notes: "" },
      });
    });
    expect(await within(card).findByText(/to .* · 1 day/)).toBeVisible();
  });

  it("asks whether it's still in flower after 12 weeks, and never closes it itself", async () => {
    signInAs(ada);
    withPlant(montyPlant());
    const sent = withFlowerings([
      flowering({ id: 4, started_on: todayIso(), ended_on: null, ask_if_still_in_flower: true }),
    ]);

    const { user } = renderApp("/plants/7");

    const card = await screen.findByRole("region", { name: "Flowering" });
    expect(within(card).getByText("Still in flower?")).toBeVisible();
    expect(within(card).getByRole("button", { name: "Finished" })).toBeVisible();
    await user.click(within(card).getByRole("button", { name: "Yes" }));

    await waitFor(() => {
      expect(within(card).queryByText("Still in flower?")).not.toBeInTheDocument();
    });
    expect(sent[0]?.url).toContain("/api/v1/flowerings/4/still-in-flower");
    expect(within(card).getByRole("button", { name: "Finished flowering" })).toBeVisible();
  });

  it("can be entered for a time it flowered before, with its end", async () => {
    signInAs(ada);
    withPlant(montyPlant());
    const sent = withFlowerings([]);

    const { user } = renderApp("/plants/7");

    await screen.findByRole("heading", { name: "Monty" });
    await user.click(screen.getByRole("button", { name: "More actions" }));
    await user.click(await screen.findByRole("menuitem", { name: "In flower" }));
    const dialog = await screen.findByRole("dialog", { name: "Monty in flower" });
    const from = within(dialog).getByLabelText(/In flower from/);
    await user.clear(from);
    await user.type(from, "2026-03-03");
    await user.click(within(dialog).getByRole("checkbox", { name: "It has finished flowering" }));
    const to = within(dialog).getByLabelText(/Finished flowering on/);
    await user.clear(to);
    await user.type(to, "2026-04-20");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await screen.findByRole("region", { name: "Flowering" });
    expect(sent[0]?.body).toEqual({
      started_on: "2026-03-03",
      ended_on: "2026-04-20",
      notes: "",
    });
  });

  it("isn't offered for a plant that's no longer looked after", async () => {
    signInAs(ada);
    withPlant(montyPlant({ status: "deceased" }));
    withFlowerings([]);

    const { user } = renderApp("/plants/7");

    await screen.findByRole("heading", { name: "Monty" });
    const more = screen.queryByRole("button", { name: "More actions" });
    if (more) await user.click(more);
    expect(screen.queryByRole("menuitem", { name: "In flower" })).not.toBeInTheDocument();
  });
});

describe("how long it flowered", () => {
  const t = i18next.getFixedT("en");

  it("counts days for two weeks, then weeks, both ends included", () => {
    expect(floweringLength(t, "2026-03-03", "2026-03-03")).toBe("1 day");
    expect(floweringLength(t, "2026-03-03", "2026-03-15")).toBe("13 days");
    expect(floweringLength(t, "2026-03-03", "2026-03-16")).toBe("2 weeks");
    expect(floweringLength(t, "2026-03-03", "2026-04-20")).toBe("7 weeks");
    // Across the change to summer time.
    expect(floweringLength(t, "2026-03-25", "2026-04-02")).toBe("9 days");
  });
});
