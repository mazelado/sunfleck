import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchSunfleck, queryClientDefaults } from "./client";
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
    const answer = new Response(null, { status: 500 });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(answer));

    expect(await fetchSunfleck("/api/v1/today")).toBe(answer);
  });

  it.each([502, 503, 504])(
    "says Sunfleck can't be reached when a proxy in front of it answers %i",
    async (status) => {
      const page = new Response("<html>Bad Gateway</html>", {
        status,
        headers: { "Content-Type": "text/html" },
      });
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(page));

      const failed = await fetchSunfleck("/api/v1/today").catch((error: unknown) => error);

      expect(failed).toMatchObject({ status: 0, code: "unreachable" });
    },
  );

  it("passes on Sunfleck's own gateway errors, which are JSON", async () => {
    const answer = Response.json(
      { error: { code: "ai_unavailable", message: "The AI service didn't answer." } },
      { status: 502 },
    );
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(answer));

    expect(await fetchSunfleck("/api/v1/ai/chat")).toBe(answer);
  });
});

describe("asking again after an error", () => {
  const { retry } = queryClientDefaults.queries;

  it("doesn't for what isn't there or allowed", () => {
    expect(retry(0, new ApiError(403, "forbidden", "Not allowed."))).toBe(false);
    expect(retry(0, new ApiError(404, "not_found", "Not found."))).toBe(false);
  });

  it("does for anything else, three times", () => {
    const error = new ApiError(502, "http_502", "Bad gateway");
    expect(retry(2, error)).toBe(true);
    expect(retry(3, error)).toBe(false);
  });
});
