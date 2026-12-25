# Measured temperature and humidity in the predictions: a proposal

This proposal was for the maintainer to decide on before any code was written. It picks up
[decision 6 of the Peony plan](peony-plan-2026-11.md#6-temperature-and-humidity-sensors), which
kept temperature and humidity sensors out of 1.6: they're shown on a plant's page, but change
nothing. It also answers a related question: would
[electrical conductivity (EC)](#electrical-conductivity-ec) be useful? Measured
temperature and humidity were released in 2.12 Calathea; EC isn't used. The decisions are
[at the end](#decided-2026-12-24).

**In short:** for an indoor plant with an air temperature or humidity sensor, use its average
over the last week instead of what was typed in for the room, and say so in **Why?**. It's a
small change, with no database changes. EC shouldn't move fertilizing dates.

## What's there already

- **The engine already uses both, indoors.** A room warmer than the middle of the profile's
  ideal range shortens the watering interval by 2.5% per °C, and dry air shortens it too. Each
  can change it by at most 20% (`temperature_factor` and `humidity_factor` in
  `prediction/engine.py`).
- **The numbers are rough.** Temperature is the middle of the room's typical lowest and
  highest, if someone filled them in. Humidity is the room's setting, or an estimate from the
  weather while it's cold outside, or nothing.
- **The better numbers are already kept.** `SensorDay` has each sensor's lowest, highest and
  average for every day, and they're in exports.
- **Outdoors is different.** The weather plugin covers temperature and humidity there, and the
  engine ignores the room's.
- **Fertilizing uses neither.** Its dates come from the profile, the pause months and
  slow-release fertilizers. This proposal doesn't change that.

## What it would change

A tropical aroid (ideal 18–27 °C) with no other factors, worked out with today's engine:

| The room | January | July |
|---|---|---|
| Typed in: 18–22 °C, humidity not known | 13 days | 6 days |
| Measured: 24 °C, 30% | 10 days | 5 days |
| Measured: 17 °C, 65% | 16 days | 8 days |

So it matters most in winter, when intervals are long and heated rooms are dry.

**With a soil sensor it matters less.** Once a soil sensor has learned its watering point,
today's reading still decides whether watering is due today. The interval then sets the dates
further ahead, and the limits on how far the sensor can move the date. The plants that gain
most have an air sensor but no soil sensor.

## Decisions

### 1. Which number to use

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **The average of the last 7 full days**, not counting today. A day counts with at least 12 readings, and 3 such days are needed; with fewer, the room's setting is used, as now | One query for all plants, next to the soil sensors in `load_histories`; used in `conditions_for` | Follows a real change (the heating comes on) a few days late |
| B | The latest reading | Smaller | Dates jump about: an open window or a shower moves them, and day and night differ |
| C | The last 30 days | As A | Too slow for the start of the heating season, which is when it matters most |

**Recommended: A.** Watering follows the week, not the hour. It also needs no new
recalculation, because schedules are worked out again each day anyway. When a sensor goes
quiet, its days drop out of the week and the room's setting comes back by itself, within 5 days.

Two details:

- **Round before using it:** to 1 °C and 5%. Otherwise the average changes a little every day,
  and each change adds a row to the schedule's history.
- **12 readings a day is a starting guess.** Some battery sensors only report when something
  changes, so their average leans towards the busier hours. Check it with a real sensor.

### 2. Which sensors to use

Until now a temperature sensor was only for looking at, so some people may have chosen the
soil temperature or the dew point. Home Assistant gives all three the same device class
(`temperature`), so Sunfleck can't tell them apart. In the same way, some soil sensors report
moisture as `humidity`.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Use every chosen sensor.** Choosing one says "Choose the air's temperature, not the soil's or the dew point", **Why?** names the sensor, and the release notes ask people to check | Text only | A wrong sensor changes watering until someone notices. The 20% limit keeps it small: with a dew point of 8 °C, the aroid above goes from 13 days to 14 in January. Soil moisture read as air humidity can reach the full 20% |
| B | **A switch on each sensor,** "Use for watering", off for sensors chosen before the update | A new field, a migration, export and import, the API and the menu | One more setting to understand, and most people with a useful sensor won't find it |
| C | **Offer to fill in the room** from the sensor: "Measured 21–25 °C. Use this for the room?" | A new suggestion on the room's page | The room's numbers are out of date again next season, but nothing changes without a yes |

**Recommended: A.** The effect is limited, visible and easy to undo by removing the sensor. If
changing existing plants without asking feels wrong, B is the careful choice.

### 3. How to use the two together

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Keep the two factors as they are,** with better numbers. Each works alone, so a plant with only a temperature sensor gains too | None in the engine's sums | Heat and dry air are counted separately, which is rougher than real evaporation |
| B | **One factor from the vapour pressure deficit (VPD),** which combines them | A new factor, new words in **Why?**, new tuning | Changes watering for everyone, including people without sensors, and "VPD" is hard to explain |

**Recommended: A.**

### 4. Sensors on outdoor plants

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Shown, not used,** as now | None | An unheated greenhouse set as outdoor doesn't gain |
| B | Used instead of the weather's numbers | The weather plugin would have to leave its own factors out | Heat counted twice if it doesn't, and a sensor in the sun reads far too high |

**Recommended: A.**

## What people would see

- **Why?** says where the number is from: "The air is about 24 °C, measured by Living room
  temperature over the last week; its care profile likes 18–27 °C".
- **The Sensors card** says whether a sensor is used: "Used for watering: 24 °C on average over
  the last 6 full days", or "Not used yet: it needs 3 full days of readings".
- **Dates may move by a few days** after the update, for plants that already have a sensor.
  The release notes say so.

If a plant's soil answers had already corrected for a wrong room temperature, that correction
stays, and the better number is added to it. The date can be off until new answers balance it.
Forgetting the old answers would lose more than it fixes, so the proposal leaves them.

## Not in this proposal

- **"What could be wrong?"** also uses the room's settings, for air that's too dry, too cold or
  too hot. Measured values would help there too, as a separate PR.
- **Several temperatures for a plant** (air, soil, dew point). Only air temperature would be
  used, and Home Assistant shows the others.
- **Sensors chosen for a room** instead of a plant. For now, choose the same sensor for each
  plant in the room.
- **The humidity estimate** keeps using the room's typed-in temperature.

## What it touches

- **Models, export and dataset:** nothing changes with 2A.
- **API:** additions only. The `temperature` and `humidity` factors get the sensor's name in
  their details, and a plant sensor gets an optional weekly average. This needs
  `make api-types` and `make stability-baseline`.
- **Plugin interface:** `Conditions` gets two optional fields, `temperature_sensor` and
  `humidity_sensor`, with the sensors' names. Plugins that read `CareContext.conditions` get the
  measured numbers there.
- **Tests:** the average (gaps, too few days, time zones, a quiet sensor), one query however
  many plants, rounding that keeps the history quiet, and an outdoor plant that doesn't change.
- **Text:** English and Spanish, the user guide (which now says these sensors are "shown, not
  used") and the changelog.

| # | PR | Roughly |
|---|---|---|
| 1 | This proposal | docs only |
| 2 | `feat(prediction)`: a week of measured temperature and humidity, in the interval and in **Why?** | ~250 lines |
| 3 | `feat(sensors)`: the Sensors card says whether a sensor is used, and which temperature to choose | ~150 lines |

PRs 2 and 3 go in the same release, so nobody's dates move without the explanation.

## Electrical conductivity (EC)

EC shows how much dissolved salt is in the soil, and most fertilizers are salts. Some plant
sensors measure it, and Home Assistant has a device class for it (`conductivity`).

**It isn't good enough to set fertilizing dates:**

- **It follows water as well as fertilizer.** These sensors mostly measure the soil, water and
  air together ("bulk" EC), which goes up when the soil is wet. Watering with plain water can
  look like feeding. Temperature moves it too.
- **There's no number to compare it with.** Growers' targets are for water collected from the
  pot or a lab-style extract, and even those two differ: for light feeders,
  [Purdue](https://ag.purdue.edu/department/hla/extension/extension-publications-library/ext-pubs/ho-237-w.html)
  gives 1.0–2.6 mS/cm for one and 0.76–2.0 for the other. A probe's reading is a third kind.
- **It doesn't say which salt.** Hard tap water raises it as fertilizer does, and it can't show
  that nitrogen is missing.
- **A low reading doesn't mean "feed me".** A plant resting in winter needs no fertilizer,
  whatever the sensor says.

**What it could be useful for:** noticing salt building up. Extension services recommend
flushing houseplants with plain water, but on the calendar: every
[4 to 6 months](https://extension.umd.edu/resource/mineral-and-fertilizer-salt-deposits-indoor-plants)
(Maryland) or every
[2 or 3 months](https://ucanr.edu/blog/stanislaus-sprout/article/leach-your-houseplants-avoid-salt-problems)
(California). A sensor could say when it's worth doing, by comparing the plant only with itself
at about the same soil moisture. Sunfleck already keeps the soil moisture reading from just
before watering, and could keep EC beside it.

| | Option | Scope | Risk |
|---|---|---|---|
| A | Leave it out | None | People with such a sensor look at it in Home Assistant |
| **B** | **Show it,** as a fifth kind of sensor, with its 30-day chart, and keep the reading from just before watering | ~200 lines: the kind, the plugin's units, the texts, and a glossary entry | People may read too much into it; the text must say it isn't a fertilizer gauge |
| C | **B, and a hint to flush the pot** when EC keeps rising at the same soil moisture | A new finding, with limits to tune | No real readings to tune it with yet, so false alarms are likely |
| D | Move fertilizing dates | A second learning loop | Wrong dates, for the reasons above. Too much fertilizer harms a plant more than too little |

**Recommended: B, after measured air, and only if someone has a sensor to try it with.** C can
follow once there are a few months of real readings. D isn't recommended.

**How this was checked (2026-12-24):** the Purdue, Maryland and California pages were read, and
the device class was checked in Home Assistant's source. That bulk EC follows water and
temperature comes from summaries of studies found by searching, such as
[HortScience 41(1):210](https://www.sciencegate.app/document/10.21273/hortsci.41.1.210); the
papers themselves couldn't be opened. Read them before writing any of this in the app.

## For the maintainer to decide

1. Which number: **A** (the last 7 full days), B or C?
2. Which sensors: **A** (every chosen sensor), B (a switch, off for existing ones) or C?
3. Together: **A** (the two factors, as now) or B (VPD)?
4. Outdoors: **A** (shown, not used) or B?
5. EC: A, **B** (show it, later), C or D?
6. Is there a real air sensor to try this with before the release?

### Decided (2026-12-24)

1. **Decisions 1 to 4: as recommended** (option A each time). The last 7 full days, rounded to
   1 °C and 5%; every chosen sensor is used, with the choice explained; the two factors stay as
   they are; outdoors, sensors are shown, not used.
2. **EC: as recommended (B), later:** shown only, once someone has a sensor to try it with. It
   doesn't move fertilizing dates.
3. **Still open:** whether 12 readings a day is right. The tests use made-up readings, so check
   it with a real sensor.
