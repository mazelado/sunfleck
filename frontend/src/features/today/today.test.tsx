import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { onlineManager } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

import type { Me } from "../../api/accounts";
import { startCareQueue } from "../../api/careQueue";
import { noteReachable } from "../../api/reachable";
import { startKeptCare } from "../../api/keptCare";
import type { CareEvent, CareType } from "../../api/care";
import type { Location, Site } from "../../api/places";
import type { Task } from "../../api/today";
import { anyCareId } from "../../test/careId";
import { accessibilityProblems } from "../../test/axe";
import { renderApp, testQueryClient } from "../../test/render";
import { ada, builtinCareTypes, listOf, server, signInAs } from "../../test/server";
import { forgetLastTap } from "../../lib/isSecondTap";
import { addDays, groupBy } from "./grouping";

const gardener: Me = { ...ada, role: "gardener" };
const viewer: Me = { ...ada, role: "viewer" };

const home: Site = {
  id: 1,
  name: "Home",
  latitude: 52.37,
  longitude: 4.89,
  timezone: "Europe/Amsterdam",
  last_frost: null,
  first_frost: null,
  frost_source: null,
  frost_years: null,
  locations: [],
};
const kitchen: Location = {
  id: 11,
  site_id: 1,
  name: "Kitchen",
  kind: "indoor",
  temperature_min_c: null,
  temperature_max_c: null,
  humidity: null,
  exposure: null,
  bed_type: null,
  bed_width_cm: null,
  bed_length_cm: null,
  light_sources: [],
  light_estimate: false,
  light_now: null,
};
const [water, fertilize, , , mist] = builtinCareTypes;
if (!water || !fertilize || !mist) throw new Error("care types");

const livingRoom = { id: 10, name: "Living room", kind: "indoor" as const, site_id: 1 };

function task(
  scheduleId: number,
  plant: [number, string, string],
  careType: CareType,
  daysUntil: number,
  extra: Partial<Task> = {},
): Task {
  const [plantId, nickname, room] = plant;
  return {
    schedule_id: scheduleId,
    plant: {
      id: plantId,
      nickname,
      cover_thumbnail_url: null,
      location: { ...livingRoom, name: room, site_name: "Home" },
    },
    care_type: careType,
    mode: "predicted",
    interval_days: 7,
    due_on: addDays("2026-04-15", daysUntil),
    days_until: daysUntil,
    snoozed_until: null,
    water_ml: null,
    ...extra,
  };
}

const monty: [number, string, string] = [1, "Monty", "Living room"];
const fern: [number, string, string] = [2, "Fern", "Living room"];
const basil: [number, string, string] = [3, "Basil", "Kitchen"];

const tasks: Task[] = [
  task(11, monty, water, -2),
  task(12, fern, water, 0),
  task(13, basil, mist, 0),
  task(14, monty, fertilize, 1),
  task(15, fern, mist, 3),
];

function withToday(
  list: Task[] = tasks,
  unscheduled = 0,
  unscheduledPlantId: number | null = null,
) {
  server.use(
    http.get("*/api/v1/today", () =>
      HttpResponse.json({
        sites: [],
        tasks: list,
        warnings: [],
        unscheduled_plants: unscheduled,
        unscheduled_plant_id: unscheduledPlantId,
      }),
    ),
  );
}

function event(id: number, plantId: number): CareEvent {
  return {
    id,
    plant_id: plantId,
    care_type: water as CareType,
    performed_at: "2026-04-15T10:00:00Z",
    performed_by: null,
    sitter_name: "",
    notes: "",
    feedback: null,
    amount_ml: null,
    fertilizer: null,
    strength: null,
    skipped: false,
    estimated: false,
  };
}

