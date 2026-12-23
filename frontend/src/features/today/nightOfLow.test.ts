import { describe, expect, it } from "vitest";

import i18n from "../../i18n";
import { nightOfLow } from "./nightOfLow";

describe("the night of a forecast low", () => {
  it.each([
    // Today's low has passed, but a plugin may still name it.
    ["2026-04-15", "tonight"],
    ["2026-04-16", "tonight"],
    ["2026-04-17", "tomorrow night"],
    ["2026-04-18", "Friday night"],
  ])("is the one before %s: %s", (lowOn, night) => {
    expect(nightOfLow(lowOn, "2026-04-15", i18n.t, "en")).toBe(night);
  });
});
