import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchSunfleck } from "./client";
import { ApiError } from "./errors";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchSunfleck", () => {
  it("says Sunfleck can't be reached when a request gets no answer", async () => {
    // What browsers throw without a network, or with the server down.
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    const failed = await fetchSunfleck("/api/v1/today").catch((error: unknown) => error);

    expect(failed).toBeInstanceOf(ApiError);
    expect(failed).toMatchObject({ status: 0, code: "unreachable" });
  });

  it("lets a cancelled request fail as it is", async () => {
    const cancelled = new DOMException("The user aborted a request.", "AbortError");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(cancelled));
    const controller = new AbortController();
    controller.abort();

    const failed = fetchSunfleck("/api/v1/today", { signal: controller.signal });

    await expect(failed).rejects.toBe(cancelled);
  });

  it("passes answers on, errors included", async () => {
    const answer = new Response(null, { status: 503 });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(answer));

    expect(await fetchSunfleck("/api/v1/today")).toBe(answer);
  });
});
