import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";

import type { Milestone } from "../../api/milestones";
import { accessibilityProblems } from "../../test/axe";
import { renderApp } from "../../test/render";
import { ada, listOf, server, signInAs } from "../../test/server";

function year(plantId: number, nickname: string, reachedOn = "2026-12-03"): Milestone {
  return {
    kind: "year",
    plant_id: plantId,
    plant_nickname: nickname,
    reached_on: reachedOn,
    years: 1,
  };
}

function withWeek(items: Milestone[]) {
  let asked: string | null = null;
  server.use(
    http.get("*/api/v1/today", () =>
      HttpResponse.json({
        sites: [],
        tasks: [],
        warnings: [],
        unscheduled_plants: 0,
        unscheduled_plant_id: null,
      }),
    ),
    http.get("*/api/v1/milestones", ({ request }) => {
      asked = new URL(request.url).searchParams.get("days");
      return HttpResponse.json(listOf(items));
    }),
  );
  return () => asked;
}

async function note(): Promise<HTMLElement> {
  return screen.findByRole("region", { name: "Milestones this week" });
}

describe("this week's milestones on Today", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("names up to three, each linking to its plant, then how many more", async () => {
    signInAs({ ...ada, role: "viewer" });
    const days = withWeek([
      year(1, "Monty"),
      year(2, "Fern"),
      { ...year(3, "Ivy"), kind: "learned", years: null },
      year(4, "Basil"),
      year(5, "Aloe"),
    ]);

    const { container } = renderApp("/");

    const week = await note();
    expect(days()).toBe("7");
    expect(within(week).getByRole("link", { name: "A year with Monty" })).toHaveAttribute(
      "href",
      "/plants/1",
    );
    expect(within(week).getByRole("link", { name: "A year with Fern" })).toBeVisible();
    expect(
      within(week).getByRole("link", { name: "Ivy's watering, learned together" }),
    ).toBeVisible();
    expect(within(week).queryByText(/Basil/)).not.toBeInTheDocument();
    expect(within(week).getByRole("link", { name: "and 2 more" })).toHaveAttribute(
      "href",
      "/plants/looking-back",
    );
    expect(await accessibilityProblems(container)).toEqual([]);
  });

  it("closes for good on this device, until there's a new one", async () => {
    signInAs(ada);
    withWeek([year(1, "Monty")]);
    const { user, unmount } = renderApp("/");

    await user.click(
      within(await note()).getByRole("button", { name: "Close this week's milestones" }),
    );

    await waitFor(() => {
      expect(
        screen.queryByRole("region", { name: "Milestones this week" }),
      ).not.toBeInTheDocument();
    });
    unmount();
    const again = renderApp("/");
    await screen.findByRole("heading", { name: "Today", level: 1 });
    expect(screen.queryByRole("region", { name: "Milestones this week" })).not.toBeInTheDocument();

    again.unmount();
    withWeek([year(1, "Monty"), year(2, "Fern", "2026-12-04")]);
    renderApp("/");
    const week = await note();
    expect(within(week).getByRole("link", { name: "A year with Fern" })).toBeVisible();
    expect(within(week).queryByText(/Monty/)).not.toBeInTheDocument();
  });

  it("isn't there for someone who turned milestones off, and isn't asked for", async () => {
    signInAs({ ...ada, milestones: false });
    const days = withWeek([year(1, "Monty")]);

    renderApp("/");

    await screen.findByRole("heading", { name: "Today", level: 1 });
    expect(screen.queryByRole("region", { name: "Milestones this week" })).not.toBeInTheDocument();
    expect(days()).toBeNull();
  });
});
