# Air sensors for a whole room: a proposal

This proposal was for the maintainer to decide on before any code was written. It follows
[measured temperature and humidity](measured-air-plan-2026-12.md), and builds on that change.
The decisions are [at the end](#decided-2026-12-24).

**In short:** choose an air temperature or humidity sensor once, on the room's page, and every
plant in the room uses it. A plant's own sensor still wins. Soil moisture and light stay with
each plant: every pot dries differently, and light changes within a step of the window.

## What's there already

- **Sensors belong to a plant.** `PlantSensor` has one of each kind per plant. The same sensor
  can be chosen for many plants, but on each plant's page, one by one.
- **Indoors, a plant's air sensors predict its watering,** with the average of the last 7 full
  days. Without one, the room's typed-in temperature and humidity are used.
- **Each plant keeps its own copy of the days.** Ten plants with one shared sensor keep ten
  identical summaries a day.
- **Sunfleck asks for each sensor once,** however many plants use it, so sharing doesn't mean
  more requests to Home Assistant.
- **A plant that moves takes its sensor along.** The old room's sensor keeps predicting its
  watering until someone changes it.

"Room" here means a place inside, as in the app: it can also be a shelf or a cabinet
(`Location`).

## Decisions

### 1. Where a shared sensor lives

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **On the room, in its own tables** (`LocationSensor` and its days), with at most one temperature and one humidity sensor | Two tables, a migration, export and import, API and a card on the room's page. Collecting readings must handle both kinds of owner | The most work, but plants' sensors and their readings aren't touched |
| B | **On the room, in the table there is:** `PlantSensor` belongs to a plant *or* a room | One table changes: its `plant` becomes optional | Everything that reads a sensor's plant must allow for none, including soil calibration. The name is wrong too |
| C | **A "share with the room" switch on a plant's sensor** | One field | The room depends on one plant: when it moves, dies or is deleted, the others lose their sensor |
| D | **A button that copies the sensor** to every plant in the room now | Smallest, with no database changes | Plants added or moved in later don't get it, and those that move out keep it. Ten copies to change one by one |

**Recommended: A.** The air belongs to the room, as its temperature and humidity settings already
do. New plants get the sensor by themselves, and a plant that moves gets its new room's.

### 2. Which number wins

For temperature and humidity separately, the first of these that has a number:

1. the plant's own sensor;
2. the room's sensor;
3. the room's typed-in setting;
4. for humidity, the estimate from the weather.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **The order above.** A sensor without 3 full days of readings is passed over, so a plant's flat battery falls back to the room's sensor | One more step in `with_measured_air` | None found: **Why?** names the sensor that was used |
| B | The average of the plant's and the room's sensors | As A | Neither place is described. A plant in a humid cabinet has its own sensor because its air is different |

**Recommended: A.**

### 3. Plants that already have the same sensor

Someone may have chosen the living room's sensor for each plant already.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Leave them.** Their own sensor wins, and it gives the same number. Removing it from a plant makes the plant use the room's | None | Until it's removed, a plant that moves still takes its sensor along |
| B | **Ask when choosing the room's:** "4 plants here already use this sensor. Use the room's instead?" | A count, a question and a bulk removal | Forgets those plants' kept days, though the room keeps its own from then on |
| C | Move them over without asking | As B, without the question | Deletes readings nobody agreed to lose |

**Recommended: A.** B can follow if people ask for it.

### 4. Where to choose it

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **On the room's page,** in a new **Sensors** card. A plant's page shows the room's sensor, with a link to the room | The card and dialog there are already, for two kinds | People who start on the plant's page need the link to find it |
| B | A, and a question when adding one on a plant's page: "Only for Monty" or "For every plant in Living room" | One more step in the dialog | Easy to change every plant's watering while thinking of one |

**Recommended: A.**

## What people would see

On the room's page:

```
Sensors                                   Used for every plant in Living room
Temperature   22 °C · 5 minutes ago                                         ⋯
  Used to predict watering: 21 °C on average over the last 7 full days.
Humidity      No sensor chosen
[+ Add a sensor]
```

On a plant's page, in the **Sensors** card:

```
Soil moisture   42% · 10 minutes ago                                        ⋯
Temperature     22 °C · 5 minutes ago
  From Living room
[+ Add a sensor]
```

- The room's sensor has no **⋯** menu on the plant's page: it's changed on the room's page.
  **Add a sensor** still offers temperature, for a plant whose air is different.
- **Why?** reads as it does now: "The air is about 21 °C, measured by Living room temperature over
  the last week".
- The room's page now says watering uses the room's humidity setting. With a sensor, it says the
  sensor is used instead.
- The card is there only when a sensor plugin is on, or the room already has a sensor, as on a
  plant's page.

## Rules

- **Only air temperature and humidity.** The API refuses soil moisture and light for a room, so
  it isn't only hidden in the app.
- **Only indoors.** An outdoor place can't have a room sensor. Making a room outdoor is refused
  until its sensors are removed, as for windows and grow lights.
- **Gardeners and Admins choose,** and Viewers see, as for a plant's sensors.
- **It works at once for a plant that moves in:** the days belong to the room, so there's no wait
  for 3 full days.
- **Removing a room's sensor,** or deleting the room, forgets its days. Removing asks first.
- **Dates are worked out again** for every plant in the room when its sensor is chosen, changed or
  removed.

## Not in this proposal

- **One sensor for a whole house.** Rooms differ too much. The same sensor can be chosen for
  several rooms.
- **Several sensors averaged in one room.** One in the sun or by a radiator would skew it for
  every plant.
- **Moving plants' kept days to the room.**
- **"What could be wrong?"** and what the AI is told about a plant still use the typed-in
  settings. Measured values could help there, as a separate PR.

## What it touches

- **Models:** two new tables, for a room's sensors and their days. Existing data isn't changed.
- **Collecting readings:** plants' and rooms' sensors are read together, still with one request
  for each household and plugin. A room's days are in its site's time zone.
- **API (additions only):** list, choose and remove a room's sensors, and list a sensor's days. A
  plant's sensors get a separate list for the room's. Adding them to `items` would make other apps
  think they're the plant's, and removing one there would fail.
- **Export:** an optional list of sensors on each location. The format version stays 1, and older
  exports import with none.
- **Plugin interface:** nothing changes.
- **Tests:** the order of the four numbers, a plant that moves, a quiet sensor, one query for many
  plants, refused kinds, another household and a Viewer, and an older export.
- **Text:** English and Spanish, the user guide and the changelog.

| # | PR | Roughly |
|---|---|---|
| 1 | This proposal | docs only |
| 2 | `feat(sensors)`: a room's air sensors: models, collecting, API and export | ~400 lines |
| 3 | `feat(prediction)`: plants use their room's sensors, and **Why?** names them | ~150 lines |
| 4 | `feat(places)`: the **Sensors** card on the room's page, and the room's sensors on a plant's | ~300 lines |

All three code PRs go in the same release. Until the last one, nobody can choose a room's sensor
in the app.

## For the maintainer to decide

1. Where it lives: **A** (on the room, in its own tables), B, C or D?
2. Which number wins: **A** (the plant's own, then the room's sensor, then the settings) or B?
3. Plants that already have the same sensor: **A** (leave them), B (ask) or C?
4. Where to choose it: **A** (the room's page) or B (also from a plant)?

### Decided (2026-12-24)

**Decisions 1 to 4: as recommended** (option A each time). A room has its own sensors, in their own
tables; a plant's own sensor wins, then the room's, then the typed-in setting; plants that already
have the same sensor keep it; and a room's sensor is chosen on the room's page.
