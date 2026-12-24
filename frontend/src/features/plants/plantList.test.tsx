import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { PlantSummary } from "../../api/plants";
import { renderApp } from "../../test/render";
import { ada, server, signInAs } from "../../test/server";

function summary(id: number, nickname: string): PlantSummary {
  return {
    id,
    nickname,
    status: "active",
    location: null,
    cover_thumbnail_url: null,
    last_watered_at: null,
    species: null,
    needs_routine: false,
    glance: { water: null, fertilizer: null, light: null },
  };
}

describe("the plant list", () => {
  it("doesn't say there are no plants when they can't be loaded", async () => {
    signInAs({ ...ada, role: "gardener" });
    server.use(
      http.get("*/api/v1/plants", () =>
        HttpResponse.json({ code: "not_found", message: "It didn't work." }, { status: 404 }),
      ),
    );
    renderApp("/plants");

    expect(await screen.findByRole("alert")).toBeVisible();
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
    expect(screen.queryByText(/No plants yet/)).not.toBeInTheDocument();
  });

  it("says how many it found, and clears a search that finds nothing", async () => {
    signInAs({ ...ada, role: "gardener" });
    server.use(
      http.get("*/api/v1/plants", ({ request }) => {
        const all = new URL(request.url).searchParams.get("q") ? [] : [summary(7, "Monty")];
        return HttpResponse.json({ items: all, count: all.length });
      }),
    );
    const { user, router } = renderApp("/plants?q=zzz&status=dormant");

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent("No plants match.");
    });
    await user.click(screen.getByRole("button", { name: "Clear search and filters" }));
    expect(await screen.findByText("Monty")).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("1 plant");
    expect(router.state.location.search).toBe("");
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(screen.getByRole("button", { name: "Filter" })).toHaveFocus();
  });

  it("goes on from the first new plant after Show more", async () => {
    signInAs(ada);
    server.use(
      http.get("*/api/v1/plants", ({ request }) => {
        const offset = Number(new URL(request.url).searchParams.get("offset") ?? 0);
        const items = Array.from({ length: offset ? 2 : 24 }, (_, index) =>
          summary(offset + index + 1, `Plant ${String(offset + index + 1)}`),
        );
        return HttpResponse.json({ items, count: 26 });
      }),
    );
    const { user } = renderApp("/plants");

    await user.click(await screen.findByRole("button", { name: "Show more" }));
    const next = await screen.findByText("Plant 25");
    await waitFor(() => {
      expect(next.closest("a")).toHaveFocus();
    });
  });

  it("puts the keyboard in the filters, and back on the button after Escape", async () => {
    signInAs(ada);
    server.use(http.get("*/api/v1/plants", () => HttpResponse.json({ items: [], count: 0 })));
    const { user } = renderApp("/plants?needs_routine=true");

    await user.click(await screen.findByRole("button", { name: /^Filter/ }));
    const panel = await screen.findByRole("dialog");
    await waitFor(() => {
      expect(panel).toContainElement(document.activeElement as HTMLElement);
    });
    expect(within(panel).getByRole("combobox", { name: "Status" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /^Filter/ })).toHaveFocus();
    });
  });
});
