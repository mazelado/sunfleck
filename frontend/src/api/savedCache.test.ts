import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { deleteSavedCache, startSavedCache } from "./savedCache";

const KEY = "sunfleck-saved-cache";
/** A mutation's state while it waits to be sent. */
const keptState = {
  context: undefined,
  data: undefined,
  error: null,
  failureCount: 1,
  failureReason: null,
  isPaused: true,
  status: "pending",
  submittedAt: 1,
};
const stops: (() => void)[] = [];

async function started() {
  const client = new QueryClient();
  stops.push(await startSavedCache(client));
  return client;
}

/** Wait for the cache to be saved (at most once a second) with `check` true of it. */
async function savedWith(check: (saved: string) => boolean) {
  await vi.waitFor(
    () => {
      const saved = localStorage.getItem(KEY);
      expect(saved !== null && check(saved)).toBe(true);
    },
    { timeout: 3000 },
  );
}

describe("the saved cache", () => {
  beforeEach(() => {
    localStorage.clear();
  });
  afterEach(() => {
    for (const stop of stops.splice(0)) stop();
  });

  it("keeps the household's plants and places for the person signed in, and nothing else", async () => {
    const first = await started();
    first.setQueryData(["setup"], { needs_setup: false });
    first.setQueryData(["me"], { id: 1 });
    first.setQueryData(["plants", "today", 7], { tasks: ["water Monty"] });
    first.setQueryData(["sites"], [{ id: 2 }]);
    first.setQueryData(["household", "members"], [{ id: 1 }]);
    await savedWith((saved) => saved.includes("water Monty"));

    const next = await started();
    expect(next.getQueryData(["setup"])).toEqual({ needs_setup: false });
    expect(next.getQueryData(["me"])).toEqual({ id: 1 });
    expect(next.getQueryData(["plants", "today", 7])).toEqual({ tasks: ["water Monty"] });
    expect(next.getQueryData(["sites"])).toEqual([{ id: 2 }]);
    expect(next.getQueryData(["household", "members"])).toBeUndefined();
  });

  it("keeps only the setup check while nobody is signed in", async () => {
    const client = await started();
    client.setQueryData(["me"], null);
    client.setQueryData(["plants", "today", 7], { tasks: ["water Monty"] });
    client.setQueryData(["setup"], { needs_setup: false });
    await savedWith((saved) => saved.includes("needs_setup"));

    const next = await started();
    expect(next.getQueryData(["setup"])).toEqual({ needs_setup: false });
    expect(next.getQueryData(["plants", "today", 7])).toBeUndefined();
  });

  it("keeps what was last loaded when it couldn't be refreshed", async () => {
    const client = await started();
    client.setQueryData(["me"], { id: 1 });
    client.setQueryData(["plants", "today", 7], { tasks: ["water Monty"] });
    await client
      .query({
        queryKey: ["plants", "today", 7],
        queryFn: () => Promise.reject(new Error("offline")),
        retry: false,
      })
      .catch(() => undefined);
    expect(client.getQueryState(["plants", "today", 7])?.status).toBe("error");
    await savedWith(
      (saved) => saved.includes("water Monty") && !saved.includes('"status":"error"'),
    );

    const next = await started();
    expect(next.getQueryState(["plants", "today", 7])).toMatchObject({
      status: "success",
      data: { tasks: ["water Monty"] },
    });
  });

  it("after an update of the app, keeps only care not sent yet", async () => {
    const client = await started();
    client.setQueryData(["me"], { id: 1 });
    client.setQueryData(["plants", "today", 7], { tasks: ["water Monty"] });
    await savedWith((saved) => saved.includes("water Monty"));
    for (const stop of stops.splice(0)) stop();
    // As saved by an older version, with care kept to send.
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as {
      buster: string;
      clientState: { mutations: unknown[] };
    };
    saved.buster = "0.0.1";
    saved.clientState.mutations = [
      {
        mutationKey: ["care-log", "one"],
        state: { ...keptState, variables: { plantId: 1, care: { body: {}, at: 1, id: "x" } } },
      },
    ];
    localStorage.setItem(KEY, JSON.stringify(saved));

    const next = await started();

    expect(next.getQueryData(["plants", "today", 7])).toBeUndefined();
    expect(next.getMutationCache().getAll()).toHaveLength(1);
  });

  it("is deleted at sign-out", async () => {
    const client = await started();
    client.setQueryData(["me"], { id: 1 });
    await savedWith((saved) => saved.includes('"me"'));
    for (const stop of stops.splice(0)) stop();

    await deleteSavedCache();

    expect(localStorage.getItem(KEY)).toBeNull();
  });
});
