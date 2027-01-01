import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { Me } from "../../api/accounts";
import type { Plant } from "../../api/plants";
import type { Factor, HistoryEntry, Schedule, SoilPeriod, Suggestion } from "../../api/schedules";
import type { CareProfile } from "../../api/taxonomy";
import i18n from "../../i18n";
import { anyCareId } from "../../test/careId";
import { accessibilityProblems } from "../../test/axe";
import { renderApp } from "../../test/render";
import { ada, builtinCareTypes, server, signInAs } from "../../test/server";
import {
  daysUntil,
  describeDue,
  describeFromDue,
  describeSoilSummary,
  describeWaterAmount,
  explainFactor,
} from "./scheduleText";

const t = i18n.t.bind(i18n);
const gardener: Me = { ...ada, role: "gardener" };
const [water, fertilize, , , mist, rotate, , pestCheck] = builtinCareTypes;
if (!water || !fertilize || !mist || !rotate || !pestCheck) throw new Error("care types");

/** A date `days` from today, as the API sends it ("YYYY-MM-DD"). */
/** The words as shown, without the tags that mark glossary terms (see TermText). */
function withoutTerms<Text extends string | null>(text: Text): Text {
  return (text?.replace(/<\/?[A-Za-z]+>/g, "") ?? null) as Text;
}

/** The plant page's Care card (the Light card has a Why? too). */
function careCard(): HTMLElement {
  const heading = screen.getByRole("heading", { name: "Care" });
  return heading.closest("div.mantine-Paper-root") as HTMLElement;
}

/** Finds a list item by all of its text, which glossary terms split into several elements. */
function listItem(text: RegExp) {
  return (_: string, element: Element | null) =>
    element?.tagName === "LI" && text.test(element.textContent);
}

function inDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const plant: Plant = {
  id: 7,
  nickname: "Monty",
  status: "active",
  status_since: null,
  location: { id: 10, name: "Living room", kind: "indoor", site_id: 1, site_name: "Home" },
  container_diameter_cm: null,
  container_height_cm: null,
  container_material: null,
  soil_type: null,
  acquired_on: null,
  notes: "",
  sitter_note: "",
  cover_photo: null,
  light_sources: [],
  last_watered_at: null,
  species: null,
  care_profile: { key: "tropical_aroid", name: "Tropical aroid", chosen: true },
  created_at: "2026-04-01T10:00:00Z",
  lineage: { parent: null, propagation_method: null, offspring: [] },
  glance: { water: null, fertilizer: null, light: null },
};

const aroid: CareProfile = {
  key: "tropical_aroid",
  name: "Tropical aroid",
  description: "Climbing and clumping rainforest aroids.",
  notes: null,
  setting: "indoor",
  examples: ["Monstera"],
  watering: {
    interval_days: { spring: 7, summer: 6, autumn: 9, winter: 12 },
    let_dry: "top_third",
  },
  light: { dli_min: 6, dli_ideal: 10, dli_max: 20, outdoor_exposure: [] },
  humidity: "medium_high",
  temperature_c: { min: 13, ideal_min: 18, ideal_max: 27, max: 32 },
  fertilizing: { interval_days: 30, pause_months_north: [11, 12, 1, 2] },
  dormancy_months_north: [],
  status: "draft",
  sources: ["Sunfleck contributors' general horticultural knowledge (2026)."],
  genera: ["Monstera"],
  kinds: [],
};

const season: Factor = {
  code: "season",
  multiplier: 1,
  details: { season: "spring", days: 7 },
};
const light: Factor = {
  code: "light",
  multiplier: 0.84,
  details: { dli: 20, expected: 10 },
};

const waterSchedule: Schedule = {
  id: 1,
  plant_id: 7,
  care_type: water,
  mode: "predicted",
  fixed_interval_days: null,
  origin: "suggested",
  enabled: true,
  started_on: "2026-04-01",
  snoozed_until: null,
  due_on: inDays(3),
  routine_suggestion: null,
  routine_since: null,
  interval_days: 6,
  next_due: inDays(3),
  factors: [
    season,
    light,
    {
      code: "water_amount",
      multiplier: 1,
      details: { litres: 0.43, pot_litres: 2.2, height_known: false },
    },
  ],
};

const suggestions: Suggestion[] = [
  {
    care_type: water,
    mode: "predicted",
    fixed_interval_days: null,
    recommended: true,
    interval_days: 7,
    next_due: "2026-04-22",
    factors: [season],
  },
  {
    care_type: rotate,
    mode: "fixed",
    fixed_interval_days: 14,
    recommended: false,
    interval_days: 14,
    next_due: "2026-04-29",
    factors: [{ code: "fixed", multiplier: 1, details: { days: 14 } }],
  },
];

function withPlant(schedules: Schedule[] = []) {
  server.use(
    http.get("*/api/v1/plants/7", () => HttpResponse.json(plant)),
    http.get("*/api/v1/plants/7/photos", () => HttpResponse.json({ items: [], count: 0 })),
    http.get("*/api/v1/plants/7/schedules", () => HttpResponse.json(schedules)),
    http.get("*/api/v1/plants/7/routine-suggestion", () => HttpResponse.json(suggestions)),
    http.get("*/api/v1/care-profiles/tropical_aroid", () => HttpResponse.json(aroid)),
  );
}

