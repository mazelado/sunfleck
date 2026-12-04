import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { Milestone } from "../../api/milestones";
import { accessibilityProblems } from "../../test/axe";
import { renderApp } from "../../test/render";
import { ada, listOf, server, signInAs } from "../../test/server";

function year(plantId: number, reachedOn: string): Milestone {
  return {
    kind: "year",
    plant_id: plantId,
    plant_nickname: `Plant ${String(plantId)}`,
    reached_on: reachedOn,
    years: 1,
  };
}

function withMilestones(items: Milestone[]) {
  let asked: string | null = null;
  server.use(
    http.get("*/api/v1/milestones", ({ request }) => {
      asked = new URL(request.url).searchParams.get("days");
      return HttpResponse.json(listOf(items));
    }),
  );
  return () => asked;
}

describe("milestones in looking back", () => {
  it("lists the last 12 months', each linking to its plant, ten first", async () => {
    signInAs({ ...ada, role: "viewer" });
    const days = withMilestones(
      Array.from({ length: 12 }, (_, index) => year(index + 1, `2026-11-${String(20 - index)}`)),
    );
    const { user } = renderApp("/plants/looking-back");

    const card = await screen.findByRole("region", { name: "Milestones" });
    expect(days()).toBe("365");
    expect(within(card).getAllByRole("listitem")).toHaveLength(10);
    expect(within(card).getByRole("link", { name: "A year with Plant 1" })).toHaveAttribute(
      "href",
      "/plants/1",
    );
    expect(await accessibilityProblems()).toEqual([]);
    await user.click(within(card).getByRole("button", { name: "Show all 12" }));

    expect(within(card).getAllByRole("listitem")).toHaveLength(12);
    expect(within(card).queryByRole("button")).not.toBeInTheDocument();
  });

  it("isn't there without any, or for someone who turned them off", async () => {
    signInAs({ ...ada, milestones: false });
    const days = withMilestones([year(1, "2026-11-20")]);

    renderApp("/plants/looking-back");

    await screen.findByRole("heading", { name: "Looking back", level: 1 });
    expect(screen.queryByRole("region", { name: "Milestones" })).not.toBeInTheDocument();
    expect(days()).toBeNull();
  });
});
