import { expect } from "vitest";

/** The id the app gives each care it logs (a random version 4 UUID), as tests expect it sent. */
export const anyCareId: unknown = expect.stringMatching(
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
);
