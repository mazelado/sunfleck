import { afterEach, describe, expect, it, vi } from "vitest";

import { anyCareId } from "../test/careId";
import { asSent, logged, randomId } from "./loggedCare";

const body = { care_type_id: 1, client_id: null as string | null, performed_at: null };

describe("care the app logs", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("is sent with the same id each time it's sent", () => {
    const care = logged(body);

    expect(asSent(care).client_id).toEqual(anyCareId);
    expect(asSent(care).client_id).toBe(asSent(care).client_id);
    expect(asSent(logged(body)).client_id).not.toBe(asSent(care).client_id);
  });

  it("carries when it was logged once it's sent a minute late or more", () => {
    vi.useFakeTimers({ now: new Date("2026-05-01T10:00:00Z"), toFake: ["Date"] });
    const care = logged(body);
    expect(asSent(care).performed_at).toBeNull();

    vi.setSystemTime(new Date("2026-05-01T10:05:00Z"));

    expect(asSent(care).performed_at).toBe("2026-05-01T10:00:00.000Z");
  });

  it("makes ids that are random version 4 UUIDs", () => {
    const ids = new Set(Array.from({ length: 100 }, randomId));

    expect(ids.size).toBe(100);
    for (const id of ids) expect(id).toEqual(anyCareId);
  });
});
