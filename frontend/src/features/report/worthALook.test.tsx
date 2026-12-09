import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { WorthALook } from "../../api/findings";
import { accessibilityProblems } from "../../test/axe";
import { renderApp } from "../../test/render";
import { ada, server, signInAs } from "../../test/server";

function withPlants(body: WorthALook) {
  server.use(http.get("*/api/v1/household/worth-a-look", () => HttpResponse.json(body)));
}

async function card() {
  const title = await screen.findByRole("heading", { name: "Worth a look" });
  const found = title.closest<HTMLElement>(".mantine-Paper-root");
  if (!found) throw new Error("no card");
  return found;
}

describe("worth a look", () => {
  it("comes first on Looking back, each plant linking to its page", async () => {
    signInAs(ada);
    withPlants({
      count: 12,
      items: [
        { plant_id: 7, nickname: "Monty", findings: ["at_limit", "low_light"] },
        { plant_id: 8, nickname: "Fern", findings: ["not_fed", "something_new"] },
      ],
    });

    renderApp("/plants/looking-back");

    const here = within(await card());
    expect(
      here.getByText(
        "12 plants where their data suggests a change. Each one's page says what to try.",
      ),
    ).toBeVisible();
    expect(here.getByRole("link", { name: "Monty" })).toHaveAttribute("href", "/plants/7");
    expect(here.getByText(/Timing can't fix this, Too little light/)).toBeVisible();
    // A finding this version doesn't know is left out.
    expect(here.getByText(/^: Not fed lately$/)).toBeVisible();
    expect(here.getByText("And 10 more.")).toBeVisible();
    expect(await accessibilityProblems(await card())).toEqual([]);
  });

  it("isn't there when there's nothing to look at", async () => {
    signInAs(ada);

    renderApp("/plants/looking-back");

    expect(await screen.findByRole("heading", { name: "Looking back" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Worth a look" })).not.toBeInTheDocument();
  });

  it("isn't shown to viewers, who can't act on it", async () => {
    signInAs({ ...ada, role: "viewer" });
    withPlants({ count: 1, items: [{ plant_id: 7, nickname: "Monty", findings: ["not_fed"] }] });

    renderApp("/plants/looking-back");

    expect(await screen.findByRole("heading", { name: "Looking back" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Worth a look" })).not.toBeInTheDocument();
  });
});
