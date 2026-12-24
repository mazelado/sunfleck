import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";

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

beforeEach(() => {
  sessionStorage.clear();
});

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

    await user.click(
      await within(await findCard("Monty")).findByRole("button", { name: "Watered: Monty" }),
    );
    await user.click(within(card("Monty")).getByRole("button", { name: "A little damp" }));

    expect(await within(card("Monty")).findByText("Done")).toBeVisible();
    // Not still waiting: it's done.
    expect(
      within(card("Monty")).getByRole("button", { name: "Undo: Water Monty" }),
    ).not.toHaveAttribute("data-loading");
    expect(sent).toEqual([{ schedule_id: 1, skipped: false, feedback: "just_right" }]);
    await user.click(within(card("Monty")).getByRole("button", { name: "Undo: Water Monty" }));
    expect(
      await within(card("Monty")).findByRole("button", { name: "Watered: Monty" }),
    ).toBeVisible();
    expect(undone).toEqual(["41"]);
  });

  it("can close the question about the soil, and keeps the keyboard's place", async () => {
    const { sent } = withLink();
    const { user } = renderApp("/sit/abc");

    await user.click(await screen.findByRole("button", { name: "Watered: Monty" }));
    expect(screen.getByRole("group", { name: "How was the soil?" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: "Watered: Monty" })).toBeVisible();
    expect(screen.getByRole("group", { name: "Water: Monty" })).toHaveFocus();
    expect(sent).toEqual([]);
  });

  it("still shows what was done after a reload, once it's off the server's list", async () => {
    let tasks = [rotate];
    withLink();
    server.use(http.get("*/api/v1/sit/abc", () => HttpResponse.json({ ...page, tasks })));
    const first = renderApp("/sit/abc");
    await first.user.click(await screen.findByRole("button", { name: "Rotated: Fern" }));
    await screen.findByText("Done");
    first.unmount();
    tasks = [];

    renderApp("/sit/abc");

    expect(await screen.findByText("Done")).toBeVisible();
    expect(screen.getByRole("button", { name: "Undo: Rotate Fern" })).toBeVisible();
  });

  it.each(["the sitter takes it back", "the household takes it back"])(
    "shows care as to do again after a reload, when %s",
    async (who) => {
      let tasks = [water];
      withLink();
      server.use(
        http.get("*/api/v1/sit/abc", () => HttpResponse.json({ ...page, tasks })),
        http.delete("*/api/v1/sit/abc/care/41", () => {
          tasks = [water];
          return new HttpResponse(null, { status: 204 });
        }),
      );
      const first = renderApp("/sit/abc");
      await first.user.click(await screen.findByRole("button", { name: "Watered: Monty" }));
      await first.user.click(screen.getByRole("button", { name: "A little damp" }));
      await screen.findByText("Done");
      first.unmount();
      tasks = who === "the sitter takes it back" ? [] : [water];

      const { user } = renderApp("/sit/abc");
      if (tasks.length === 0) {
        await user.click(await screen.findByRole("button", { name: "Undo: Water Monty" }));
      }

      expect(await screen.findByRole("button", { name: "Watered: Monty" })).toBeVisible();
      expect(screen.queryByText("Done")).not.toBeInTheDocument();
    },
  );

  it("says so when the link ends while the page is open", async () => {
    withLink({ ...page, tasks: [rotate] });
    const { user } = renderApp("/sit/abc");
    const done = await screen.findByRole("button", { name: "Rotated: Fern" });
    const ended = () =>
      HttpResponse.json(
        { error: { code: "sitter_link_ended", message: "", details: {} } },
        { status: 410 },
      );
    server.use(http.get("*/api/v1/sit/abc", ended), http.post("*/api/v1/sit/abc/care", ended));

    await user.click(done);

    expect(await screen.findByRole("heading", { name: "This link has ended" })).toBeVisible();
  });

  it("doesn't blame the link when Sunfleck has a problem", async () => {
    server.use(http.get("*/api/v1/sit/abc", () => new HttpResponse(null, { status: 502 })));
    const { user } = renderApp("/sit/abc");

    expect(
      await screen.findByRole("heading", { name: "The plants couldn't be loaded" }),
    ).toBeVisible();
    withLink();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Hi Ana!" })).toBeVisible();
  });

  it("skips watering when the soil is still wet", async () => {
    const { sent } = withLink();
    const { user } = renderApp("/sit/abc");

    await user.click(
      await within(await findCard("Monty")).findByRole("button", { name: "Watered: Monty" }),
    );
    await user.click(
      within(card("Monty")).getByRole("button", { name: "Still wet: I didn't water" }),
    );

    expect(await within(card("Monty")).findByText("Skipped")).toBeVisible();
    expect(sent).toEqual([{ schedule_id: 1, skipped: true, feedback: "still_wet" }]);
  });

  it("does other care in one tap, or skips it", async () => {
    const { sent } = withLink({ ...page, tasks: [rotate, { ...rotate, schedule_id: 3 }] });
    const { user } = renderApp("/sit/abc");

    const [first] = await screen.findAllByRole("button", { name: "Rotated: Fern" });
    await user.click(first as HTMLElement);
    await screen.findByText("Done");
    // Only the second plant's buttons are left.
    await user.click(screen.getByRole("button", { name: "Skip: Rotate Fern" }));

    await screen.findByText("Skipped");
    expect(sent).toEqual([
      { schedule_id: 2, skipped: false, feedback: null },
      { schedule_id: 3, skipped: true, feedback: null },
    ]);
  });

  it("keeps both when two plants are done at once", async () => {
    withLink({ ...page, tasks: [rotate, { ...rotate, schedule_id: 3 }] });
    const { user } = renderApp("/sit/abc");

    const [first, second] = await screen.findAllByRole("button", { name: "Rotated: Fern" });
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