describe("helpers", () => {
  it("adds days to dates, across months and years", () => {
    expect(addDays("2026-04-30", 1)).toBe("2026-05-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("groups in the order keys first appear", () => {
    expect([...groupBy([3, 1, 4, 1, 5], (n) => (n % 2 ? "odd" : "even"))]).toEqual([
      ["odd", [3, 1, 1, 5]],
      ["even", [4]],
    ]);
  });
});

describe("today's requests", () => {
  /** Count the requests to each path while the test runs. */
  function countRequests() {
    const counts: Record<string, number> = {};
    const count = ({ request }: { request: Request }) => {
      const path = new URL(request.url).pathname;
      counts[path] = (counts[path] ?? 0) + 1;
    };
    server.events.on("request:start", count);
    return {
      counts,
      stop: () => {
        server.events.removeListener("request:start", count);
      },
    };
  }

  it("asks for everything at once, and each thing once", async () => {
    signInAs(ada); // Garden and milestones on: every card's request.
    const cards = ["/api/v1/milestones", "/api/v1/seeds", "/api/v1/hardening-off"];
    const { counts, stop } = countRequests();
    // Today's own answer waits until the cards' requests have started: before, they started
    // only once it had come and the cards were drawn.
    let cardsAskedFirst = false;
    server.use(
      http.get("*/api/v1/today", async () => {
        for (let tries = 0; tries < 40 && !cards.every((path) => counts[path]); tries++) {
          await new Promise((resolve) => setTimeout(resolve, 25));
        }
        cardsAskedFirst = cards.every((path) => counts[path]);
        return HttpResponse.json({
          sites: [],
          tasks: [],
          warnings: [],
          unscheduled_plants: 0,
          unscheduled_plant_id: null,
        });
      }),
    );

    renderApp("/");

    expect(await screen.findByRole("heading", { name: "Today", level: 1 })).toBeVisible();
    await waitFor(() => {
      expect(counts["/api/v1/hardening-off"]).toBe(1);
    });
    stop();
    expect(cardsAskedFirst).toBe(true);
    for (const path of [
      "/api/v1/me",
      "/api/v1/today",
      "/api/v1/sites",
      "/api/v1/plants",
      ...cards,
    ]) {
      expect(counts[path], path).toBe(1);
    }
  });

  it("doesn't ask for cards it won't show", async () => {
    signInAs({
      ...ada,
      milestones: false,
      household: {
        id: 1,
        name: "Fern Gully",
        garden: false,
        collection: true,
        learn_water_amounts: true,
      },
    });
    const { counts, stop } = countRequests();

    renderApp("/");

    expect(await screen.findByRole("heading", { name: "Today", level: 1 })).toBeVisible();
    stop();
    expect(counts["/api/v1/today"]).toBe(1);
    for (const path of ["/api/v1/milestones", "/api/v1/seeds", "/api/v1/hardening-off"]) {
      expect(counts[path], path).toBeUndefined();
    }
  });
});

describe("today", () => {
  it("links straight to the one plant without a care schedule", async () => {
    signInAs(gardener);
    withToday([], 1, 7);

    renderApp("/");

    expect(await screen.findByText("1 plant has no care schedule yet.")).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Open it to add its suggested routine." }),
    ).toHaveAttribute("href", "/plants/7");
  });

  it("lists care that's due by location, then what's coming up", async () => {
    signInAs(gardener);
    withToday(tasks, 2);

    renderApp("/");

    expect(await screen.findByRole("heading", { name: "Today" })).toBeVisible();
    // How many need care today, beside the title.
    expect(screen.getByText("to do").parentElement).toHaveTextContent(/^3to do$/);
    expect(screen.getByText("2 plants have no care schedule yet.")).toBeVisible();
    // Several: to the list, showing only those.
    expect(
      screen.getByRole("link", { name: "Show them, to add their suggested routines." }),
    ).toHaveAttribute("href", "/plants?needs_routine=true");
    // With one place, groups are named by room alone.
    const livingRoomGroup = screen.getByText("Living room").closest("div.mantine-Paper-root");
    const kitchen = screen.getByText("Kitchen").closest("div.mantine-Paper-root");
    if (!(livingRoomGroup instanceof HTMLElement) || !(kitchen instanceof HTMLElement)) {
      throw new Error("groups");
    }
    expect(within(livingRoomGroup).getByText("2 days overdue")).toBeVisible();
    expect(within(livingRoomGroup).getByText("Due today")).toBeVisible();
    expect(within(kitchen).getByRole("link", { name: "Basil" })).toHaveAttribute(
      "href",
      "/plants/3",
    );
    // Coming up, by day.
    expect(screen.getByText("Tomorrow")).toBeVisible();
    expect(screen.getAllByRole("link", { name: "Monty" })).toHaveLength(2);
  });

  it("names the place too when the household has more than one", async () => {
    signInAs(gardener);
    withToday(tasks, 2);
    const place = (id: number, name: string) => ({
      id,
      name,
      latitude: 52.37,
      longitude: 4.89,
      timezone: "Europe/Amsterdam",
      last_frost: null,
      first_frost: null,
      frost_source: null,
      frost_years: null,
      locations: [],
    });
    server.use(
      http.get("*/api/v1/sites", () =>
        HttpResponse.json([place(1, "Home"), place(2, "Allotment")]),
      ),
    );

    renderApp("/");

    expect(await screen.findByText("Home · Living room")).toBeVisible();
    expect(screen.getByText("Home · Kitchen")).toBeVisible();
  });

  it("marks care done with one tap, and undoes it", async () => {
    signInAs(gardener);
    withToday();
    let logged: unknown = null;
    let deleted = false;
    server.use(
      http.post("*/api/v1/plants/1/care-events", async ({ request }) => {
        logged = await request.json();
        return HttpResponse.json(event(99, 1), { status: 201 });
      }),
      http.delete("*/api/v1/care-events/99", () => {
        deleted = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = renderApp("/");

    await user.click(await screen.findByRole("button", { name: "Done: Water Monty" }));

    await waitFor(() => {
      expect(logged).toEqual({
        care_type_id: water.id,
        notes: "",
        skipped: false,
        client_id: anyCareId,
      });
    });
    await user.click(await screen.findByRole("button", { name: "Undo" }));
    await waitFor(() => {
      expect(deleted).toBe(true);
    });
  });

  it("confirms before the list has loaded again, without offering the care twice", async () => {
    signInAs(gardener);
    withToday();
    const { user } = renderApp("/");
    const done = await screen.findByRole("button", { name: "Done: Water Monty" });
    const row = done.closest("li");
    // From here on, the list is only answered when told to.
    let answer = () => {};
    const waiting = new Promise<void>((resolve) => {
      answer = resolve;
    });
    server.use(
      http.get("*/api/v1/today", async () => {
        await waiting;
        return undefined; // on to the usual answer
      }),
      http.post("*/api/v1/plants/1/care-events", () =>
        HttpResponse.json(event(99, 1), { status: 201 }),
      ),
      http.delete("*/api/v1/care-events/99", () => new HttpResponse(null, { status: 204 })),
    );

    await user.click(done);

    const undo = await screen.findByRole("button", { name: "Undo" });
    expect(row).toHaveAttribute("data-leaving");
    expect(done).toHaveAttribute("data-loading");

    // Undone meanwhile, it's to do again, in the same place.
    await user.click(undo);
    answer();
    await waitFor(() => {
      expect(row).not.toHaveAttribute("data-leaving");
    });
    expect(row).toBeInTheDocument();
    expect(done).not.toHaveAttribute("data-loading");
  });

  it("says when Undo didn't work, and offers it again", async () => {
    signInAs(gardener);
    withToday();
    let answers = 0;
    server.use(
      http.post("*/api/v1/plants/1/care-events", () =>
        HttpResponse.json(event(99, 1), { status: 201 }),
      ),
      http.delete("*/api/v1/care-events/99", () => {
        answers += 1;
        return answers === 1 ? HttpResponse.error() : new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = renderApp("/");

    await user.click(await screen.findByRole("button", { name: "Done: Water Monty" }));
    await user.click(await screen.findByRole("button", { name: "Undo" }));

    expect(await screen.findByText(/can't be reached/)).toBeVisible();
    await user.click(await screen.findByRole("button", { name: "Undo" }));
    expect(await screen.findByText("Undone: “Watered: Monty”.")).toBeVisible();
    expect(answers).toBe(2);
  });

  it("records care tapped without a network when it was tapped, not when it's sent", async () => {
    signInAs(gardener);
    withToday();
    let logged: unknown = null;
    server.use(
      http.post("*/api/v1/plants/1/care-events", async ({ request }) => {
        logged = await request.json();
        return HttpResponse.json(event(99, 1), { status: 201 });
      }),
    );
    const { user } = renderApp("/");
    const done = await screen.findByRole("button", { name: "Done: Water Monty" });
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-05-01T10:00:00Z"));
      onlineManager.setOnline(false);
      await user.click(done);
      // The request waits for the network, which comes back 20 minutes later.
      vi.setSystemTime(new Date("2026-05-01T10:20:00Z"));
      expect(logged).toBeNull();
      onlineManager.setOnline(true);

      await waitFor(() => {
        expect(logged).toEqual({
          care_type_id: water.id,
          notes: "",
          skipped: false,
          performed_at: "2026-05-01T10:00:00.000Z",
          client_id: anyCareId,
        });
      });
    } finally {
      onlineManager.setOnline(true);
      vi.useRealTimers();
    }
  });

  it("adds details to care done in one tap, after its row has gone", async () => {
    signInAs(gardener);
    withToday();
    let updated: Record<string, unknown> = {};
    server.use(
      http.post("*/api/v1/plants/1/care-events", () =>
        HttpResponse.json(event(99, 1), { status: 201 }),
      ),
      http.get("*/api/v1/plants/1/schedules", () => HttpResponse.json([])),
      http.put("*/api/v1/care-events/99", async ({ request }) => {
        updated = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(event(99, 1));
      }),
    );
    const { user } = renderApp("/");

    await user.click(await screen.findByRole("button", { name: "Done: Water Monty" }));
    const toast = (await screen.findByText("Watered: Monty")).closest(".mantine-Notification-root");
    if (!(toast instanceof HTMLElement)) throw new Error("No confirmation");
    await user.click(within(toast).getByRole("button", { name: "Add details or another day…" }));

    const dialog = await screen.findByRole("dialog", { name: "Edit care" });
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(updated).toMatchObject({ care_type_id: water.id });
    });
  });

  it("doesn't offer details for care skipped", async () => {
    signInAs(gardener);
    withToday();
    server.use(
      http.post("*/api/v1/plants/1/care-events", () =>
        HttpResponse.json({ ...event(99, 1), skipped: true }, { status: 201 }),
      ),
    );
    const { user } = renderApp("/");

    await user.click(await screen.findByRole("button", { name: "Later: Water Monty" }));
    await user.click(await screen.findByRole("menuitem", { name: /^Skip this time/ }));

    expect(await screen.findByRole("button", { name: "Undo" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Add details or another day…" })).toBeNull();
  });

  it("keeps care done while Sunfleck can't be reached, and sends it once when it can", async () => {
    signInAs(gardener);
    withToday();
    const sent: unknown[] = [];
    server.use(http.post("*/api/v1/plants/1/care-events", () => HttpResponse.error()));
    const { user } = renderApp("/");

    await user.click(await screen.findByRole("button", { name: "Done: Water Monty" }));

    expect(
      await screen.findByText(/^Watered: Monty\. Kept on this phone: it's sent when/),
    ).toBeVisible();
    expect(await screen.findByText("Offline · 1 care waiting to send")).toBeVisible();
    // Done, but not sent: no Done button to tap twice.
    expect(screen.getByText("Waiting to send")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Done: Water Monty" })).toBeNull();
    // It no longer counts as due: only Fern's water and Basil's mist do.
    expect(screen.queryByText("2 days overdue")).toBeNull();
    expect(screen.getByText("to do").previousSibling).toHaveTextContent("2");

    // Sunfleck can be reached again (the phone says its network is back).
    server.use(
      http.post("*/api/v1/plants/1/care-events", async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json(event(99, 1), { status: 201 });
      }),
    );
    window.dispatchEvent(new Event("online"));

    await waitFor(() => {
      expect(screen.queryByText("Waiting to send")).toBeNull();
    });
    expect(sent).toEqual([
      expect.objectContaining({ care_type_id: water.id, client_id: anyCareId }),
    ]);
    expect(screen.queryByText(/waiting to send|Sending/)).toBeNull();
  });

  it("undoes care that's kept and not sent yet", async () => {
    signInAs(gardener);
    withToday();
    let sent = 0;
    server.use(http.post("*/api/v1/plants/1/care-events", () => HttpResponse.error()));
    const { user } = renderApp("/");
    await user.click(await screen.findByRole("button", { name: "Done: Water Monty" }));
    expect(await screen.findByText("Waiting to send")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Undo" }));

    // Due again, and never sent.
    expect(await screen.findByRole("button", { name: "Done: Water Monty" })).toBeVisible();
    expect(screen.getByText("2 days overdue")).toBeVisible();
    server.use(
      http.post("*/api/v1/plants/1/care-events", () => {
        sent += 1;
        return HttpResponse.json(event(99, 1), { status: 201 });
      }),
    );
    window.dispatchEvent(new Event("online"));
    await waitFor(() => {
      expect(screen.queryByText(/^Offline/)).toBeNull();
    });
    expect(sent).toBe(0);
  });

  it("keeps care done while a proxy answers for Sunfleck, as it restarts", async () => {
    signInAs(gardener);
    withToday();
    server.use(
      http.post(
        "*/api/v1/plants/1/care-events",
        () =>
          new HttpResponse("<html>502 Bad Gateway</html>", {
            status: 502,
            headers: { "Content-Type": "text/html" },
          }),
      ),
    );
    const { user } = renderApp("/");

    await user.click(await screen.findByRole("button", { name: "Done: Water Monty" }));

    expect(
      await screen.findByText(/^Watered: Monty\. Kept on this phone: it's sent when/),
    ).toBeVisible();
    expect(screen.getByText("Waiting to send")).toBeVisible();
    expect(screen.queryByText(/Something went wrong/)).toBeNull();
  });

  it("keeps care done for a whole room, and doesn't offer it again", async () => {
    signInAs(gardener);
    withToday();
    server.use(http.post("*/api/v1/care-events/bulk", () => HttpResponse.error()));
    const { user } = renderApp("/");

    await user.click(await screen.findByRole("button", { name: "Water all 2 in Living room" }));

    expect(await screen.findByText("Offline · 2 cares waiting to send")).toBeVisible();
    expect(screen.getAllByText("Waiting to send")).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "Water all 2 in Living room" })).toBeNull();
  });

  it("sends care kept from before the app was closed", async () => {
    localStorage.clear();
    signInAs(gardener);
    withToday();
    server.use(http.post("*/api/v1/plants/1/care-events", () => HttpResponse.error()));
    const before = testQueryClient();
    startCareQueue(before);
    const stopKeeping = startKeptCare(before);
    const first = renderApp("/", before);
    await first.user.click(await screen.findByRole("button", { name: "Done: Water Monty" }));
    expect(await screen.findByText("Waiting to send")).toBeVisible();
    first.unmount();
    stopKeeping();

    // Opened again, and Sunfleck can be reached.
    const sent: unknown[] = [];
    server.use(
      http.post("*/api/v1/plants/1/care-events", async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json(event(99, 1), { status: 201 });
      }),
    );
    noteReachable(true);
    const after = testQueryClient();
    startCareQueue(after);
    const stop = startKeptCare(after);
    renderApp("/", after);

    await waitFor(() => {
      expect(sent).toHaveLength(1);
    });
    expect(sent[0]).toMatchObject({ care_type_id: water.id, client_id: anyCareId });
    await waitFor(() => {
      expect(localStorage.getItem(`sunfleck-kept-care-${String(gardener.id)}`)).toBeNull();
    });
    stop();
  });

  it("lists care Sunfleck refused when it was finally sent, to send again or discard", async () => {
    localStorage.clear();
    signInAs(gardener);
    withToday();
    server.use(http.post("*/api/v1/plants/1/care-events", () => HttpResponse.error()));
    const client = testQueryClient();
    startCareQueue(client);
    const stop = startKeptCare(client);
    const { user } = renderApp("/", client);
    await user.click(await screen.findByRole("button", { name: "Done: Water Monty" }));
    expect(await screen.findByText("Waiting to send")).toBeVisible();

    // Refused, for two reasons in turn, then accepted.
    let refused: string | null = "permission_denied";
    server.use(
      http.post("*/api/v1/plants/1/care-events", () =>
        refused
          ? HttpResponse.json({ error: { code: refused, message: "No." } }, { status: 403 })
          : HttpResponse.json(event(99, 1), { status: 201 }),
      ),
    );
    act(() => {
      noteReachable(true);
    });
    await user.click(await screen.findByRole("link", { name: "See why" }));
    expect(await screen.findByRole("heading", { name: "Not sent" })).toBeVisible();
    expect(
      screen.getByText("Your role in the household doesn't allow logging care."),
    ).toBeVisible();

    // Sent again: accepted, it's gone, and the keyboard is back at the top.
    refused = null;
    await user.click(await screen.findByRole("button", { name: "Send again: Watered · Monty" }));
    expect(await screen.findByText("All care was sent.")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Not sent" })).toHaveFocus();
    stop();
  });

  it("doesn't offer to send care again for a plant that's gone, and says it was a skip", async () => {
    localStorage.setItem(
      `sunfleck-kept-care-${String(gardener.id)}`,
      JSON.stringify([
        {
          care: {
            plantId: 1,
            plantNames: ["Monty"],
            care: {
              body: { care_type_id: water.id, notes: "", skipped: true },
              at: Date.now(),
              id: "6f1c2a52-8a39-4c39-9d43-0d4a8f1f0a11",
            },
          },
          notSent: { code: "plant_not_found", message: "This plant doesn't exist." },
        },
      ]),
    );
    signInAs(gardener);
    renderApp("/care/not-sent");

    expect(await screen.findByText("Skipped: Water · Monty")).toBeVisible();
    expect(screen.getByText("Monty was deleted, so this care couldn't be added.")).toBeVisible();
    expect(screen.queryByRole("button", { name: /Send again/ })).not.toBeInTheDocument();
    localStorage.clear();
  });

  it("discards care Sunfleck refused", async () => {
    localStorage.clear();
    signInAs(gardener);
    withToday();
    server.use(http.post("*/api/v1/plants/1/care-events", () => HttpResponse.error()));
    const client = testQueryClient();
    startCareQueue(client);
    const stop = startKeptCare(client);
    const { user } = renderApp("/", client);
    await user.click(await screen.findByRole("button", { name: "Done: Water Monty" }));
    expect(await screen.findByText("Waiting to send")).toBeVisible();
    server.use(
      http.post("*/api/v1/plants/1/care-events", () =>
        HttpResponse.json(
          { error: { code: "permission_denied", message: "Your role doesn't allow this." } },
          { status: 403 },
        ),
      ),
    );
    act(() => {
      noteReachable(true);
    });
    await user.click(await screen.findByRole("link", { name: "See why" }));
    expect(
      await screen.findByText("Your role in the household doesn't allow logging care."),
    ).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Discard" }));
    const question = await screen.findByRole("dialog", { name: "Discard this care?" });
    await user.click(within(question).getByRole("button", { name: "Discard" }));

    expect(await screen.findByText("All care was sent.")).toBeVisible();
    expect(localStorage.getItem(`sunfleck-kept-care-${String(gardener.id)}`)).toBeNull();
    stop();
  });

  it("waters everything in a room at once", async () => {
    signInAs(gardener);
    withToday();
    let sent: unknown = null;
    server.use(
      http.post("*/api/v1/care-events/bulk", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json([event(1, 1), event(2, 2)], { status: 201 });
      }),
    );
    const { user } = renderApp("/");

    // Only the living room has more than one plant needing the same care.
    expect(await screen.findAllByRole("button", { name: /all \d/ })).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Water all 2 in Living room" }));

    await waitFor(() => {
      expect(sent).toEqual({
        plant_ids: [1, 2],
        care_type_id: water.id,
        notes: "",
        skipped: false,
        client_id: anyCareId,
      });
    });
    expect(await screen.findByText("Watered: 2 plants")).toBeVisible();
    // Its close button has a name for screen readers.
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  });

  it("asks how the soil was, in the message after watering", async () => {
    signInAs(gardener);
    withToday();
    const answers: unknown[] = [];
    server.use(
      http.post("*/api/v1/plants/:plantId/care-events", ({ params }) =>
        HttpResponse.json(event(90 + Number(params.plantId), Number(params.plantId)), {
          status: 201,
        }),
      ),
      http.put("*/api/v1/care-events/:id", async ({ request, params }) => {
        answers.push([params.id, ((await request.json()) as { feedback: string }).feedback]);
        return HttpResponse.json(event(Number(params.id), 2));
      }),
    );
    const { user } = renderApp("/");
    const question = { name: /^How was the soil when you watered/ };

    await user.click(await screen.findByRole("button", { name: "Done: Water Monty" }));
    expect(await screen.findByRole("group", question)).toBeVisible();
    forgetLastTap();
    await user.click(screen.getByRole("button", { name: /^Done: Water (?!Monty)/ }));

    // The earlier message is short now, and can still be undone.
    await waitFor(() => {
      expect(screen.getAllByRole("button", { name: "Undo" })).toHaveLength(2);
    });
    expect(screen.getByText("Watered: Monty")).toBeVisible();
    const group = screen.getByRole("group", question);
    await user.click(within(group).getByText("Still wet"));

    expect(await screen.findByText(/^Noted: your answers help/)).toBeVisible();
    expect(answers).toEqual([["92", "still_wet"]]);
    await waitFor(() => {
      expect(screen.queryByRole("group", question)).not.toBeInTheDocument();
    });
  });

  it("asks about each plant's soil after watering a room", async () => {
    signInAs(gardener);
    withToday();
    const answers: unknown[] = [];
    server.use(
      http.post("*/api/v1/care-events/bulk", () =>
        HttpResponse.json([event(1, 1), event(2, 2)], { status: 201 }),
      ),
      http.put("*/api/v1/care-events/:id", async ({ request, params }) => {
        answers.push([params.id, ((await request.json()) as { feedback: string }).feedback]);
        return HttpResponse.json(event(Number(params.id), Number(params.id)));
      }),
    );
    const { user } = renderApp("/");

    await user.click(await screen.findByRole("button", { name: "Water all 2 in Living room" }));
    await user.click(await screen.findByRole("button", { name: "How was the soil?" }));
    const dialog = await screen.findByRole("dialog", { name: "How was the soil?" });
    expect(within(dialog).getByText("Monty")).toBeVisible();

    await user.click(within(dialog).getAllByText("Too dry")[0] as HTMLElement);
    expect(await within(dialog).findByText("Noted")).toBeVisible();
    await user.click(within(dialog).getByText("Just right"));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(answers).toEqual([
      ["1", "too_dry"],
      ["2", "just_right"],
    ]);
  });

  it("snoozes and skips care", async () => {
    signInAs(gardener);
    withToday();
    let snoozed: unknown = null;
    let skipped: unknown = null;
    server.use(
      http.put("*/api/v1/care-schedules/11/snooze", async ({ request }) => {
        snoozed = await request.json();
        return HttpResponse.json({});
      }),
      http.post("*/api/v1/plants/2/care-events", async ({ request }) => {
        skipped = await request.json();
        return HttpResponse.json(event(5, 2), { status: 201 });
      }),
    );
    const { user } = renderApp("/");

    await user.click(await screen.findByRole("button", { name: "Later: Water Monty" }));
    await user.click(await screen.findByRole("menuitem", { name: "Snooze for 3 days" }));
    // Counted from the plant's today: Monty's water was due two days ago, on Apr 13.
    await waitFor(() => {
      expect(snoozed).toEqual({ until: "2026-04-18" });
    });

    await user.click(screen.getByRole("button", { name: "Later: Water Fern" }));
    await user.click(await screen.findByRole("menuitem", { name: /^Skip this time/ }));
    await waitFor(() => {
      expect(skipped).toEqual({
        care_type_id: water.id,
        notes: "",
        skipped: true,
        client_id: anyCareId,
      });
    });
  });

  it("snoozes until a day chosen in a dialog", async () => {
    signInAs(gardener);
    withToday();
    let snoozed: unknown = null;
    server.use(
      http.put("*/api/v1/care-schedules/11/snooze", async ({ request }) => {
        snoozed = await request.json();
        return HttpResponse.json({});
      }),
    );
    const { user } = renderApp("/");

    await user.click(await screen.findByRole("button", { name: "Later: Water Monty" }));
    await user.click(await screen.findByRole("menuitem", { name: "Snooze until a day…" }));
    const dialog = await screen.findByRole("dialog", { name: "Snooze care for Monty" });
    // The menu just offered these.
    expect(within(dialog).queryByText("In 3 days")).toBeNull();
    // Tomorrow, where the plant is: not on this device's calendar.
    expect(within(dialog).getByLabelText("Until")).toHaveValue("2026-04-16");
    fireEvent.change(within(dialog).getByLabelText("Until"), { target: { value: "2026-04-20" } });
    await user.click(within(dialog).getByRole("button", { name: "Snooze" }));

    await waitFor(() => {
      expect(snoozed).toEqual({ until: "2026-04-20" });
    });
  });

  it("only offers snoozes that put care off", async () => {
    signInAs(gardener);
    withToday();
    const { user } = renderApp("/");

    // Fern's mist is due in 3 days: only a week's snooze puts it off.
    await user.click(await screen.findByRole("button", { name: "Later: Mist Fern" }));
    expect(await screen.findByRole("menuitem", { name: "Snooze for a week" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Snooze until tomorrow" })).toBeNull();
    expect(screen.queryByRole("menuitem", { name: "Snooze for 3 days" })).toBeNull();
  });

  it("opens Later from the keyboard and gives focus back when it closes", async () => {
    signInAs(gardener);
    withToday();
    const { user } = renderApp("/");

    const later = await screen.findByRole("button", { name: "Later: Water Monty" });
    expect(later).toHaveAttribute("aria-expanded", "false");
    later.focus();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("menuitem", { name: /^Skip this time/ })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("menuitem", { name: /^Skip this time/ })).toBeNull();
    });
    expect(screen.getByRole("button", { name: "Later: Water Monty" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("menuitem", { name: /^Skip this time/ })).toBeInTheDocument();
  });

  it("says how much water, and when skipped care comes back", async () => {
    signInAs(gardener);
    withToday([task(11, monty, water, -2, { water_ml: 150, interval_days: 14 })]);
    const { user } = renderApp("/");

    expect(await screen.findByText("Water: about 150 ml")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Later: Water Monty" }));
    // Two weeks from the plant's today, April 15.
    expect(await screen.findByRole("menuitem", { name: /^Skip this time/ })).toHaveTextContent(
      "Next around Apr 29, 2026",
    );
    // Snoozing comes first: skipping puts care off for longest.
    expect(screen.getAllByRole("menuitem")[0]).toHaveTextContent("Snooze until tomorrow");
  });

  it("moves focus to the next row when a row's care is done from the keyboard", async () => {
    signInAs(gardener);
    withToday();
    server.use(
      http.post("*/api/v1/plants/1/care-events", () =>
        HttpResponse.json(event(99, 1), { status: 201 }),
      ),
    );
    const { user } = renderApp("/");
    const done = await screen.findByRole("button", { name: "Done: Water Monty" });
    expect(document.title).toBe("Today · Sunfleck");

    done.focus();
    await user.keyboard("{Enter}");

    // The row, not its Done button: a second Enter doesn't water Fern.
    await waitFor(() => {
      expect(document.activeElement?.tagName).toBe("LI");
    });
    expect(within(document.activeElement as HTMLElement).getByText("Fern")).toBeVisible();
  });

  it("gives focus back to Later when the snooze dialog closes", async () => {
    signInAs(gardener);
    withToday();
    const { user } = renderApp("/");

    await user.click(await screen.findByRole("button", { name: "Later: Water Monty" }));
    await user.click(await screen.findByRole("menuitem", { name: "Snooze until a day…" }));
    const dialog = await screen.findByRole("dialog", { name: "Snooze care for Monty" });
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

    expect(screen.getByRole("button", { name: "Later: Water Monty" })).toHaveFocus();
  });

  it("folds away most of a long week", async () => {
    signInAs(gardener);
    withToday(
      Array.from({ length: 8 }, (_, index) =>
        task(20 + index, [index + 1, `Plant ${String(index + 1)}`, "Kitchen"], water, index + 1),
      ),
    );
    const { user } = renderApp("/");

    expect(await screen.findByText("Plant 5")).toBeVisible();
    expect(screen.queryByText("Plant 6")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Show all 8" }));
    expect(screen.getByText("Plant 8")).toBeVisible();
  });

  it("offers to try again when it can't be loaded", async () => {
    signInAs(gardener);
    server.use(http.get("*/api/v1/today", () => HttpResponse.json({}, { status: 500 })));
    const { user } = renderApp("/");

    const again = await screen.findByRole("button", { name: "Try again" });
    withToday();
    await user.click(again);

    expect(await screen.findByText("Needs care")).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: "Today" })).toBeVisible();
  });

  it("tells a Viewer who marks care done", async () => {
    signInAs(viewer);
    withToday();
    renderApp("/");

    expect(await screen.findByText(/^Gardeners and Admins mark care done/)).toBeVisible();
    expect(screen.queryByRole("button", { name: /^Done/ })).toBeNull();
  });

  it("shows snoozed care", async () => {
    signInAs(gardener);
    withToday([task(11, monty, water, 0, { snoozed_until: "2026-04-15" })]);

    renderApp("/");

    expect(await screen.findByText("Snoozed")).toBeVisible();
  });

  it("is read-only for viewers", async () => {
    signInAs({ ...ada, role: "viewer" });
    withToday();

    renderApp("/");

    expect(await screen.findByText("2 days overdue")).toBeVisible();
    expect(screen.queryByRole("button", { name: /^Done/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /all \d/ })).not.toBeInTheDocument();
  });

  it("shows each site's weather, with frost warnings", async () => {
    signInAs({ ...gardener, unit_system: "imperial" });
    server.use(
      http.get("*/api/v1/plants", () => HttpResponse.json({ items: [], count: 3 })),
      http.get("*/api/v1/today", () =>
        HttpResponse.json({
          sites: [
            {
              site_id: 1,
              site_name: "Home",
              today: "2026-04-15",
              plugin_id: "weather_openmeteo",
              attribution: "Weather data by Open-Meteo.com",
              updated_at: "2026-04-15T10:00:00Z",
              temperature_c: 13.4,
              today_min_c: 6,
              today_max_c: 15,
              precipitation_mm: 5.08,
              weather_code: 61,
              alerts: [{ kind: "frost", on: "2026-04-17", details: { min_c: -1 } }],
            },
          ],
          tasks: [],
          warnings: [],
          unscheduled_plants: 0,
          unscheduled_plant_id: null,
        }),
      ),
    );

    renderApp("/");

    expect(await screen.findByText(/Rain, 56°F/)).toBeVisible();
    expect(screen.getByText("Today: 43°F to 59°F · 0.2 in rain")).toBeVisible();
    expect(
      screen.getByText(
        "Frost likely tomorrow night (low of 30°F). Bring tender plants in, or cover them.",
      ),
    ).toBeVisible();
    // Nothing to water, but not "all caught up" with frost on the way.
    expect(screen.getByText(/^No care is due today, but see the weather warning/)).toBeVisible();
    expect(screen.getByRole("link", { name: "Weather data by Open-Meteo.com" })).toHaveAttribute(
      "href",
      "https://open-meteo.com/",
    );
  });

  it("gives the date at home, not on this device", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-05-01T23:30:00Z") });
    try {
      signInAs(gardener);
      withToday();
      server.use(
        http.get("*/api/v1/sites", () => HttpResponse.json([{ ...home, timezone: "Asia/Tokyo" }])),
      );
      renderApp("/");

      expect(await screen.findByText("Saturday, May 2")).toBeVisible();
    } finally {
      vi.useRealTimers();
    }
  });

  it("says what to sow or plant out in the garden now", async () => {
    signInAs(gardener);
    withToday();
    server.use(
      http.get("*/api/v1/seeds", () => HttpResponse.json(listOf([{ id: 1, name: "Tomato" }]))),
      http.get("*/api/v1/calendar", () =>
        HttpResponse.json({
          site_id: 1,
          site_name: "Home",
          frost: "known",
          today: "2027-02-20",
          entries: [
            {
              seed_id: 1,
              name: "Tomato",
              action: "sow_indoors",
              starts_on: "2027-02-18",
              ends_on: "2027-03-04",
            },
            {
              seed_id: 2,
              name: "Lettuce",
              action: "sow_outdoors",
              starts_on: "2027-02-01",
              ends_on: "2027-03-01",
            },
            // Not yet, and harvests aren't announced here.
            {
              seed_id: 3,
              name: "Radish",
              action: "sow_outdoors",
              starts_on: "2027-03-18",
              ends_on: "2027-06-10",
            },
            {
              seed_id: 4,
              name: "Garlic",
              action: "harvest",
              starts_on: "2027-02-01",
              ends_on: "2027-03-01",
            },
          ],
        }),
      ),
    );
    renderApp("/");

    expect(
      await screen.findByText(/In the garden now: Sow Tomato indoors and Sow Lettuce outdoors\./),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "See the sowing calendar" })).toHaveAttribute(
      "href",
      "/plants/seeds",
    );
  });

  it("shows a new household its first steps, one at a time", async () => {
    signInAs(gardener);
    withToday([]);
    let sites: Site[] = [];
    server.use(http.get("*/api/v1/sites", () => HttpResponse.json(sites)));

    const first = renderApp("/");
    const steps = await screen.findByRole("region", { name: "Getting started" });
    expect(await accessibilityProblems(steps)).toEqual([]);
    expect(within(steps).getAllByRole("listitem")).toHaveLength(3);
    // Into the step-by-step flow, which starts where the household is.
    expect(within(steps).getByRole("link", { name: "Add a home or garden" })).toHaveAttribute(
      "href",
      "/welcome",
    );
    // Only the next step has a button, and there's no empty list of care.
    expect(within(steps).getAllByRole("link")).toHaveLength(1);
    expect(screen.queryByText("All caught up. Nothing needs care today.")).not.toBeInTheDocument();
    first.unmount();

    // With a place, its first location is next.
    sites = [{ ...home, id: 3, locations: [] }];
    const second = renderApp("/");
    expect(await screen.findByRole("link", { name: "Add a room or spot" })).toHaveAttribute(
      "href",
      "/welcome",
    );
    expect(screen.getByText(/Add your home or garden/)).toHaveTextContent("(done)");
    second.unmount();

    // Then a plant.
    sites = [{ ...home, id: 3, locations: [{ ...kitchen, id: 30 }] }];
    renderApp("/");
    expect(await screen.findByRole("link", { name: "Add a plant" })).toHaveAttribute(
      "href",
      "/welcome",
    );
  });

  it("only describes the first steps to viewers", async () => {
    signInAs(viewer);
    withToday([]);

    renderApp("/");

    const steps = await screen.findByRole("region", { name: "Getting started" });
    expect(within(steps).getByText(/An Admin or Gardener/)).toBeVisible();
    expect(within(steps).queryByRole("link")).not.toBeInTheDocument();
  });

  it("says all is done once the household has plants", async () => {
    signInAs(gardener);
    withToday([]);
    server.use(http.get("*/api/v1/plants", () => HttpResponse.json({ items: [], count: 3 })));

    renderApp("/");

    expect(await screen.findByText("All caught up. Nothing needs care today.")).toBeVisible();
    expect(screen.queryByRole("region", { name: "Getting started" })).not.toBeInTheDocument();
  });
});
