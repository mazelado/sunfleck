import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sitesQuery } from "./places";
import { deleteSavedCache, startSavedCache } from "./savedCache";

const KEY = "sunfleck-saved-cache";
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

  it("asks again for what it restored, even when it was saved a moment ago", async () => {
    // Saved at most once a second: a change just before the app was closed can be missing.
    const first = await started();
    first.setQueryData(["me"], { id: 1 });
    first.setQueryData(["sites"], [{ id: 2, name: "Home, before its new room" }]);
    await savedWith((saved) => saved.includes("before its new room"));
    const loaded = first.getQueryState(["sites"])?.dataUpdatedAt;

    const next = await started();
    let asked = 0;
    const observer = new QueryObserver(next, {
      ...sitesQuery,
      queryFn: () => {
        asked += 1;
        return [];
      },
    });
    const stop = observer.subscribe(() => undefined);

    await vi.waitFor(() => {
      expect(asked).toBe(1);
    });
    stop();
    // The banner's "last updated" still says when it was loaded.
    expect(next.getQueryState(["sites"])?.dataUpdatedAt).toBeLessThanOrEqual(loaded ?? 0);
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

  it("starts afresh after an update of the app", async () => {
    const client = await started();
    client.setQueryData(["me"], { id: 1 });
    client.setQueryData(["plants", "today", 7], { tasks: ["water Monty"] });
    await savedWith((saved) => saved.includes("water Monty"));
    for (const stop of stops.splice(0)) stop();
    // As saved by an older version.
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as { buster: string };
    saved.buster = "0.0.1";
    localStorage.setItem(KEY, JSON.stringify(saved));

    const next = await started();

    expect(next.getQueryData(["plants", "today", 7])).toBeUndefined();
  });

  describe("saves at once what was just loaded", () => {
    /** Signed in, and saved a moment ago: the next save would wait a second. */
    async function justSaved() {
      const client = await started();
      client.setQueryData(["me"], { id: 1 });
      await savedWith((saved) => saved.includes('"me"'));
      client.setQueryData(["plants", "detail", 3], { name: "Monty, just opened" });
      return client;
    }
    /** Let the save, started by the event, finish: well under the second it'd wait for. */
    const settled = () => new Promise((done) => setTimeout(done, 0));
    const hide = () => {
      vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
      document.dispatchEvent(new Event("visibilitychange"));
    };

    it.each([
      ["the app is hidden", hide],
      ["the app is closed", () => window.dispatchEvent(new Event("pagehide"))],
      ["the connection is lost", () => window.dispatchEvent(new Event("offline"))],
    ])("when %s", async (_, happens) => {
      await justSaved();

      happens();
      await settled();

      expect(localStorage.getItem(KEY)).toContain("Monty, just opened");
    });

    it("not when the app comes back into view", async () => {
      await justSaved();

      document.dispatchEvent(new Event("visibilitychange"));
      await settled();

      expect(localStorage.getItem(KEY)).not.toContain("Monty, just opened");
    });

    it("no longer once stopped", async () => {
      await justSaved();
      for (const stop of stops.splice(0)) stop();

      hide();
      await settled();

      expect(localStorage.getItem(KEY)).not.toContain("Monty, just opened");
    });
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