describe("wording", () => {
  const now = new Date(2026, 3, 15, 22, 30);

  it("says when care is due", () => {
    expect(daysUntil("2026-04-15", now)).toBe(0);
    expect(daysUntil("2026-04-18", now)).toBe(3);
    expect(describeDue("2026-04-15", t, "en", now)).toBe("Due today");
    expect(describeDue("2026-04-16", t, "en", now)).toBe("Due tomorrow");
    expect(describeDue("2026-04-20", t, "en", now)).toBe("Due in 5 days");
    expect(describeDue("2026-04-29", t, "en", now)).toBe("Due Apr 29, 2026");
    expect(describeDue("2026-04-13", t, "en", now)).toBe("Overdue: due 2 days ago");
  });

  it("explains factors in plain words, in the person's units", () => {
    const explain = (factor: Factor) => {
      const { text, effect } = explainFactor(factor, { t, locale: "en", units: "imperial" });
      return { text: withoutTerms(text), effect };
    };

    expect(explain(light)).toEqual({
      text: "Light: about 20 mol/m²/day here, where its care profile likes about 10 at this time of year",
      effect: "16% sooner",
    });
    expect(explain({ code: "pot_size", multiplier: 0.8, details: { diameter_cm: 8 } }).text).toBe(
      "Pot 3 in across",
    );
    expect(
      explain({ code: "pot_size", multiplier: 0.8, details: { diameter_cm: 30, height_cm: 10 } })
        .text,
    ).toBe("Pot 12 in across and 4 in tall");
    expect(
      explain({
        code: "temperature",
        multiplier: 0.91,
        details: { temperature_c: 26, ideal_min_c: 18, ideal_max_c: 27 },
      }).text,
    ).toBe("The room is about 79°F; its care profile likes 64°F–81°F");
    expect(
      explain({
        code: "humidity",
        multiplier: 0.84,
        details: { percent: 28, estimated: true, likes_humid: true },
      }),
    ).toEqual({
      text:
        "The air indoors is about 28% humidity today (estimated from the weather). That's dry " +
        "for this plant, which likes humid air: a tray of wet pebbles or grouping plants helps",
      effect: "16% sooner",
    });
    expect(
      explain({
        code: "humidity",
        multiplier: 1.2,
        details: { percent: 70, estimated: false, likes_humid: false },
      }).text,
    ).toBe("The air in this room is about 70% humidity");
    expect(
      explain({
        code: "humidity",
        multiplier: 0.84,
        details: { percent: 30, estimated: false, likes_humid: false, sensor: "Shelf air" },
      }).text,
    ).toBe("The air is about 30% humidity, measured by Shelf air over the last week");
    expect(
      explain({
        code: "temperature",
        multiplier: 0.91,
        details: { temperature_c: 26, ideal_min_c: 18, ideal_max_c: 27, sensor: "Shelf air" },
      }).text,
    ).toBe(
      "The air is about 79°F, measured by Shelf air over the last week; its care profile likes " +
        "64°F–81°F",
    );
    expect(
      explain({
        code: "feedback",
        multiplier: 1.27,
        details: { too_dry: 0, just_right: 1, still_wet: 2 },
      }),
    ).toEqual({
      text: "Your recent soil feedback: just right 1×, still wet 2×",
      effect: "27% later",
    });
    expect(
      explain({
        code: "fertilize_pause",
        multiplier: 1,
        details: { months: [1, 2, 11, 12], resumes_on: "2027-03-01" },
      }).text,
    ).toBe("No fertilizing in Nov–Feb, when it grows least. It starts again on Mar 1, 2027");
    expect(
      explain({ code: "fertilize_strength", multiplier: 1, details: { strength: "half" } }).text,
    ).toBe(
      "Half strength, compared with the label's dose, as the sources for its care profile say",
    );
    expect(
      explain({ code: "fertilize_strength", multiplier: 1, details: { strength: null } }).text,
    ).toMatch(/^Many extension services suggest liquid feeds at half the label's strength/);
    expect(
      explain({
        code: "slow_release",
        multiplier: 1,
        details: { given_on: "2026-04-15", days: 84, runs_out_on: "2026-07-08" },
      }).text,
    ).toBe(
      "Slow-release fertilizer given on Apr 15, 2026: it feeds for about 12 weeks, until Jul 8, 2026",
    );
    expect(explain({ code: "rain", multiplier: 1, details: { mm: 12.7 } }).text).toBe(
      "Rain: 0.5 in in the last two days, so the soil is still moist",
    );
    expect(
      explain({ code: "hot_spell", multiplier: 0.82, details: { max_c: 31, ideal_max_c: 25 } }),
    ).toEqual({
      text: "Hot spell: highs around 88°F, above the 77°F its care profile likes",
      effect: "18% sooner",
    });
    // A soil sensor's.
    const soil = { value: 42.4, watering_point: 28 };
    expect(explain({ code: "soil_moist", multiplier: 1, details: soil })).toEqual({
      text: "The soil sensor reads 42%, still moist (water at about 28%): checking again tomorrow",
      effect: null,
    });
    expect(
      explain({ code: "soil_moist", multiplier: 1, details: { ...soil, limit_reached: true } })
        .text,
    ).toBe(
      "The soil sensor reads 42%, still moist (water at about 28%), but it's been twice the usual time: water, and check the sensor",
    );
    expect(explain({ code: "soil_dry", multiplier: 1, details: { ...soil, value: 21 } }).text).toBe(
      "The soil sensor reads 21%, drier than usual (water at about 28%): water sooner",
    );
    expect(
      explain({ code: "soil_learning", multiplier: 1, details: { answers: 2, needed: 3 } }).text,
    ).toBe("The soil sensor is still learning when to water: 2 of 3 answers so far");
    const fourHoursAgo = new Date(Date.now() - 4 * 3_600_000).toISOString();
    expect(
      explain({ code: "soil_sensor_stale", multiplier: 1, details: { measured_at: fourHoursAgo } })
        .text,
    ).toBe("The soil sensor last reported 4 hours ago, so its reading isn't used");
    expect(
      explain({ code: "soil_sensor_stale", multiplier: 1, details: { measured_at: null } }).text,
    ).toBe("The soil sensor has no reading now, so it isn't used");
    const balance = { capacity_mm: 20, used_mm: 16, rain_mm: 0, water_use: 0.8 };
    expect(
      explain({
        code: "water_balance",
        multiplier: 1,
        details: { ...balance, dry_on: "2026-04-16" },
      }).text,
    ).toBe(
      "Since it was watered, the weather took 0.63 in of water from the soil and rain gave back 0 in; the soil holds 0.79 in, so it's dry again on Apr 16, 2026",
    );
    expect(
      explain({ code: "water_balance", multiplier: 1, details: { ...balance, dry_on: null } }).text,
    ).toMatch(/won't be dry before the forecast ends$/);
    expect(explain({ code: "from_a_plugin", multiplier: 1, details: {} })).toEqual({
      text: "from_a_plugin",
      effect: null,
    });
  });
});

describe("the suggested routine", () => {
  it("adds the chosen care to the plant's schedule", async () => {
    signInAs(gardener);
    withPlant();
    let sent: unknown = null;
    server.use(
      http.post("*/api/v1/plants/7/routine", async ({ request }) => {
        sent = await request.json();
        server.use(
          http.get("*/api/v1/plants/7/schedules", () => HttpResponse.json([waterSchedule])),
        );
        return HttpResponse.json([waterSchedule], { status: 201 });
      }),
    );
    const { user } = renderApp("/plants/7");

    const waterChoice = await screen.findByRole("checkbox", { name: "Water" });
    const rotateChoice = screen.getByRole("checkbox", { name: "Rotate" });
    // Watering is recommended; rotating is only offered.
    expect(waterChoice).toBeChecked();
    expect(rotateChoice).not.toBeChecked();
    expect(screen.getByText(/About every 7 days · Next: Apr 22, 2026/)).toBeVisible();
    await user.click(within(careCard()).getByRole("button", { name: "Why? Water" }));
    expect(
      screen.getByText(listItem(/^Spring: about every 7 days for its care profile$/)),
    ).toBeVisible();

    await user.click(rotateChoice);
    const days = screen.getByRole("textbox", { name: "Every how many days: Rotate" });
    await user.clear(days);
    await user.type(days, "10");
    await user.click(screen.getByRole("button", { name: "Add to the schedule" }));

    await waitFor(() => {
      expect(sent).toEqual({
        items: [
          { care_type_id: water.id, mode: "predicted", fixed_interval_days: null, enabled: true },
          { care_type_id: rotate.id, mode: "fixed", fixed_interval_days: 10, enabled: true },
        ],
      });
    });
    expect(await screen.findByText("Due in 3 days")).toBeVisible();
  });

  it("isn't offered to viewers", async () => {
    signInAs({ ...ada, role: "viewer" });
    withPlant();

    renderApp("/plants/7");

    expect(await screen.findByText("No care schedule yet.")).toBeVisible();
    expect(screen.queryByRole("checkbox", { name: "Water" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add a schedule" })).not.toBeInTheDocument();
  });
});

describe("how much water", () => {
  const amount = (details: Record<string, unknown>, units: "metric" | "imperial" = "metric") =>
    withoutTerms(
      describeWaterAmount([season, { code: "water_amount", multiplier: 1, details }], {
        t,
        locale: "en",
        units,
      }),
    );

  it("says how much water a pot needs, in the person's units", () => {
    expect(amount({ litres: 0.43, pot_litres: 2.2, height_known: false })).toBe(
      "About 450 ml each time, or until a little drains from the bottom",
    );
    expect(amount({ litres: 0.43, pot_litres: 2.2, height_known: false }, "imperial")).toBe(
      "About 1.75 cups each time, or until a little drains from the bottom",
    );
  });

  it("says when it's the amount usually given, next to what was worked out", () => {
    expect(amount({ litres: 0.5, worked_out_litres: 0.37, pot_litres: 5.1 })).toBe(
      "About 500 ml each time, as you usually give. For its pot, Sunfleck worked out 350 ml",
    );
    expect(amount({ depth_mm: 40, worked_out_mm: 25, in_ground: true, bed_area_m2: 2 })).toBe(
      "About 80 L for the whole bed each time, as you usually give. For its size, Sunfleck worked out 50 L",
    );
  });

  it("gives a depth of water in the ground", () => {
    expect(amount({ depth_mm: 30, in_ground: true })).toBe(
      "About 30 mm of water each time, as if that much rain fell",
    );
    expect(amount({ depth_mm: 25, in_ground: false }, "imperial")).toMatch(
      /^In the ground, about 1 in of water each time/,
    );
  });

  it("adds up the water for a whole garden bed", () => {
    // 30 mm on 3 m² is 90 litres, about 23.75 gallons.
    expect(amount({ depth_mm: 30, in_ground: true, bed_area_m2: 3 })).toBe(
      "About 30 mm of water each time, as if that much rain fell: 90 L for the whole bed",
    );
    expect(amount({ depth_mm: 30, in_ground: true, bed_area_m2: 3 }, "imperial")).toMatch(
      /: 23\.75 gallons for the whole bed$/,
    );
  });

  it("asks for the pot's size, or says nothing without an amount", () => {
    const noPot = { code: "no_pot_size", multiplier: 1, details: {} };
    expect(
      withoutTerms(describeWaterAmount([season, noPot], { t, locale: "en", units: "metric" })),
    ).toBe("Add the pot's size to see how much water to give");
    expect(describeWaterAmount([season], { t, locale: "en", units: "metric" })).toBeNull();
  });
});

describe("the care schedule", () => {
  it("offers to match watering to how often it's actually done", async () => {
    signInAs(gardener);
    let schedule: Schedule = {
      ...waterSchedule,
      routine_suggestion: { schedule_days: 6, your_days: 9 },
    };
    withPlant([schedule]);
    // The offer is on the "What Sunfleck noticed" card; the schedule keeps what was chosen.
    let routine = [
      {
        code: "routine",
        good: false,
        still_true: true,
        details: { schedule_id: 1, schedule_days: 6, your_days: 9 },
      },
    ];
    server.use(
      http.get("*/api/v1/plants/7/schedules", () => HttpResponse.json([schedule])),
      http.get("*/api/v1/plants/7/findings", () =>
        HttpResponse.json({ findings: routine, soil_answers: 0 }),
      ),
      http.post("*/api/v1/care-schedules/1/routine", () => {
        routine = [];
        schedule = {
          ...waterSchedule,
          interval_days: 9,
          routine_since: "2026-04-15",
          factors: [
            ...waterSchedule.factors,
            { code: "your_routine", multiplier: 1.5, details: { since: "2026-04-15" } },
          ],
        };
        return HttpResponse.json(schedule);
      }),
      http.delete("*/api/v1/care-schedules/1/routine", () => {
        schedule = waterSchedule;
        return HttpResponse.json(schedule);
      }),
    );
    const { user } = renderApp("/plants/7");

    expect(
      await screen.findByText(
        "You've been watering about every 9 days, but the schedule says every 6. Match the " +
          "schedule to your routine?",
      ),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Water every 9 days" }));

    expect(
      await screen.findByText(/^Matched to how often you water, since Apr 15, 2026\./),
    ).toBeVisible();
    await user.click(within(careCard()).getByRole("button", { name: "Why? Water" }));
    expect(screen.getByText(/Matched to how often you water \(since Apr 15, 2026\)/)).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Use Sunfleck's own estimate again" }));
    await waitFor(() => {
      expect(screen.queryByText(/^Matched to how often you water/)).not.toBeInTheDocument();
    });
  });

  it("doesn't offer viewers to change the routine", async () => {
    signInAs({ ...ada, role: "viewer" });
    withPlant([{ ...waterSchedule, routine_suggestion: { schedule_days: 6, your_days: 9 } }]);

    renderApp("/plants/7");

    expect(await screen.findByText("Due in 3 days")).toBeVisible();
    expect(screen.queryByText(/You've been watering/)).not.toBeInTheDocument();
  });

  it("puts care off in one tap, from its row's menu", async () => {
    signInAs(gardener);
    const fertilizeSchedule: Schedule = {
      ...waterSchedule,
      id: 2,
      care_type: fertilize,
      due_on: inDays(0),
    };
    withPlant([waterSchedule, fertilizeSchedule]);
    let snoozed: unknown = null;
    server.use(
      http.put("*/api/v1/care-schedules/2/snooze", async ({ request }) => {
        snoozed = await request.json();
        return HttpResponse.json(fertilizeSchedule);
      }),
    );
    const { user } = renderApp("/plants/7");

    // Due care says what its menu is for; care not due yet keeps "⋯".
    expect(await screen.findByRole("button", { name: "Options for Water" })).toBeVisible();
    const later = screen.getByRole("button", { name: "Later: skip, snooze or change Fertilize" });
    expect(later).toHaveTextContent("Later");
    await user.click(later);
    await user.click(await screen.findByRole("menuitem", { name: "In a week" }));

    await waitFor(() => {
      expect(snoozed).toEqual({ until: inDays(7) });
    });
    expect(await screen.findByText(/^Fertilize Monty: snoozed until/)).toBeVisible();

    // Undo puts back what was there before: here, nothing.
    await user.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => {
      expect(snoozed).toEqual({ until: null });
    });
  });

  it("stops a snooze, and Undo brings it back", async () => {
    signInAs(gardener);
    withPlant([{ ...waterSchedule, due_on: inDays(5), snoozed_until: inDays(5) }]);
    const sent: unknown[] = [];
    server.use(
      http.put("*/api/v1/care-schedules/1/snooze", async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json(waterSchedule);
      }),
    );
    const { user } = renderApp("/plants/7");

    await user.click(await screen.findByRole("button", { name: "Options for Water" }));
    await user.click(await screen.findByRole("menuitem", { name: "Don't snooze" }));
    await user.click(await screen.findByRole("button", { name: "Undo" }));

    await waitFor(() => {
      expect(sent).toEqual([{ until: null }, { until: inDays(5) }]);
    });
  });

  it("skips care this time, as on Today", async () => {
    signInAs(gardener);
    withPlant([waterSchedule]);
    let logged: unknown = null;
    server.use(
      http.post("*/api/v1/plants/7/care-events", async ({ request }) => {
        logged = await request.json();
        return HttpResponse.json({ id: 90, skipped: true }, { status: 201 });
      }),
    );
    const { user } = renderApp("/plants/7");

    await user.click(await screen.findByRole("button", { name: "Options for Water" }));
    await user.click(await screen.findByRole("menuitem", { name: "Skip this time" }));

    expect(await screen.findByText("Skipped: Water Monty")).toBeVisible();
    expect(logged).toMatchObject({ care_type_id: waterSchedule.care_type.id, skipped: true });
  });

  it("puts care that isn't due yet off from when it's due", async () => {
    signInAs(gardener);
    withPlant([waterSchedule]); // due in 3 days
    let snoozed: unknown = null;
    server.use(
      http.put("*/api/v1/care-schedules/1/snooze", async ({ request }) => {
        snoozed = await request.json();
        return HttpResponse.json(waterSchedule);
      }),
    );
    const { user } = renderApp("/plants/7");

    await user.click(await screen.findByRole("button", { name: "Options for Water" }));
    expect(screen.queryByRole("menuitem", { name: "Tomorrow" })).not.toBeInTheDocument();
    await user.click(await screen.findByRole("menuitem", { name: "A week later" }));

    await waitFor(() => {
      expect(snoozed).toEqual({ until: inDays(10) });
    });
  });

  it("does the care from its row, with a button named for it", async () => {
    signInAs(gardener);
    withPlant([{ ...waterSchedule, due_on: inDays(-2) }]);
    let logged: unknown = null;
    server.use(
      http.post("*/api/v1/plants/7/care-events", async ({ request }) => {
        logged = await request.json();
        return HttpResponse.json(
          {
            id: 30,
            plant_id: 7,
            care_type: water,
            performed_at: new Date().toISOString(),
            notes: "",
            skipped: false,
            feedback: null,
            estimated: false,
            performed_by: null,
            photo: null,
          },
          { status: 201 },
        );
      }),
    );
    const { user } = renderApp("/plants/7");

    expect(await screen.findByText("Overdue: due 2 days ago")).toBeVisible();
    // Only one way to water: the row's, not a second button elsewhere on the page.
    expect(screen.getAllByRole("button", { name: "Water" })).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Water" }));

    await waitFor(() => {
      expect(logged).toEqual({
        care_type_id: water.id,
        notes: "",
        skipped: false,
        client_id: anyCareId,
      });
    });
  });

  it("puts one schedule off from its row, until a day typed in", async () => {
    signInAs(gardener);
    withPlant([waterSchedule]);
    let snoozed: unknown = null;
    server.use(
      http.put("*/api/v1/care-schedules/1/snooze", async ({ request }) => {
        snoozed = await request.json();
        return HttpResponse.json(waterSchedule);
      }),
    );
    const { user } = renderApp("/plants/7");

    await user.click(await screen.findByRole("button", { name: "Options for Water" }));
    await user.click(await screen.findByRole("menuitem", { name: "Another day…" }));
    const dialog = await screen.findByRole("dialog", { name: "Snooze care for Monty" });
    expect(within(dialog).queryByRole("radio")).not.toBeInTheDocument();
    const until = within(dialog).getByLabelText(/^Until/);
    await user.clear(until);
    await user.type(until, inDays(5));
    await user.click(within(dialog).getByRole("button", { name: "Snooze" }));

    await waitFor(() => {
      expect(snoozed).toEqual({ until: inDays(5) });
    });
  });

  it("says once why the interval changed, and what moved it most", async () => {
    signInAs({ ...ada, role: "viewer" });
    withPlant([
      {
        ...waterSchedule,
        change: {
          from_days: 12,
          to_days: 6,
          changed_on: "2026-04-10",
          factor: {
            code: "season",
            before: { code: "season", multiplier: 1, details: { season: "winter", days: 12 } },
            after: { code: "season", multiplier: 1, details: { season: "spring", days: 7 } },
          },
        },
      },
    ]);
    const { user } = renderApp("/plants/7");

    const note = await screen.findByText(/^More often since/);
    expect(note).toHaveTextContent(
      "More often since Apr 10, 2026: every 6 days, was 12. Mostly because of this: " +
        "Spring: about every 7 days for its care profile.",
    );
    await user.click(within(note).getByRole("button", { name: "Spring" }));
    expect(await screen.findByRole("dialog")).toHaveTextContent(/^The season/);
  });

  it("says when what moved the interval no longer applies", async () => {
    signInAs({ ...ada, role: "viewer" });
    const hotSpell = {
      code: "hot_spell",
      multiplier: 0.7,
      details: { max_c: 34, ideal_max_c: 27 },
    };
    withPlant([
      {
        ...waterSchedule,
        change: {
          from_days: 4,
          to_days: 6,
          changed_on: "2026-04-10",
          factor: { code: "hot_spell", before: hotSpell, after: null },
        },
      },
      {
        ...waterSchedule,
        id: 2,
        care_type: fertilize,
        change: { from_days: 30, to_days: 20, changed_on: "2026-04-12", factor: null },
      },
    ]);
    renderApp("/plants/7");

    expect(await screen.findByText(/^Less often since/)).toHaveTextContent(
      /^Less often since Apr 10, 2026: every 6 days, was 4\. Mostly because this no longer applies: /,
    );
    expect(screen.getByText(/^More often since/)).toHaveTextContent(
      /^More often since Apr 12, 2026: every 20 days, was 30\.$/,
    );
  });

  it("says when care is due, and why", async () => {
    signInAs({ ...ada, role: "viewer" });
    withPlant([waterSchedule]);
    const { user } = renderApp("/plants/7");

    expect(await screen.findByText("Due in 3 days")).toBeVisible();
    expect(screen.getByText(/About every 6 days/)).toBeVisible();
    expect(screen.getByText(/^About 450 ml each time/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();

    await user.click(within(careCard()).getByRole("button", { name: "Why? Water" }));

    const why = screen.getByRole("list", { name: "Why Water is due then" });
    expect(within(why).getByText(listItem(/^Spring: about every 7 days/))).toBeVisible();
    expect(within(why).getByText(listItem(/^Light: about 20 mol/))).toBeVisible();
    expect(within(why).getByText("(16% sooner)")).toBeVisible();
    await user.click(within(why).getByRole("button", { name: "mol/m²/day" }));
    expect(await screen.findByRole("dialog")).toHaveTextContent(/^Daily light integral \(DLI\)/);
    await user.keyboard("{Escape}");
    // How much to give is shown with the schedule, not as a reason for when.
    expect(within(why).queryByText(/450 ml/)).not.toBeInTheDocument();
  });

  it("switches a schedule to every few days", async () => {
    signInAs(gardener);
    withPlant([waterSchedule]);
    let sent: unknown = null;
    server.use(
      http.put("*/api/v1/care-schedules/1", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(waterSchedule);
      }),
    );
    const { user } = renderApp("/plants/7");

    // How often it is, which changes it when tapped.
    await user.click(await screen.findByRole("button", { name: /^Water schedule: / }));
    const dialog = await screen.findByRole("dialog", { name: "Water schedule" });
    await user.click(within(dialog).getByText("Every few days"));
    const days = within(dialog).getByRole("textbox", { name: "Every how many days" });
    await user.clear(days);
    await user.type(days, "5");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(sent).toEqual({ mode: "fixed", fixed_interval_days: 5, enabled: true });
    });
  });

  it("adds a schedule for other care", async () => {
    signInAs(gardener);
    withPlant([waterSchedule]);
    let sent: unknown = null;
    server.use(
      http.post("*/api/v1/plants/7/schedules", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(waterSchedule, { status: 201 });
      }),
    );
    const { user } = renderApp("/plants/7");

    await user.click(await screen.findByRole("button", { name: "Add a schedule" }));
    const dialog = await screen.findByRole("dialog", { name: "Add a schedule" });
    const careType = within(dialog).getByRole("combobox", { name: "Care" });
    await user.click(careType);
    const listbox = document.getElementById(careType.getAttribute("aria-controls") ?? "");
    if (!listbox) throw new Error("no listbox");
    // Watering already has a schedule, so it isn't offered.
    expect(within(listbox).queryByRole("option", { name: "Water", hidden: true })).toBeNull();
    await user.click(within(listbox).getByRole("option", { name: "Mist", hidden: true }));
    const days = within(dialog).getByRole("textbox", { name: "Every how many days" });
    await user.clear(days);
    await user.type(days, "3");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(sent).toEqual({
        care_type_id: mist.id,
        mode: "fixed",
        fixed_interval_days: 3,
        enabled: true,
      });
    });
  });

  it("adds a care type while adding a schedule, and chooses it", async () => {
    signInAs(gardener);
    withPlant([waterSchedule]);
    const cleaning = {
      id: 20,
      key: null,
      name: "Neem spray",
      icon: "sparkles",
      is_builtin: false,
      affects_prediction: false,
      counts_as_watering: false,
    };
    let careTypes = builtinCareTypes;
    let sent: unknown = null;
    server.use(
      http.get("*/api/v1/care-types", () => HttpResponse.json(careTypes)),
      http.post("*/api/v1/care-types", () => {
        careTypes = [...builtinCareTypes, cleaning];
        return HttpResponse.json(cleaning, { status: 201 });
      }),
      http.post("*/api/v1/plants/7/schedules", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(waterSchedule, { status: 201 });
      }),
    );
    const { user } = renderApp("/plants/7");

    await user.click(await screen.findByRole("button", { name: "Add a schedule" }));
    const dialog = await screen.findByRole("dialog", { name: "Add a schedule" });
    await user.click(within(dialog).getByRole("button", { name: "Add a care type" }));
    const newType = await screen.findByRole("dialog", { name: "New care type" });
    await user.type(within(newType).getByLabelText(/Name/), "Neem spray");
    await user.click(within(newType).getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(within(dialog).getByRole("combobox", { name: "Care" })).toHaveValue("Neem spray");
    });
    const days = within(dialog).getByRole("textbox", { name: "Every how many days" });
    await user.clear(days);
    await user.type(days, "30");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(sent).toEqual({
        care_type_id: 20,
        mode: "fixed",
        fixed_interval_days: 30,
        enabled: true,
      });
    });
  });
});

