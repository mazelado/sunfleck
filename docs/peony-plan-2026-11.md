# Sensors that inform (1.6 Peony): the plan

This plan was for the maintainer to decide on before any code was written, as the
[sensors plan](sensors-plan-2026-11.md) was for 1.4 and the
[fertilizer plan](fertilizer-plan-2026-11.md) for 1.5. Peony lets a sensor change when a plant
is due, adds a hook to the plugin API, and sends something to Home Assistant for the first
time. Each of these is hard to undo once it ships. The decisions are
[at the end](#decided-2026-11-29).

What the [roadmap](roadmap.md#peony-sensors-that-inform-released) promises for 1.6:

- **Readings calibrated by your own answers:** what a plant's sensor reads when its soil was
  too dry, just right or still wet.
- **A factor in Why?:** "the soil is still moist: wait", or "drier than usual: water sooner".
  As with every factor, it's shown, and reminders follow the new date.
- **"Needs water" for Home Assistant,** for each plant, to use in dashboards and automations
  there.
- **Measured light,** where there's a light sensor, next to the estimate from windows and
  grow lights.

What is **not** in 1.6: measured temperature and humidity in the predictions (see
[decision 6](#6-temperature-and-humidity-sensors)); a conductivity (EC) sensor kind; MQTT
without Home Assistant ([more integrations](roadmap.md#more-integrations)); sensors chosen per
place rather than per plant.

## What's there already

- **Sensors (1.4):** `PlantSensor` is the sensor chosen for a plant, at most one of each kind,
  with its latest reading. `SensorDay` keeps the lowest, highest, average and last value of
  each day, and how many readings there were. The worker reads every sensor every 15 minutes
  (`sensors.read_sensors`). Choosing a different sensor for a kind replaces the row, so its
  `created_at` is when the current sensor was chosen; it's in exports.
- **Readings kept with care (1.4):** when watering is logged, or skipped, with a "How was the
  soil?" answer, the plant's soil moisture reading from the hour before is kept with it
  (`CareReading`). These pairs are what calibration needs, and they've been collected since
  1.4.0 (2026-11-27), so the first households will have only a few when 1.6 ships.
- **Soil feedback in the predictions:** the last 10 answers make the `feedback` factor. Each
  "too dry" shortens the interval by 10% and each "still wet" lengthens it by 12.5%, kept
  between 0.6 and 1.6 times. The answers tune the interval; nothing yet looks at the soil
  *today*.
- **Due dates from outside the interval:** an `Adjustment` can carry a `not_before` (wait until
  then) or a `due_on` of its own (kept between half and double the interval). The weather
  plugin uses both. Peony's soil factor can use the same mechanism.
- **Reminders** are sent once a day, at the time each person chooses (`notifications.send_due`,
  every 15 minutes, within a 3-hour window). Today shows what's due whenever it's opened.
- **The Home Assistant plugin** only reads: `GET /api/`, `/api/states` and
  `/api/states/<entity>`, with a long-lived access token. Its `sends_data_to` says that only
  the token and entity ids leave Sunfleck.
- **Light** is estimated as a daily light integral (DLI, mol/m²/day) from windows, grow lights
  and outdoor exposure (`prediction/light.py`), and shown season by season on the plant page
  (`places/light_report.py`).

## Decisions

### 1. Calibrating soil readings

Every soil sensor reads differently in every pot and soil: 30% can be dry for one plant and
wet for the next. Calibration finds, for one plant and one sensor, the reading at which it's
time to water: the **watering point**.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Learned from the answers:** the readings kept with "too dry", "just right" and "still wet". The watering point sits where "just right" answers are, between "too dry" and "still wet" ones. Worked out when needed, not stored. Only answers since the current sensor was chosen count | A pure function in `prediction/`, with property tests; nothing new in the database except decision 1b | Needs a few answers before it says anything; answers given carelessly give a careless point. Both are shown, not hidden (below) |
| B | **Set by hand:** an Editor types "water below 28%" on the Sensors card | One field, a form | People don't know what number their sensor means; that's the whole problem. The roadmap promises calibration by answers |
| C | **Generic thresholds** from the profile's `let_dry` (e.g. "top half" → 30%) | A small table | Readings differ too much between sensors and soils for one table to be right; it would tell people to water wet plants |

**Recommended: A.** The details:

- **When it's ready:** at least **3 answers, of at least 2 kinds** (e.g. two "just right" and
  a "still wet"). Until then, **Why?** says "The soil sensor is learning: 1 of 3 answers so
  far", and the log dialog asks "How was the soil?" a little more clearly for that plant.
- **The point:** the median of the "just right" readings, kept above the highest "too dry"
  one and below the lowest "still wet" one where those don't overlap. Without any "just right"
  answer, halfway between the highest "too dry" and the lowest "still wet". The last 10
  answers count, as for the feedback factor, so it follows a plant that's been repotted.
- **Shown on the Sensors card:** "Water at about 28%: learned from 5 answers". People can see
  a point that looks wrong.
- **Answers that disagree** (a "still wet" below a "too dry") are not an error: the median
  still gives a point, and the card says "The answers don't agree yet". Nothing is thrown away.

**1b. Starting again.** After repotting, or moving the sensor in the pot, the old answers are
wrong. Choosing the sensor again doesn't reset anything (it's the same sensor), so the
Sensors card gets **Start learning again**, which sets a new `calibrated_since` date on the
`PlantSensor` (null by default: since it was chosen). It's in exports as a new optional field.

### 2. The soil factor in **Why?**

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Today's reading decides today; the interval decides further ahead.** With a calibrated sensor and a reading less than 3 hours old: above the watering point when watering is due, it's put off until tomorrow, and checked again ("The soil is still moist (42%, water at about 28%): wait"). Below the point before the due date, it's due today ("Drier than usual (24%): water now"). Within the limits plugins' due dates already have: half to double the interval | One factor, two codes (`soil_moist`, `soil_dry`), reusing `not_before` and `due_on` | A faulty or unplugged sensor could put watering off: the limit stops it at double the interval, and a reading more than 3 hours old is ignored (`soil_sensor_stale` is shown) |
| B | **A forecast from the drying rate:** from the last days' readings, estimate when the soil reaches the watering point, and make that the due date | A trend over `SensorDay`s, more tuning | Soil dries in curves, not lines, and a single watering or a sunny week throws the slope off. Harder to explain in **Why?**. Better done once A shows how real sensors behave |
| C | **Shown, not used:** the reading next to the watering point in **Why?**, the date unchanged | Smallest | The roadmap promises that reminders follow the new date |

**Recommended: A.** The `feedback` factor stays as it is and keeps tuning the interval. The
soil factor is worked out by Sunfleck in `care/schedules.py`, not through `care_factors`:
Sunfleck owns the readings (decision 1 of the sensors plan), so no plugin has to.

Plants whose care profile lets the soil dry completely (cacti, succulents) work the same way;
their "just right" readings are simply lower.

### 3. Keeping dates up to date as the soil dries

Today, a plant's schedule is recalculated when care is logged, when something about the plant
changes, and once a day. A soil factor needs more: a plant can cross its watering point at any
time.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Recalculate when a reading crosses the watering point,** right after the 15-minute read, only for the plants that crossed it | A few lines in `collect_readings`, a test | Small: a few recalculations a day per plant, not 96 |
| B | Recalculate every plant with a soil sensor after every read | Simplest | 96 recalculations a day per plant, each asking the weather plugin; too much for a Raspberry Pi with many plants |

**Recommended: A.**

**Reminders:** a plant that turns dry after today's reminder was sent shows on Today at once,
and is in the next reminder. Sending a second reminder the same day is left out of 1.6: it's a
new kind of notification, and people may not want two a day. If the first households ask for
it, it can be an option later.

### 4. "Needs water" for Home Assistant

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **The Home Assistant plugin pushes a state for each plant** with `POST /api/states/binary_sensor.sunfleck_plant_<id>_needs_water`: on or off, with the plant's name, when watering is due, and a link to its page. Through a **new hook**, `care_status(statuses, settings)`, which Sunfleck calls after recalculating and every 15 minutes. Off until the Admin ticks **Share plants' watering with Home Assistant** in the plugin's settings | One hook and its type (`CareStatus`), a setting, the push, `sends_data_to` updated | States set this way aren't saved by Home Assistant: after it restarts they're gone until the next push (at most 15 minutes). They can't be renamed in Home Assistant's interface (no unique id). Plant names now go to Home Assistant, which the setting and the Plugins page say |
| B | **A private JSON feed**, like the iCal address: `GET /api/v1/status/<token>.json`, which Home Assistant's `rest` integration reads; templates there make a sensor per plant | No new hook, reuses the calendar's token pattern; works without the plugin | Each person writes YAML in Home Assistant; the docs need a worked example. A second kind of secret address to manage |
| C | **A custom Home Assistant integration** (installed through HACS), with devices and entities per plant | A separate project in Home Assistant's own Python, its own releases | The best result in Home Assistant, but much larger than a release step, and it needs personal API tokens ([more integrations](roadmap.md#more-integrations)) first |
| D | **MQTT discovery:** Sunfleck publishes each plant to an MQTT broker, and Home Assistant creates lasting entities | A new dependency (an MQTT client), a broker to set up | Entities survive restarts and can be renamed, but it needs a broker many households don't run, and a dependency, for one feature |

**Recommended: A.** It needs nothing more from people who already use the plugin, and it's the
same direction as everything else in the plugin. The new type, added to plugin API version 1:

```python
@dataclass(frozen=True)
class CareStatus:
    """Whether a plant needs a kind of care now, for plugins that share it elsewhere."""
    plant_id: int
    plant_name: str
    care: str            # "water" in 1.6; a plain string, so others can be added
    needs_it: bool       # due today or overdue
    due_on: date | None  # None while not needed (a resting season)
    url: str             # the plant's page
```

The plugin pushes only states that changed since its last push, plus all of them every hour,
so a restarted Home Assistant gets them back without a request per plant every 15 minutes.
Plants removed from Sunfleck are pushed as `unavailable` once. B can follow later for people
who don't want to give Sunfleck a Home Assistant token, if anyone asks.

### 5. Measured light

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Shown next to the estimate** on the plant's light card: "Measured: about 6 mol/m²/day (last 7 days). Estimated for winter: 8". From each day's average illuminance: DLI ≈ average lx × 0.0185 × 86,400 / 1,000,000, the usual conversion for daylight. Only days with readings for at least 20 hours count; fewer than 3 such days, nothing is shown | A small function, a line on the card, the source cited in the user guide | The conversion is for daylight; under white LED grow lights it can read up to a third high, which the card says. A sensor in the shade of a leaf reads low: shown, not used |
| B | **Also used by the predictions,** instead of the estimate, in the light factor | As A, plus the engine | A misplaced sensor would change watering silently. Better once A shows how measured and estimated light compare in real homes |
| C | Raw lux only | Smallest | Lux can't be compared with the DLI the care profiles use; people can't do anything with it |

**Recommended: A.**

### 6. Temperature and humidity sensors

Not on the roadmap for 1.6, but the question will come: the predictions use the location's
temperature and humidity (or the humidity estimated from the weather), not a sensor's.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Not in 1.6:** shown on the Sensors card, as now | None | None |
| B | **The last 7 days' average** used instead of the location's settings, with a factor saying so | Small, in `conditions_for` | One more change to watering in a release that already adds one; harder to tell which one moved a date |

**Recommended: A** for 1.6, and B in a later release if the soil factor works well.

## API, export and plugin interface

- **API (additions only, so `/api/v1`):** a plant sensor gets an optional `calibration`
  (`watering_point`, `answers`, `ready`, `agrees`), and `POST
  /api/v1/plants/{id}/sensors/{kind}/recalibrate` (Editors). The plant's light report gets an
  optional `measured_dli` and `measured_days`. New factor codes: `soil_moist`, `soil_dry`,
  `soil_learning`, `soil_sensor_stale`. `make api-types`, `make stability-baseline`, a body for
  the isolation test.
- **Export:** `calibrated_since` on sensors, optional, so the format version stays 1 and 1.5
  exports import unchanged. Calibration itself is worked out from readings already exported.
- **Plugin API:** the `care_status` hook and the `CareStatus` type, in `plugins-v1.json` and
  [plugins.md](plugins.md). The Home Assistant plugin's new setting is optional and off.
- **Dataset:** nothing changes.

## How it lands (a series of PRs)

| # | PR | Roughly |
|---|---|---|
| 1 | This plan | docs only |
| 2 | `feat(sensors)`: calibration from the soil answers, on the Sensors card, with **Start learning again** (decision 1) | ~350 lines |
| 3 | `feat(prediction)`: the soil factor in **Why?**, and dates kept up to date as the soil dries (decisions 2, 3) | ~300 lines |
| 4 | `feat(plugins)`: the `care_status` hook, and "needs water" in the Home Assistant plugin (decision 4) | ~350 lines |
| 5 | `feat(places)`: measured light next to the estimate (decision 5) | ~200 lines |

PRs 4 and 5 don't depend on 2 and 3, so they can go ahead in any order. English and Spanish,
the user guide and the changelog go with each. Then the release (1.6.0 Peony) as for 1.5.

Like 1.4, the soil factor can only be tested against a fake Home Assistant and made-up
readings, unless a real plant sensor is available before the release.

## For the maintainer to decide

1. Calibration: **A** (learned from the answers, 3 answers of 2 kinds, with **Start learning
   again**), B or C?
2. The soil factor: **A** (today's reading decides today, within half to double the interval),
   B or C?
3. Recalculating: **A** (only when a reading crosses the watering point), or B? And is one
   reminder a day still right when a plant turns dry later?
4. "Needs water": **A** (the plugin pushes states, through a new `care_status` hook, off until
   the Admin turns it on), B, C or D? And the entity id: `binary_sensor.sunfleck_plant_<id>_needs_water`
   (stable when a plant is renamed), or from the plant's name?
5. Measured light: **A** (shown next to the estimate, not used), B or C?
6. Temperature and humidity sensors in the predictions: **A** (not in 1.6), or B?
7. Is there a real plant sensor (soil moisture, ideally with light) to try 1.6 against before
   the release? Without one, the release notes say, as for 1.4, that the soil factor was tested
   with a fake server only.

### Decided (2026-11-29)

1. **Decisions 1 to 6: as recommended** (option A each time). The watering point is learned
   from the soil answers (3 answers of at least 2 kinds, with **Start learning again**); today's
   reading decides today, within half to double the interval; schedules are recalculated only
   when a reading crosses the watering point, and reminders stay once a day; the Home Assistant
   plugin pushes "needs water" through a new `care_status` hook, off until an Admin turns it on;
   measured light is shown next to the estimate, not used; temperature and humidity sensors stay
   out of the predictions in 1.6.
2. **The entity id is from the plant's id**, `binary_sensor.sunfleck_plant_<id>_needs_water`, so
   it stays the same when a plant is renamed.
3. **No real plant sensor yet.** The soil factor, calibration and measured light are tested
   with a fake Home Assistant server and made-up readings only, and the release notes say so.
