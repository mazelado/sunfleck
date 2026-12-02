# The right place and the right time (2.1 Rose): the plan

This plan is for the maintainer to decide on before any code is written, as the
[Quince plan](quince-plan-2026-11.md) was for 2.0. Most of Rose is about what's shown, and can
be changed later. Two parts can't be changed easily once they ship: **what Sunfleck remembers
about a sowing** (a new model, in every export from then on), and **how the forecast reaches the
planting-out check** (an addition to the plugin interface, which stays in version 1 for good).
The decisions are recorded [at the end](#decided).

What the [roadmap](roadmap.md#rose-the-right-place-and-the-right-time-released) promises for
2.1, from [the plan after Peony](next-releases-plan-2026-11.md):

- **Finding the best spot** (C1): the household's spots that suit a plant, or a wish, by
  estimated light through the year.
- **Every room in the app** (C1b): asked for where it helps, a form to add several rooms at
  once, and rooms without a light estimate marked on the Places page.
- **What to start, and when, before you have the seeds** (D1): sowing dates on each crop in the
  Care guide and on wishes, "What can I start now?", and what's left when it's too late.
- **Reminders to sow and plant out** (D2), in the digest and push notifications.
- **A bright enough spot for seedlings** (D3), with a grow light suggested when it's too weak.
- **Hardening off** (D4): 14 days before planting out, with a short daily guide.
- **Planting out with the forecast** (D5): waiting for frost to pass, and for warm nights.
- **How long seeds take to come up** (D6 data, already in the dataset), and "Nothing yet?".

What is **not** in 2.1: part 2 of the seed-starting review (crops sown outdoors, more crops),
which runs alongside and lands as dataset patches; the compass, tried on real phones afterwards;
anything from [Sunflower](roadmap.md#sunflower-looking-back-released) onwards; timing for places
where it doesn't freeze.

**The deadline:** finished before late January 2027, so the first reminders (peppers and
aubergines, 9 to 6 weeks before a last frost in late April or May) arrive in time. The
[order of the PRs](#the-prs-in-order) puts the sowing reminders before the light work for
that reason.

Everything below only adds: the API stays `/api/v1`, the plugin interface stays version 1, and
upgrades from 2.0 need nothing but the usual backup.

## What's there already

- **The sowing calendar** (`garden/calendar.py`, `SowingCalendar.tsx`) turns a crop's steps
  (`Taxon.crop`: weeks before or after the last or first frost, and days to harvest) into dates
  at a place, for the **seeds the household has**. Today shows "In the garden now: ..." from it
  (`GardenNote`). The species page shows the same steps in weeks (`CropTiming.tsx`), not dates.
- **The dataset's crop timing** was checked against sources in
  [the seed-starting review](care-review-2026-11-seed-starting.md) and applied (#305): 15 crops
  sown indoors, with `germination_days` on 13 of them. 32 taxa have a `crop:`.
- **Not in the dataset yet,** though decided in that review: seedling light (12 mol/m²/day,
  grow lights 14–16 hours at 5–10 cm), hardening off (14 days, and its steps), and warm nights
  (10°C or above).
- **Sown** (`garden.services.sown`) adds the seedlings as an ordinary plant: the packet's name,
  its species, the chosen location, and today as `acquired_on`. Nothing marks it as a sowing,
  links it to its packet, or says whether it was sown indoors. So today, Sunfleck can't tell a
  seedling from any other plant.
- **Light estimates** (`prediction/light.py`) are per window and grow light, **per season**
  (meteorological seasons, whole months, both hemispheres), not per month. A window's light
  depends on the plant's distance from it (`PlantLight.distance_cm`, 100 cm if not known).
  The light card (`plant_light_report`) and the location's light (`location_light`) both use
  them, and the watering prediction too.
- **Locations** have windows (direction only) and grow lights (PPFD, the distance it was
  measured at, hours). Indoor locations with neither have no light estimate.
- **The digest** (`notifications/digest.py`) lists today's care by room, and frost alerts from
  the weather plugin. Push notifications send the same message (`compose`).
- **The weather plugin** forecasts 7 days, and raises a `frost` alert for the first night in
  the next 3 at or below its frost temperature. `SiteConditions` carries current conditions,
  today's low and high, and alerts; not the days after today.
- **Wishes** have a name, an optional species, a link and notes. They don't appear anywhere
  else in the app.

## Decisions

### 1. What a "spot" is, when finding the best one (C1)

A plant's light today comes from the windows and grow lights it's linked to, each at its own
distance. To say "about twice the light it gets now" somewhere else, Sunfleck has to guess where
in that room the plant would stand.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Each window and grow light is a spot,** with the plant at the same distance from it as from its own window now (100 cm if not known). A grow light at the distance its brightness was measured | A selector reusing `source_light`; one list per plant | Two windows in one room count as two spots, not one brighter room; a plant can be near both, but the finder doesn't suggest that |
| B | **Each room is a spot:** all its windows and grow lights added up, at a typical distance | The same | A big room with two windows looks brighter than any place in it is; "Bedroom" says nothing about where in it |
| C | **Each window at two distances:** "on the sill" (30 cm) and "a metre in" | Twice the rows | Twice as long a list on a phone, for a difference the light card already explains |

**Recommended: A.** It compares like with like (same distance, different window), matches the
roadmap's "Bedroom, east window", and it's what the light card already shows for each source.
The list:

- **Sorted** by how many seasons the spot is "good" for the plant's profile, then by how close
  it is to the ideal in the season with the least light. Spots where it would be "low" all year
  are left out; the spot it's in now is shown first, for comparison.
- **The same kind of place:** indoor spots for an indoor plant, outdoor locations with an
  exposure for an outdoor one.
- **For a wish** with a species: the same list, "Where it would do well", without "now".
- **Always "estimated",** with a link to step 3 of the light card for the numbers.

Two new read-only endpoints, `GET /plants/{id}/spots` and `GET /wishes/{id}/spots`, both paginated
like every list. No model changes.

### 2. Adding several rooms at once (C1b)

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **One new endpoint,** `POST /sites/{id}/locations/several`, taking up to 12 rows of a name, indoor or outdoor, and a window direction (optional), and making them all or none | An endpoint with a body (an example in `BODIES` in the isolation sweep), a form | One more endpoint to keep |
| B | **The form sends one request per room,** to the endpoints that exist | Frontend only | If the fourth of six fails, three rooms exist and the form has to explain which; on a slow phone, six round trips |

**Recommended: A.** All or none is what the form promises. The rest of C1b needs no decision:
the finder and the seedling light check ask for more rooms when fewer than three rooms with
light can be compared ("Sunfleck knows 2 rooms. Add the others where a plant could go, with
their windows, to compare them all."), and the Places page marks indoor rooms that have neither
a window with a direction nor a grow light: "No light estimate", with a link to add one.

### 3. What Sunfleck remembers about a sowing (D3, D4, D5, D6)

The heart of Rose. To check a seedling's light, start hardening off, wait for warm nights and
say "Nothing yet?", Sunfleck needs to know that a plant **is a sowing**: when it was sown,
whether indoors, whether it has come up, when hardening off started, and when it was planted
out. Today it knows none of that.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **A `Sowing` in the garden app,** one to one with the plant: the seed packet (optional, kept if the packet is deleted), sown on, indoors or outdoors, came up on, hardening off from, planted out on. **Sown** makes one | A model, a migration, export and import (with a test that 2.0 exports still import), a few small endpoints | One more model to keep; sowings from before 2.1 aren't recognised (see below) |
| B | **The same fields on `Plant`** | A migration on the biggest model | Six garden-only fields on every plant, in every plant answer; the Garden switch would have to hide them everywhere |
| C | **Nothing stored:** a seedling is a plant with `propagation_method = seed`, its age from `acquired_on`, indoors from its location | No migration | "Came up" and "hardening off started" can't be known, so "Nothing yet?" and the daily guide can't work; moving the pot to the balcony for an hour would look like planting out |

**Recommended: A.** It keeps the garden in the garden app, so households without the Garden
area never see it, and it can grow (a second sowing of the same packet, a sowing that failed)
without touching `Plant`. **Sown** also sets `propagation_method = seed` on the plant, which it
doesn't today, and takes an optional date, for seeds sown a few days ago.

**Seedlings sown before 2.1** were added as ordinary plants, and nothing tells them apart from
other plants. They aren't guessed at: on the page of a plant with a crop species and no sowing,
a small "Grown from seed this year?" offers to add one by hand.

### 4. Where Rose's rules live

The decided values: seedlings need about **12 mol/m²/day**, with grow lights **14 to 16 hours**
at **5 to 10 cm**; hardening off takes **14 days**, in six steps; warm crops wait for **nights of
10°C or more**; seeds without `germination_days` usually come up in **7 to 14 days**.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **In the dataset:** a new `data/care/seedlings.yaml` with these values, the hardening-off steps' timings, and their sources, CC BY-SA like the rest, with a schema. The words of the daily guide are app text, translated with the app | A small file, a schema, a loader | The loader is new code; the file holds rules, not plant data |
| B | **Constants in `prediction/`,** with the sources in comments | The smallest | Sourced care values outside the dataset, which goes against how every other value is kept; translators and reviewers don't see them |

**Recommended: A.** These came out of a sourced review, and they're what a future review would
change. The glossary (2.0) set the line: words that explain are app text, values from sources
are data.

### 5. Seedling light by month, with seasonal estimates (D3)

The roadmap's example says "**East window, in February:** about 4 mol/m²/day". The estimates
are per season.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Months named, seasons computed:** "East window, February and March: about 4, then 7 mol/m²/day", each month's light from its season, as on the light card | A selector over the months from sowing to planting out | Coarse: February counts as winter and March as spring, a jump that the real light doesn't make |
| B | **A month-by-month sun curve** used only for seedlings | A new function in `prediction/light.py`, with property tests | The seedling check and the light card would give different numbers for the same window in the same month |
| C | **A month-by-month curve everywhere,** watering included | The same, plus every prediction moves a little | Changes every household's watering intervals in a release about seeds, and triggers "why it changed" (2.0) on many cards at once |

**Recommended: A** for 2.1. The check only decides whether to suggest a grow light, and that
decision is the same either way in almost every case (a window in late winter is far below 12).
C is worth its own release, with its own changelog line, if the light card's seasons ever feel
too coarse.

What the check shows on a seedling's page while it's indoors, from the sowing date to the
typical planting out: the light at its spot in each of those months, the 12 it needs, and, when
it's below, the brightest spot in the house from decision 1, and a grow light: "14 to 16 hours a
day, 5 to 10 cm above the seedlings, raised as they grow". With a grow light already linked, it
uses its distance (0.8).

### 6. Hardening off on Today (D4)

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Worked out, not scheduled:** Today shows "Start hardening off the tomatoes" from 14 days before the typical planting out. **Start** stores the day on the sowing; then "Tomatoes: day 3 of hardening off" with that day's step, until it's planted out | A line on Today and on the seedling's page, the daily guide, one date stored | Nothing is logged for each day; a missed day isn't noticed |
| B | **A care schedule:** a "Harden off" care type, every day for 14 days | Reuses care cards, logging, the digest, the sitter link | A care type the household didn't make appears in their settings; a schedule that ends after 14 days is new to the engine, which predicts intervals, not plans |
| C | **A 14-day checklist,** each day ticked | A, plus a row per day | More taps for a step the sources describe loosely ("a little longer each day") |

**Recommended: A.** Hardening off is a short plan, not a repeating chore. Starting it is the
person's choice, because the forecast (decision 7) can move planting out. The daily guide
follows the review's six steps, says "about", and says nothing about feeding (as decided).
It's in the digest too, on the day it's suggested to start.

### 7. Getting the forecast to the planting-out check (D5)

The check needs the next week's night lows, at the place. Today the plugin only sends today's
low and a `frost` alert for the next 3 days.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **The forecast days, in `SiteConditions`:** an optional `days` field (each day's date, low and high), from the 7 days the plugin already fetches. The rule (frost at 0°C or below, warm nights at 10°C or more, from the dataset) is in Sunfleck | One optional field in the plugin interface (additive, `plugins-v1.json`), the plugin fills it in, a selector | The interface grows by a field that other weather plugins may not fill in; then the check falls back to "typical" |
| B | **New alert kinds** from the plugin, `cold_nights` beside `frost` | No new field; a new kind | The 10°C rule, which is sourced content, ends up in the plugin's code; each weather plugin would have to know it |

**Recommended: A.** It's the smallest addition that keeps the content in the dataset, and the
same days will help the roadmap's heatwave and first-frost warnings (2.4) later. What it says on
a seedling ready to go out, from the review's decision 5 (every crop planted out after the last
frost waits for warm nights):

- **"Wait: frost likely on Thursday night (low of -1°C)."**
- **"Wait for warmer nights: below 10°C until Saturday."** For crops planted out after the frost.
- **"Good to plant out: no frost, and nights of 10°C or more, in the next 7 days."**
- **Without the weather plugin:** "From 10 May, typically. Check the forecast for frost and
  cold nights." Never presented as a forecast.

### 8. When to send sowing reminders (D2)

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **On the day a window opens:** the digest that morning (and push) says "Start peppers indoors this week (2 packets)" once, from the calendar | A few lines in `digest.py` | Someone who turns the digest on mid-window never gets that one; Today still shows it |
| B | **Every Monday while a window is open** | The same | Repeats for two or three weeks; easy to tune out |
| C | **Stored as sent,** once per window, whenever the next digest goes out | A model and its export | The most reliable, for a small gain over A |

**Recommended: A.** The digest goes out every day, so the day a window opens is never missed
by someone who has it on. Reminders cover sowing indoors and outdoors, starting hardening off,
and planting out, for seeds the household has and for wishes with a crop species ("on your
wishlist: buy seeds"). Not for "What can I start now?", which is for browsing.

## No decision needed

Listed so they aren't forgotten:

- **Sowing dates on each crop** in the Care guide: the species page's crop timing gains a line
  per place with dates: "At Home: start indoors 1–15 February, plant out from 10 May, first
  harvest from late July". From the existing calendar code, so they always agree.
- **Wishes on the sowing calendar,** marked "on your wishlist", for wishes with a crop species.
  An optional `wish` on each calendar entry next to `seed` (additive).
- **"What can I start now?"** on the Seeds page: the crops in the dataset whose sowing window
  (indoors or outdoors) is open this month at the place, with or without seeds. A new read-only
  endpoint.
- **Too late this year:** when a crop's indoor window has passed, "Too late to start indoors
  this year at Home", then what's left: sow outdoors from a date, if it can be; or buy young
  plants and plant them out from a date.
- **"Nothing yet?":** a sowing that hasn't come up shows "Sprouts usually show in 7–14 days" from
  `germination_days` (or the general 7 to 14), with **They're up** (stores the day). After the
  most days, "Nothing yet? Seeds this old may not come up", using the packet's sow-by year, with
  ways on: wait a week, sow again, or mark it as died.
- **Docs:** the user guide's garden section, and the changelog. The roadmap's "7 to 14 days" is
  already corrected to 14.

## The PRs, in order

| | PR | Size |
|---|---|---|
| 1 | The dataset: `seedlings.yaml` with its schema and sources (decision 4) | S |
| 2 | Sowings: the model, **Sown** makes one, export and import, "Grown from seed this year?" (decision 3) | M |
| 3 | Sowing dates on each crop, wishes on the calendar, "What can I start now?", too late this year | M |
| 4 | Reminders to sow, start hardening off and plant out, in the digest and push (decision 8) | S |
| 5 | Coming up: "Sprouts usually show in...", **They're up**, "Nothing yet?" | S |
| 6 | Hardening off: the line on Today, **Start**, the daily guide (decision 6) | M |
| 7 | The forecast days in `SiteConditions`, filled in by the weather plugin (decision 7) | S |
| 8 | Planting out with the forecast, and **Planted out** on the sowing | M |
| 9 | Several rooms at once, and "No light estimate" on the Places page (decision 2) | M |
| 10 | Finding the best spot, for plants and wishes (decision 1) | M |
| 11 | A bright enough spot for seedlings (decision 5) | M |
| 12 | Docs, screenshots, then the release | – |

1 and 2 come first; 3 and 4 by early January, so reminders reach people sowing in February.
9 to 11 don't depend on 3 to 8, and can go in any order with them. If time runs short, 10 and 11
are the ones to move to a 2.1.x release: the light check matters most in February, but the
sowing reminders matter first.

## Decided

On 2026-12-01, by the maintainer: **decisions 1 to 8 as recommended.**

- [1](#1-what-a-spot-is-when-finding-the-best-one-c1): **A,** each window and grow light is a
  spot, with the plant at the same distance from it as from its own window now.
- [2](#2-adding-several-rooms-at-once-c1b): **A,** one endpoint that adds every room or none.
- [3](#3-what-sunfleck-remembers-about-a-sowing-d3-d4-d5-d6): **A,** a `Sowing` in the garden
  app, one to one with the plant; seedlings from before 2.1 are offered "Grown from seed this
  year?", not guessed at.
- [4](#4-where-roses-rules-live): **A,** `data/care/seedlings.yaml`, with its sources; the words
  are app text.
- [5](#5-seedling-light-by-month-with-seasonal-estimates-d3): **A,** months named, their light
  from the seasonal estimates the light card uses.
- [6](#6-hardening-off-on-today-d4): **A,** worked out, not scheduled; **Start** stores the day.
- [7](#7-getting-the-forecast-to-the-planting-out-check-d5): **A,** an optional `days` field in
  `SiteConditions`, with the rules in Sunfleck.
- [8](#8-when-to-send-sowing-reminders-d2): **A,** once, on the day a window opens.

## Released

2.1 Rose was released on 2026-12-01, with PRs 1 to 11 (#321 to #331). What differs from the
plan, for later releases:

- **The Wishlist page** doesn't show a wish's dates: they're on the sowing calendar and the
  species' page.
- **"Nothing yet?"** links to the plant's edit page to mark it as died, rather than a one-tap
  button, as there's no endpoint for a status alone.
- **The planting-out reminder** in the digest gives the typical date; the forecast check is on
  Today and the plant's page, to avoid a weather request for each household every morning.
- **Today's hardening-off card** has no **Undo**; the plant's page and the API can take back
  **Planted out**, and the API can take back **Start**.
- **The several-rooms form** adds rooms indoors only; its endpoint also takes spots outdoors.