function historyEntry(
  id: number,
  done_on: string,
  fromDue: Partial<HistoryEntry>,
  event: Partial<HistoryEntry["care_event"]> = {},
): HistoryEntry {
  return {
    care_event: {
      id,
      plant_id: 7,
      care_type: waterSchedule.care_type,
      performed_at: `${done_on}T09:00:00Z`,
      performed_by: null,
      sitter_name: "",
      notes: "",
      feedback: null,
      amount_ml: null,
      fertilizer: null,
      strength: null,
      skipped: false,
      estimated: false,
      ...event,
    },
    done_on,
    predicted: true,
    predicted_due: null,
    predicted_interval_days: 6,
    days_from_due: null,
    ...fromDue,
  };
}

describe("a schedule's history", () => {
  it("says how far from the due date care was given", () => {
    const entry = (fromDue: Partial<HistoryEntry>) =>
      describeFromDue(historyEntry(1, "2026-04-10", fromDue), t);

    expect(entry({ predicted_due: "2026-04-10", days_from_due: 0 })).toBe("On the day it was due");
    expect(entry({ predicted_due: "2026-04-09", days_from_due: 1 })).toBe("1 day after it was due");
    expect(entry({ predicted_due: "2026-04-13", days_from_due: -3 })).toBe(
      "3 days before it was due",
    );
    expect(entry({})).toBe("While it was resting");
    expect(entry({ predicted: false })).toBe("Before Sunfleck predicted it");
  });

  it("shows each watering next to when it was due", async () => {
    signInAs({ ...ada, role: "viewer" });
    withPlant([waterSchedule]);
    server.use(
      http.get("*/api/v1/care-schedules/1/history", () =>
        HttpResponse.json([
          historyEntry(
            3,
            "2026-04-14",
            { predicted_due: "2026-04-12", days_from_due: 2 },
            { feedback: "too_dry", amount_ml: 250 },
          ),
          historyEntry(
            2,
            "2026-04-06",
            { predicted_due: "2026-04-06", days_from_due: 0 },
            { feedback: "just_right" },
          ),
          historyEntry(1, "2026-03-30", { predicted: false }),
        ]),
      ),
      http.get("*/api/v1/care-schedules/1/soil-summary", () =>
        HttpResponse.json({ recent: soil(1, 2, 0), earlier: soil(0, 0, 0) }),
      ),
    );
    const { user } = renderApp("/plants/7");

    await user.click(await screen.findByRole("button", { name: "History Water" }));

    const history = await screen.findByRole("list", {
      name: "Water: each time, next to when it was due",
    });
    const [late, onTime, first] = within(history).getAllByRole("listitem");
    expect(late).toHaveTextContent(/2 days after it was due.*Soil: Too dry.*250 ml given/);
    expect(onTime).toHaveTextContent(/On the day it was due.*Soil: Just right/);
    expect(first).toHaveTextContent("Before Sunfleck predicted it");
    expect(screen.getByTestId("history-strip")).toBeInTheDocument();
    expect(
      await screen.findByText(
        "In the last 90 days, the soil was just right 2 of 3 times when watering. 1 too dry.",
      ),
    ).toBeVisible();
  });

  it("shows the last 12 months once there are waterings in two of them", async () => {
    signInAs({ ...ada, role: "viewer" });
    withPlant([waterSchedule]);
    withYear(lastTwelveMonths());
    const { user } = renderApp("/plants/7");

    await user.click(await screen.findByRole("button", { name: "History Water" }));

    expect(await screen.findByRole("heading", { name: "The last 12 months" })).toBeVisible();
    expect(
      screen.getByText(
        "Watered about every 6 days in July, and every 11 in January. " +
          "Sunfleck predicted every 7 days.",
      ),
    ).toBeVisible();
    const table = screen.getByRole("table", { name: "Watering, month by month" });
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(13);
    expect(rows[3]).toHaveTextContent("July 2025566.5000");
    expect(rows[9]).toHaveTextContent("January 2026311–210");
    const chart = screen.getByTestId("plant-year");
    // A point for each month watered (no runs of two), and the dot for January's soil.
    expect(chart.querySelectorAll("circle")).toHaveLength(4);
    expect(chart.querySelector("[fill='var(--mantine-color-yellow-6)']")).not.toBeNull();
    expect(screen.getByText("1.5 L of water in the last 12 months.")).toBeVisible();
    expect(await accessibilityProblems(careCard())).toEqual([]);
  });

  it("shows the months the plant was in flower, as a row under the chart", async () => {
    signInAs({ ...ada, role: "viewer" });
    withPlant([waterSchedule]);
    const months = lastTwelveMonths();
    Object.assign(months[0] ?? {}, { in_flower_days: 3 });
    Object.assign(months[10] ?? {}, { in_flower_days: 20 });
    Object.assign(months[11] ?? {}, { in_flower_days: 15 });
    withYear(months);
    const { user } = renderApp("/plants/7");

    await user.click(await screen.findByRole("button", { name: "History Water" }));

    expect(
      await screen.findByText(
        /Sunfleck predicted every 7 days\. In flower in May, March, and April\./,
      ),
    ).toBeVisible();
    expect(screen.getByText(/Pink row: in flower\./)).toBeVisible();
    const table = screen.getByRole("table", { name: "Watering, month by month" });
    expect(within(table).getByRole("columnheader", { name: "Days in flower" })).toBeInTheDocument();
    expect(within(table).getAllByRole("row")[12]).toHaveTextContent("April 20260––00015");
    // Two runs: May, then March and April.
    expect(screen.getAllByTestId("chart-strip")).toHaveLength(2);
    expect(await accessibilityProblems(careCard())).toEqual([]);
  });

  it("shows how Sunfleck learns, when asked", async () => {
    signInAs({ ...ada, role: "viewer" });
    withPlant([waterSchedule]);
    withYear(lastTwelveMonths());
    let asked = false;
    server.use(
      http.get("*/api/v1/care-schedules/1/learning", () => {
        asked = true;
        return HttpResponse.json({
          soil_answers: 7,
          feedback: 0.81,
          lowest: 0.6,
          highest: 1.6,
          changes: [
            {
              from_days: 8,
              to_days: 6,
              changed_on: "2026-04-02",
              factor: {
                code: "feedback",
                before: null,
                after: {
                  code: "feedback",
                  multiplier: 0.81,
                  details: { too_dry: 2, just_right: 5, still_wet: 0 },
                },
              },
            },
          ],
        });
      }),
    );
    const { user } = renderApp("/plants/7");

    await user.click(await screen.findByRole("button", { name: "History Water" }));
    const show = await screen.findByRole("button", { name: "Show how Sunfleck learns" });
    expect(asked).toBe(false);
    await user.click(show);

    expect(
      await screen.findByText("Learned from its last 7 soil answers (it keeps the last 10)."),
    ).toBeVisible();
    expect(
      screen.getByText(
        "Right now the soil answers make its interval ×0.81 as long as it would be " +
          "otherwise. They can take it from ×0.6 to ×1.6.",
      ),
    ).toBeVisible();
    expect(screen.getByText("January: 1 of 3 answers")).toBeVisible();
    expect(screen.getByText(/^More often since Apr 2, 2026: every 6 days, was 8\./)).toBeVisible();
    expect(await accessibilityProblems(careCard())).toEqual([]);
  });

  it("has no flowering row for a plant that didn't flower in those months", async () => {
    signInAs({ ...ada, role: "viewer" });
    withPlant([waterSchedule]);
    withYear(lastTwelveMonths());
    const { user } = renderApp("/plants/7");

    await user.click(await screen.findByRole("button", { name: "History Water" }));

    await screen.findByRole("heading", { name: "The last 12 months" });
    expect(screen.queryByTestId("chart-strip")).not.toBeInTheDocument();
    expect(screen.queryByText(/in flower/i)).not.toBeInTheDocument();
  });

  it("isn't offered until the care has been logged", async () => {
    signInAs({ ...ada, role: "viewer" });
    const notLogged: Factor = {
      code: "not_logged",
      multiplier: 1,
      details: { since: "2026-04-01" },
    };
    withPlant([{ ...waterSchedule, factors: [season, notLogged] }]);
    renderApp("/plants/7");

    await screen.findByRole("heading", { name: "Care" });
    expect(await within(careCard()).findByRole("button", { name: "Why? Water" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "History Water" })).not.toBeInTheDocument();
  });
});

