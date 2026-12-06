import { describe, expect, it } from "vitest";

import { anyCareId } from "../test/careId";
import { asSent, noteLogged, randomId } from "./loggedCare";

describe("care the app logs", () => {
  it("is sent with the same id each time it's sent", () => {
    const body = { care_type_id: 1, client_id: null as string | null };
    noteLogged(body);

    const first = asSent(body);
    const again = asSent(body);

    expect(first.client_id).toEqual(anyCareId);
    expect(again.client_id).toBe(first.client_id);
  });

  it("gives each care its own id", () => {
    const one = { care_type_id: 1, client_id: null as string | null };
    const other = { care_type_id: 1, client_id: null as string | null };
    noteLogged(one);
    noteLogged(other);

    expect(asSent(one).client_id).not.toBe(asSent(other).client_id);
  });

  it("makes ids that are random version 4 UUIDs", () => {
    const ids = new Set(Array.from({ length: 100 }, randomId));

    expect(ids.size).toBe(100);
    for (const id of ids) expect(id).toEqual(anyCareId);
  });
});
