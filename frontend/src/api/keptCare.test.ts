import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { waitFor } from "@testing-library/react";

import { testQueryClient } from "../test/render";
import { server } from "../test/server";
import { startCareQueue } from "./careQueue";
import { type KeptCare, keptCare, startKeptCare, takeBackCare } from "./keptCare";
import { noteReachable } from "./reachable";

const ID = "6f1c2a52-8a39-4c39-9d43-0d4a8f1f0a11";
const waiting: KeptCare = {
  care: {
    plantId: 1,
    plantNames: ["Monty"],
    care: { body: { care_type_id: 1, notes: "", skipped: false }, at: Date.now(), id: ID },
  },
};
const stops: (() => void)[] = [];

function started(signedIn: number) {
  const client = testQueryClient();
  client.setQueryData(["me"], { id: signedIn });
  startCareQueue(client);
  stops.push(startKeptCare(client));
  return client;
}

describe("care kept on this phone", () => {
  beforeEach(() => {
    localStorage.clear();
    noteReachable(true);
    localStorage.setItem("sunfleck-kept-care-7", JSON.stringify([waiting]));
  });

  afterEach(() => {
    for (const stop of stops.splice(0)) stop();
    localStorage.clear();
  });

  it("is only sent as the person who logged it", async () => {
    const sent: unknown[] = [];
    server.use(
      http.post("*/api/v1/plants/1/care-events", async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json({ id: 1 }, { status: 201 });
      }),
    );
    const client = started(8);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(sent).toHaveLength(0);

    client.setQueryData(["me"], { id: 7 });

    await waitFor(() => {
      expect(sent).toHaveLength(1);
    });
    expect(sent[0]).toMatchObject({ client_id: ID });
    await waitFor(() => {
      expect(keptCare(7)).toHaveLength(0);
    });
  });

  it("keeps waiting when Sunfleck says they're signed out, rather than not sent", async () => {
    let answered = false;
    server.use(
      http.post("*/api/v1/plants/1/care-events", () => {
        answered = true;
        return HttpResponse.json(
          { error: { code: "not_authenticated", message: "Please sign in." } },
          { status: 401 },
        );
      }),
    );
    started(7);

    await waitFor(() => {
      expect(answered).toBe(true);
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(keptCare(7)).toEqual([waiting]);
  });

  it("is not sent again when it was refused, until asked", async () => {
    localStorage.setItem(
      "sunfleck-kept-care-7",
      JSON.stringify([{ ...waiting, notSent: { code: "plant_not_found", message: "" } }]),
    );
    started(7);
    // Any request would fail the test: none has a handler.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(keptCare(7)[0]?.notSent?.code).toBe("plant_not_found");
  });

  it("can still be undone after it was refused", () => {
    localStorage.setItem(
      "sunfleck-kept-care-7",
      JSON.stringify([{ ...waiting, notSent: { code: "plant_not_found", message: "" } }]),
    );
    const client = started(7);
    expect(takeBackCare(client, ID)).toBe(true);
    expect(keptCare(7)).toEqual([]);
  });
});
