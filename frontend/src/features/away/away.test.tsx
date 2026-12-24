import { todayIso } from "../../lib/dates";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { Away, AwayPlant } from "../../api/away";
import { accessibilityProblems } from "../../test/axe";
import { renderApp } from "../../test/render";
import { ada, builtinCareTypes, listOf, server, signInAs } from "../../test/server";
import { addDays } from "../today/grouping";

const firstDay = addDays(todayIso(), 5);
const lastDay = addDays(todayIso(), 11);
const fertilize = builtinCareTypes[1];
const water = builtinCareTypes[0];

function plant(id: number, nickname: string, group: AwayPlant["group"], due?: string): AwayPlant {
  return {
    plant: { id, nickname, cover_thumbnail_url: null, location: null },
    group,
    watering: due && water ? { schedule_id: id * 10, care_type: water, due_on: due } : null,
    interval_days: due ? 4 : null,
    can_wait: [],
  };
}

/** The fake server's answer, and the days each request asked about. */
function withAway(plants: AwayPlant[]) {
  const asked: string[] = [];
  server.use(
    http.get("*/api/v1/household/away", ({ request }) => {
      const query = new URL(request.url).searchParams;
      asked.push(`${query.get("first_day") ?? ""}/${query.get("last_day") ?? ""}`);
      const away: Away = {
        first_day: query.get("first_day") ?? "",
        last_day: query.get("last_day") ?? "",
        last_day_home: addDays(query.get("first_day") ?? "", -1),
        back_on: addDays(query.get("last_day") ?? "", 1),
        plants,
      };
      return HttpResponse.json(away);
    }),
  );
  return asked;
}

function group(name: RegExp): HTMLElement {
  return screen.getByRole("region", { name });
}

const page = `/away?from=${firstDay}&to=${lastDay}`;