/** A year of months from May 2025, watered in July and January. */
function lastTwelveMonths() {
  const months = Array.from({ length: 12 }, (_, index) => {
    const at = new Date(2025, 4 + index, 1);
    return {
      month: `${String(at.getFullYear())}-${String(at.getMonth() + 1).padStart(2, "0")}-01`,
      waterings: 0,
      typical_days: null,
      predicted_days: null,
      too_dry: 0,
      just_right: 0,
      still_wet: 0,
      in_flower_days: 0,
    };
  });
  Object.assign(months[2] ?? {}, { waterings: 5, typical_days: 6, predicted_days: 6.5 });
  Object.assign(months[8] ?? {}, { waterings: 3, typical_days: 11, too_dry: 2, just_right: 1 });
  return months;
}

function withYear(months: ReturnType<typeof lastTwelveMonths>) {
  server.use(
    http.get("*/api/v1/care-schedules/1/history", () =>
      HttpResponse.json([historyEntry(1, "2026-04-14", {}, { feedback: "too_dry" })]),
    ),
    http.get("*/api/v1/care-schedules/1/soil-summary", () =>
      HttpResponse.json({ recent: soil(1, 0, 0), earlier: soil(0, 0, 0) }),
    ),
    http.get("*/api/v1/care-schedules/1/year", () =>
      HttpResponse.json({
        months,
        usage: {
          water: [{ month: "2026-04-01", measured_ml: 1500, estimated_ml: 0, without_amount: 0 }],
          fertilizers: [],
        },
      }),
    ),
  );
}

