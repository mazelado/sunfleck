import { describe, expect, it } from "vitest";

import type { Signal } from "../../api/symptoms";
import i18n from "../../i18n";
import { signalText, uncheckedText } from "./signalText";

const t = i18n.t.bind(i18n);

function text(code: string, details: Signal["details"]) {
  return signalText({ code, details }, t, "metric", "en");
}

// One example of each signal, with the details the backend sends (care/symptoms.py).
const EXAMPLES: [string, Signal["details"], string][] = [
  ["soil_still_wet", { count: 2, of: 3 }, "2 of the last 3 soil answers were still wet."],
  ["soil_still_wet", { count: 1, of: 3 }, "1 of the last 3 soil answers was still wet."],
  ["soil_too_dry", { count: 3, of: 4 }, "3 of the last 4 soil answers were too dry."],
  [
    "watered_often",
    { every_days: 3.5, suggested_days: 7 },
    "Watered about every 3.5 days; Sunfleck suggested every 7.",
  ],
  [
    "watered_late",
    { every_days: 14, suggested_days: 9.5 },
    "Watered about every 14 days; Sunfleck suggested every 9.5.",
  ],
  [
    "low_light",
    { dli: 2, limit: 6, location: "Hallway" },
    "Less light at its spot in Hallway than plants like it need.",
  ],
  [
    "high_light",
    { dli: 30, limit: 20, location: "Sunroom" },
    "More light at its spot in Sunroom than plants like it take.",
  ],
  ["dry_air", { location: "Bedroom" }, "The air in Bedroom is drier than it likes."],
  [
    "cold",
    { on: "2026-12-07", temperature_c: 2, limit_c: 10 },
    "A low of 2°C on Monday; plants like it need 10°C or more.",
  ],
  [
    "cold",
    { temperature_c: 12, limit_c: 15, location: "Porch" },
    "Porch gets down to 12°C; plants like it need 15°C or more.",
  ],
  [
    "hot",
    { on: "2026-12-08", temperature_c: 38, limit_c: 32 },
    "A high of 38°C on Tuesday; plants like it take up to 32°C.",
  ],
  [
    "hot",
    { temperature_c: 30, limit_c: 27, location: "Attic" },
    "Attic gets up to 30°C; plants like it take up to 27°C.",
  ],
  ["new_plant", { days: 5 }, "Arrived 5 days ago."],
  ["new_plant", { days: 1 }, "Arrived 1 day ago."],
  [
    "not_fed",
    { days: 90, suggested_days: 30 },
    "Last fertilized 90 days ago; suggested every 30 days.",
  ],
  ["fed_often", { count: 2, of: 4 }, "2 of its last 4 fertilizings came earlier than suggested."],
  ["resting", { dormant: true }, "It's dormant."],
  ["resting", { dormant: false }, "It's winter, when most plants rest."],
];

describe("the facts behind a cause, in words", () => {
  it.each(EXAMPLES)("%s %o", (code, details, expected) => {
    expect(text(code, details)).toBe(expected);
  });

  it("shows the code of a signal it doesn't know yet", () => {
    expect(text("new_signal", {})).toBe("new_signal");
  });

  it("gives the temperature in the person's units", () => {
    const signal = { code: "cold", details: { temperature_c: 0, limit_c: 10, location: "Porch" } };

    expect(signalText(signal, t, "imperial", "en")).toBe(
      "Porch gets down to 32°F; plants like it need 50°F or more.",
    );
  });

  it("names what couldn't be checked once each, and nothing for signals it can't miss", () => {
    expect(
      uncheckedText(["soil_still_wet", "soil_too_dry", "cold", "hot", "new_plant"], t),
    ).toEqual(["soil answers", "the temperature"]);
  });
});