describe("going away", () => {
  it("sorts the plants into who needs someone, who to water first, and who's fine", async () => {
    signInAs({ ...ada, role: "viewer" });
    const monty = plant(1, "Monty", "needs_someone", addDays(firstDay, 1));
    monty.can_wait = fertilize ? [{ schedule_id: 12, care_type: fertilize, due_on: lastDay }] : [];
    withAway([
      monty,
      plant(2, "Fern", "water_before", addDays(firstDay, 2)),
      plant(3, "Spike", "fine", addDays(lastDay, 3)),
      plant(4, "Cutting", "unknown"),
    ]);

    renderApp(page);

    expect(await screen.findByRole("heading", { name: "Needs someone: 1 plant" })).toBeVisible();
    const needs = group(/Needs someone/);
    expect(within(needs).getByRole("link", { name: /^Monty/ })).toHaveAttribute(
      "href",
      "/plants/1",
    );
    expect(within(needs).getByText(/^Watering due .*, every 4 days$/)).toBeVisible();
    expect(within(needs).getByText("Can wait until you're back: Fertilize")).toBeVisible();
    expect(within(group(/Water well before you go/)).getByText("Fern")).toBeVisible();
    const fine = group(/Fine/);
    expect(within(fine).getByText("Spike")).toBeVisible();
    expect(within(fine).queryByText(/Watering due/)).not.toBeInTheDocument();
    expect(within(group(/can't say/)).getByText("Cutting")).toBeVisible();
    expect(screen.getByText(/^Estimated from when each plant/)).toBeVisible();
    expect(screen.getByRole("heading", { name: "Before you go" })).toBeVisible();
    // Only Admins make sitter links.
    expect(screen.queryByRole("heading", { name: /A plant sitter/ })).not.toBeInTheDocument();
  });

  it("offers Admins a plant sitter link for those days when a plant needs someone", async () => {
    signInAs(ada);
    const sent: unknown[] = [];
    server.use(
      http.get("*/api/v1/household/sitter-links", () =>
        HttpResponse.json(listOf(sent.map((body) => ({ id: 1, ...(body as object) })))),
      ),
      http.post("*/api/v1/household/sitter-links", async ({ request }) => {
        const body = (await request.json()) as Record<string, string>;
        sent.push(body);
        return HttpResponse.json(
          { id: 1, ...body, status: "upcoming", url: "https://plants.example.com/sit/abc" },
          { status: 201 },
        );
      }),
    );
    withAway([plant(1, "Monty", "needs_someone", addDays(firstDay, 1))]);

    const { user } = renderApp(page);

    const sitter = await screen.findByRole("region", { name: "A plant sitter for these days" });
    await user.type(within(sitter).getByLabelText(/^Sitter's name/), "Ana");
    await user.click(within(sitter).getByRole("button", { name: "Make a link" }));
    const made = await within(sitter).findByText(/^A link for Ana/);
    expect(made.closest("[role=status]")).toHaveFocus();
    // For the days the page asks about, without asking again.
    expect(sent).toEqual([{ sitter_name: "Ana", starts_on: firstDay, ends_on: lastDay }]);

    // Other days don't throw it away: it can't be shown again.
    fireEvent.change(screen.getByLabelText(/^Last day away/), {
      target: { value: addDays(lastDay, 1) },
    });
    expect(await screen.findByText(/^A link for Ana/)).toBeVisible();
  });

  it("asks again when the days change, and not for days it can't look at", async () => {
    signInAs(ada);
    const asked = withAway([plant(3, "Spike", "fine", addDays(lastDay, 3))]);

    const { user, router } = renderApp(page);

    expect(await screen.findByText("Spike")).toBeVisible();
    expect(
      screen.queryByRole("region", { name: "A plant sitter for these days" }),
    ).not.toBeInTheDocument();
    const last = screen.getByLabelText(/^Last day away/);
    await user.clear(last);
    await user.type(last, addDays(firstDay, 2));
    await waitFor(() => {
      expect(asked).toContain(`${firstDay}/${addDays(firstDay, 2)}`);
    });
    expect(router.state.location.search).toBe(`?from=${firstDay}&to=${addDays(firstDay, 2)}`);

    await user.clear(last);
    await user.type(last, addDays(firstDay, 60));
    expect(await screen.findByText("A trip can be up to 60 days.")).toBeVisible();
    expect(asked).not.toContain(`${firstDay}/${addDays(firstDay, 60)}`);
  });

  it("starts with a week from tomorrow, and says when there are no plants", async () => {
    signInAs(ada);
    const asked = withAway([]);

    renderApp("/away");

    expect(await screen.findByText("No plants being looked after yet.")).toBeVisible();
    const tomorrow = addDays(todayIso(), 1);
    expect(asked).toEqual([`${tomorrow}/${addDays(tomorrow, 6)}`]);
  });

  it("starts with a week from tomorrow too when its address has no real dates", async () => {
    signInAs(ada);
    const asked = withAway([]);

    renderApp("/away?from=banana&to=2027-02-99");

    expect(await screen.findByText("No plants being looked after yet.")).toBeVisible();
    expect(asked[0]).toBe(`${addDays(todayIso(), 1)}/${addDays(todayIso(), 7)}`);
  });

  it("is linked from plant sitters in the household's settings", async () => {
    signInAs(ada);
    server.use(
      http.get("*/api/v1/household/members", () => HttpResponse.json([])),
      http.get("*/api/v1/household/invitations", () => HttpResponse.json([])),
      http.get("*/api/v1/household/sitter-links", () => HttpResponse.json(listOf([]))),
    );

    renderApp("/settings/household");

    expect(
      await screen.findByRole("link", { name: "Going away? See which plants will be fine" }),
    ).toHaveAttribute("href", "/away");
  });

  it("has no problems axe can find", async () => {
    signInAs(ada);
    withAway([plant(1, "Monty", "needs_someone", addDays(firstDay, 1))]);
    server.use(http.get("*/api/v1/household/sitter-links", () => HttpResponse.json(listOf([]))));

    const { container } = renderApp(page);

    await screen.findByRole("heading", { name: "Needs someone: 1 plant" });
    expect(await accessibilityProblems(container)).toEqual([]);
  });
});