function soil(tooDry: number, justRight: number, stillWet: number): SoilPeriod {
  return {
    since: "2026-01-16",
    until: "2026-04-15",
    too_dry: tooDry,
    just_right: justRight,
    still_wet: stillWet,
  };
}

describe("how often the soil was just right", () => {
  const describe_ = (recent: SoilPeriod, earlier: SoilPeriod) =>
    describeSoilSummary({ recent, earlier }, t);

  it("says nothing without answers in the last 90 days", () => {
    expect(describe_(soil(0, 0, 0), soil(1, 4, 0))).toEqual([]);
  });

  it("counts the answers, and the ones that weren't just right", () => {
    expect(describe_(soil(0, 1, 0), soil(0, 0, 0))).toEqual([
      "In the last 90 days, the soil was just right 1 of 1 time when watering.",
    ]);
    expect(describe_(soil(1, 1, 0), soil(0, 0, 0))).toEqual([
      "In the last 90 days, the soil was just right 1 of 2 times when watering.",
      "1 too dry.",
    ]);
    expect(describe_(soil(2, 1, 1), soil(0, 0, 0))[1]).toBe("2 too dry, 1 still wet.");
    expect(describe_(soil(0, 1, 3), soil(0, 0, 0))[1]).toBe("3 still wet.");
  });

  it("compares with the 90 days before, once each has a few answers", () => {
    const now = soil(1, 4, 0); // 80%
    expect(describe_(now, soil(2, 2, 1)).at(-1)).toBe("Better than the 90 days before: 2 of 5.");
    expect(describe_(soil(2, 2, 1), now).at(-1)).toBe("Not as good as the 90 days before: 4 of 5.");
    expect(describe_(now, soil(1, 3, 0)).at(-1)).toBe(
      "About the same as the 90 days before: 3 of 4.",
    );
    expect(describe_(now, soil(1, 1, 0))).toHaveLength(2); // too few before to compare
  });
});
