import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { SitterPage, SitterTask } from "../../api/sitters";
import { accessibilityProblems } from "../../test/axe";
import { renderApp } from "../../test/render";
import { server } from "../../test/server";

const water: SitterTask = {
  schedule_id: 1,
  plant: {
    id: 7,
    nickname: "Monty",
    location: "Living room",
    cover_thumbnail_url: null,
    sitter_note: "Water from the bottom",
  },
  care_type: { key: "water", name: "Water", icon: "droplet", counts_as_watering: true },
  day: "today",
  water_ml: 450,
  last_done_on: "2026-04-14",
};

const rotate: SitterTask = {
  schedule_id: 2,
  plant: { id: 8, nickname: "Fern", location: null, cover_thumbnail_url: null, sitter_note: "" },
  care_type: { key: "rotate", name: "Rotate", icon: "rotate", counts_as_watering: false },
  day: "tomorrow",
  water_ml: null,
  last_done_on: null,
};

const page: SitterPage = {
  sitter_name: "Ana",
  household_name: "Fern Gully",
  starts_on: "2026-04-15",
  ends_on: "2026-04-20",
  today: "2026-04-15",
  unit_system: "imperial",
  tasks: [water, rotate],
};

/** The fake server for the link `abc`, recording what was logged and taken back. */
function withLink(answer: SitterPage = page) {
  const sent: unknown[] = [];
  const undone: string[] = [];
  server.use(
    http.get("*/api/v1/sit/abc", () => HttpResponse.json(answer)),
    http.post("*/api/v1/sit/abc/care", async ({ request }) => {
      sent.push(await request.json());
      return HttpResponse.json(
        { event_id: 40 + sent.length, undo_until: new Date(Date.now() + 600_000).toISOString() },
        { status: 201 },
      );
    }),
    http.delete("*/api/v1/sit/abc/care/:id", ({ params }) => {
      undone.push(String(params.id));
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return { sent, undone };
}

function card(name: string): HTMLElement {
  return screen.getByText(name).closest("div.mantine-Paper-root") as HTMLElement;
}

describe("a plant sitter's page", () => {
  it("shows today's and tomorrow's care, with each plant's note, in the link's units", async () => {
    withLink();
    renderApp("/sit/abc");

    expect(await screen.findByRole("heading", { level: 1, name: "Hi Ana!" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Today" })).toBeVisible();
    const monty = card("Monty");
    expect(within(monty).getByText("Living room")).toBeVisible();
    expect(within(monty).getByText("Water: about 2 cups")).toBeVisible();
    expect(within(monty).getByText("Watered yesterday")).toBeVisible();
    expect(within(monty).getByText("Water from the bottom")).toBeVisible();
    expect(within(card("Fern")).getByText("Not done yet")).toBeVisible();
    // Its address holds the sitter's token: no referrer gives it away.
    expect(document.querySelector('meta[name="referrer"]')).toHaveAttribute(
      "content",
      "no-referrer",
    );
  });

  it("asks how the soil was before watering, and can undo it", async () => {
    const { sent, undone } = withLink();
    const { user } = renderApp("/sit/abc");

    await user.click(await within(await findCard("Monty")).findByRole("button", { name: "Water" }));
    await user.click(within(card("Monty")).getByRole("button", { name: "A little damp" }));

    expect(await within(card("Monty")).findByText("Done")).toBeVisible();
    // Not still waiting: it's done.
    expect(within(card("Monty")).getByRole("button", { name: "Undo" })).not.toHaveAttribute(
      "data-loading",
    );
    expect(sent).toEqual([{ schedule_id: 1, skipped: false, feedback: "just_right" }]);
    await user.click(within(card("Monty")).getByRole("button", { name: "Undo" }));
    expect(await within(card("Monty")).findByRole("button", { name: "Water" })).toBeVisible();
    expect(undone).toEqual(["41"]);
  });

  it("skips watering when the soil is still wet", async () => {
    const { sent } = withLink();
    const { user } = renderApp("/sit/abc");

    await user.click(await within(await findCard("Monty")).findByRole("button", { name: "Water" }));
    await user.click(within(card("Monty")).getByRole("button", { name: "Still wet: don't water" }));

    expect(await within(card("Monty")).findByText("Skipped")).toBeVisible();
    expect(sent).toEqual([{ schedule_id: 1, skipped: true, feedback: "still_wet" }]);
  });

  it("does other care in one tap, or skips it", async () => {
    const { sent } = withLink({ ...page, tasks: [rotate, { ...rotate, schedule_id: 3 }] });
    const { user } = renderApp("/sit/abc");

    const [first] = await screen.findAllByRole("button", { name: "Rotate" });
    await user.click(first as HTMLElement);
    await screen.findByText("Done");
    // Only the second plant's buttons are left.
    await user.click(screen.getByRole("button", { name: "Skip" }));

    await screen.findByText("Skipped");
    expect(sent).toEqual([
      { schedule_id: 2, skipped: false, feedback: null },
      { schedule_id: 3, skipped: true, feedback: null },
    ]);
  });

  it("keeps both when two plants are done at once", async () => {
    withLink({ ...page, tasks: [rotate, { ...rotate, schedule_id: 3 }] });
    const { user } = renderApp("/sit/abc");

    const [first, second] = await screen.findAllByRole("button", { name: "Rotate" });
    await Promise.all([user.click(first as HTMLElement), user.click(second as HTMLElement)]);

    expect(await screen.findAllByText("Done")).toHaveLength(2);
  });

  it.each([
    [
      403,
      "sitter_link_not_open_yet",
      { starts_on: "2026-04-20" },
      "This link opens on Apr 20, 2026",
    ],
    [410, "sitter_link_ended", {}, "This link has ended"],
    [404, "sitter_link_not_found", {}, "This link doesn't work"],
  ])("says why a link doesn't work (%i)", async (status, code, details, heading) => {
    server.use(
      http.get("*/api/v1/sit/abc", () =>
        HttpResponse.json({ error: { code, message: "", details } }, { status }),
      ),
    );

    renderApp("/sit/abc");

    expect(await screen.findByRole("heading", { level: 1, name: heading })).toBeVisible();
  });

  it("has no problems axe can find", async () => {
    withLink();
    renderApp("/sit/abc");
    await screen.findByRole("heading", { level: 1, name: "Hi Ana!" });

    expect(await accessibilityProblems()).toEqual([]);
  });
});

async function findCard(name: string): Promise<HTMLElement> {
  await screen.findByText(name);
  return card(name);
}
