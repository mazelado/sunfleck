# Looking back (2.2 Sunflower): the plan

This plan is for the maintainer to decide on before any code is written, as the
[Rose plan](rose-plan-2026-12.md) was for 2.1. Most of Sunflower is about what's shown, and can
be changed later. Three parts can't be changed easily once they ship, because they go into
every export from then on: **when a plant was given away or died** (decision 3), **how much
fertilizer was mixed** (decision 5) and **a fertilizer's bottle** (decision 6). The decisions
are recorded [at the end](#decided).

What the [roadmap](roadmap.md#sunflower-looking-back-released) promises for 2.2, from
[the plan after Peony](next-releases-plan-2026-11.md#graphs-and-reports):

- **A shared chart** (A1), grown from the sensor chart: no chart library, a summary in words,
  and a table for screen readers. Already decided:
  [our own charts](next-releases-plan-2026-11.md#2-charts-build-our-own-or-add-a-library).
- **A plant's year** (A2): how often it was watered, month by month, next to what was
  predicted, with the soil answers.
- **A household report** (A3): care on time, late or skipped; the plants Sunfleck predicts best
  and worst; plants that keep getting "too dry" or "still wet"; plants added, given away and
  lost. Already decided: [plain facts, no streaks or badges](next-releases-plan-2026-11.md#4-reports-facts-not-scores).
- **What you use** (A4): water and fertilizer per month, then how long a bottle lasts.
- **The care log as a spreadsheet** (A5), CSV, for any member.
- **A growth time-lapse** (A6) from a plant's photos.

What is **not** in 2.2: anything from [Tulip](roadmap.md#tulip-the-next-step-released) onwards;
the supplies inventory for soil and pots; a time-lapse saved as a video file; comparing people
in the household with each other.

**No deadline** this time, unlike Rose. If 2.2 grows too big, the bottle (PR 9) and the
time-lapse (PR 10) can move to 2.3 without changing anything else, as the earlier plan said.

Everything below only adds: the API stays `/api/v1`, the plugin interface isn't touched, and
upgrades from 2.1 need nothing but the usual backup.

## What's there already

- **One chart:** `SensorChart.tsx` (164 lines) draws a sensor's last 30 days by hand in SVG: a
  band from lowest to highest, the average as a line, a gap for a day without readings, a
  summary in words and a hidden table. Its helpers (`chartDays.ts`) are about days, not months.
- **The watering history strip:** `ScheduleHistory.tsx` shows each watering next to the date
  it was due, as dots coloured by the soil answer. It reads `GET /care-schedules/{id}/history`,
  which returns the **last 20** waterings only: not enough for a year.
- **The prediction in force at any time:** a `ScheduleAdjustment` is stored **only when** a
  schedule's interval or due date changes (`care/schedules.py`). `schedule_history` finds the
  one in force before each care with a subquery. `ScheduleAdjustment` has **no index** on
  `(schedule, calculated_at)`, only the foreign key's.
- **Soil answers:** `soil_summary` counts "too dry", "just right" and "still wet" for one
  schedule over the last `SOIL_PERIOD_DAYS` and the period before. It's per schedule; there's no
  household-wide version.
- **Care logged:** `CareEvent` has `performed_at`, `performed_by` or `sitter_name`, `skipped`,
  `estimated` (guessed when the plant was added), `feedback`, and for **watering only**
  `amount_ml`. Fertilizing has `fertilizer` and `strength` (full, half, quarter), but **no
  amount**: the service refuses `amount_ml` on care that doesn't count as watering.
- **Water amounts suggested:** the `water_amount` factor on a watering schedule holds litres
  for a pot, or a depth in mm (and litres for a bed with an area) in the ground.
- **Fertilizers:** N-P-K, form, the label's dose (`dose_amount` ml or g in `dose_water_litres`)
  or, for slow-release, `lasts_weeks`. **No bottle size.**
- **Plant status:** active, dormant, propagating, given away, died. **Not dated:** Sunfleck
  doesn't know when a plant was given away or died. `acquired_on` is optional; `created_at` is
  always there.
- **Photos:** each has `taken_at`, a WebP of at most 2048 px, a 512 px thumbnail, and an
  optional crop (used for the cover). `PhotoViewer.tsx` shows one at a time.
- **Export** is a ZIP in `FORMAT_VERSION = 1` (`dataio/schema.py`); fields are added to it, with
  tests that older exports still import.
- **Roles:** viewer, gardener, admin. Every member can read the care log.

## Decisions

### 1. What "how often" means in a plant's year (A2)

The card says "Watered about every 6 days in summer and every 11 in winter", next to what
Sunfleck predicted. There are two ways to count.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Days between waterings:** for each month, the typical (median) gap between waterings that ended in that month, next to the predicted interval in force that month (averaged over its days) | One endpoint, `GET /care-schedules/{id}/year`, 12 months; the chart draws two lines | A month with fewer than two waterings has no gap (a gap in the line, as for a sensor) |
| B | **Waterings per month:** how many times, next to how many the prediction implies (days ÷ interval) | The same endpoint, bars | A short month or a week away looks like "watered less"; the schedule talks in days, so the reader has to convert |
| C | Both, in two charts | Twice the chart | Two charts on a phone for one idea |

**Recommended: A.** It uses the same unit as the schedule ("every 6 days"), so the two lines can
be compared at a glance, and it answers the question beginners ask ("it said 7 days last
month"). The rest needs no decision:

- **The last 12 months,** ending with this month, in the plant's time zone; not a calendar year,
  so it's useful in any month.
- **The soil answers** as dots on each month (how many of each), with the colours the history
  strip uses. Skipped waterings ("still wet") count as answers, as in `soil_summary`, but not
  as waterings.
- **Estimated care** (from when the plant was added) is left out, as in the history.
- **Shown** under the watering history once the schedule has waterings in at least two
  different months; before that, nothing (no empty chart).
- **Watering only** for now. The endpoint is per schedule, so fertilizing can use it later.

### 2. What "on time" means (A3)

The report counts care **on time, late or skipped**, by month. "Late" needs a rule: a plant
watered every 4 days is late after a day; one watered every 30 days isn't.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **A margin that grows with the interval:** late when done more than 1 day after the due date for intervals up to 7 days, 2 days up to 14, and a fifth of the interval beyond (a 30-day interval: 6 days) | One function in `care/`, with tests | A rule to explain: the page says it in one line |
| B | **One day for everything** | The same | Slow plants (cacti, every 3–4 weeks) look late for being two days off, which doesn't matter to them |
| C | **Exactly the due date** | The same | Most care would be "late" by a day; the opposite of plain facts |

**Recommended: A.** It follows what matters to the plant, and it's the margin the history strip
already hints at by drawing up to 4 days either side. The rest:

- **Early counts as on time.** Watering too early shows up as "still wet", which the report
  already covers.
- **Skipped** is care logged as skipped. Care never logged isn't a row, so it isn't counted
  as missed; it shows as the next care being late. The page says so.
- **Only care with a due date** counts: scheduled care with a prediction (or fixed interval) in
  force when it was done. Estimated care is left out.
- **Not per person.** The report never compares members, or a member with a plant sitter.

### 3. When a plant was given away or died (A3, and C3 in 2.4)

"Plants added, given away and lost, by year" needs a date that Sunfleck doesn't store. 2.4's
[gentle look back when a plant dies](next-releases-plan-2026-11.md#c3-a-gentle-look-back-when-a-plant-dies)
will need it too.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **`status_since` on `Plant`:** the day its status last changed, set by the service when the status changes (today, in the plant's time zone), editable on the form next to the status | A field, a migration, export and import (a test that 2.1 exports still import), one form field | Only the latest change is kept: a plant dormant every winter doesn't have its dormant months remembered |
| B | **A `StatusChange` history:** one row each time the status changes, with its date | A model, a migration, export and import, a list on the plant page | More to build and keep; dormancy months could later be drawn on a plant's year, but nothing asks for that yet |
| C | **Nothing stored:** count by `created_at` only, and leave out given away and lost | None | The report loses a line the roadmap promises, and 2.4 has to solve the same problem |

**Recommended: A.** It's one field, it covers both 2.2 and 2.4, and if dormancy history is ever
wanted, B can be added then and filled from A. **Plants from before 2.2** have no date (null):
the report counts them under "Before 2.2, date not known" rather than guessing from
`updated_at`, which changes with any edit. "Added" uses `acquired_on`, or `created_at` without
it.

### 4. Working out the report on each visit, or storing it

A household with 150 plants logs a few thousand care events a year; each needs the prediction
in force before it.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **On each visit,** grouped in the database by month and plant, the last 12 months only; an index on `ScheduleAdjustment (schedule, calculated_at)` | A migration with only an index; query counts tested; a timing test with 150 plants and a year of care | Slow on a Raspberry Pi if the subquery doesn't use the index; the test is there to find out |
| B | **Stored each night** by a Huey job, in a new monthly table | A model (rebuilt on import, not exported), a task | Out of date until the night; one more model and job for numbers that can be worked out |
| C | **Worked out in the browser** from the paginated care log | Frontend only | Thousands of rows sent to a phone, many requests, slow on a weak connection |

**Recommended: A,** and B only if the timing test on a Pi (or CI's slowest runner) shows more
than about a second. The plant's year (decision 1) uses the same queries for one schedule.

### 5. How much fertilizer was used (A4)

Fertilizing has no amount today, so "fertilizer used per month" can only be guessed.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Estimate every feed** from the plant's suggested water amount (`water_amount`), the label's dose and the strength | A selector; no model change | Always a guess, even for people who measure; nothing for plants without a pot size |
| **B** | **Let fertilizing take an amount of water** ("How much did you mix?", for liquid and soluble fertilizers), and estimate as in A only when it's not given | The service accepts `amount_ml` on fertilizing (refused today, so the API only accepts more); the log form gains one field; export already carries `amount_ml` | One more field on the fertilizing form; a fertilizer care that also waters still doesn't count as watering |
| C | **Count feeds only:** "fed 4 times in May", no amounts | None | No bottle (decision 6) without amounts |

**Recommended: B.** The person who measures gets their real numbers, everyone else gets an
estimate, and both are marked: "about 120 ml of Bio Grow in May (40 ml measured, the rest
estimated)". **Water given** works the same way, from `amount_ml` on waterings, and the
suggested amount where none was logged. Slow-release and granular fertilizers are counted in
feeds, not amounts. Amounts are shown in the person's units.

### 6. A fertilizer's bottle (A4, the optional part)

"This bottle lasts about 4 more months" needs a bottle size and when it was opened.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Two fields on `Fertilizer`:** `bottle_amount` (in the dose's unit, ml or g) and `bottle_opened_on`, with **New bottle** to set today. Use since opening (decision 5) gives what's left and, at the last 3 months' pace, how long it lasts | Two fields, a migration, export and import, a line on the fertilizer card | When the supplies inventory comes, these fields may move into it (an import can fill it from them) |
| B | **A `Bottle` model:** each bottle bought, opened and finished, the start of the supplies inventory | A model, its pages, export and import | Builds the inventory's design before anyone has asked for soil and pots in detail |
| C | **Move it to 2.3** | None now | What's planned for 2.2 shrinks; nothing else depends on it |

**Recommended: A,** as the last PR but one, so it can move to 2.3 (C) without changing the
rest. Only for liquid and soluble fertilizers with a dose; "about" and the estimate share are
shown as in decision 5.

### 7. The growth time-lapse (A6)

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **In the browser:** a player on the plant's Photos that steps through its photos oldest first, with each one's date, **Play**, **Pause** and a slider | Frontend only; no new endpoint (the photo list exists) | Not a file to share; photos taken from different angles jump |
| B | **A video made on the server** by a Huey job | ffmpeg (a large new dependency) or Pillow's animated WebP; CPU on a Pi; a file to store and export | Heavy for a Raspberry Pi, for something the browser can show |
| C | **A video made in the browser** (canvas and `MediaRecorder`) to download | Frontend only | Formats differ between browsers (Safari especially); more code than the player |

**Recommended: A.** It's light, works offline as a PWA, and a later release can add C on top.
The rest:

- **Shown** once a plant has at least 3 photos taken over at least 4 weeks.
- **Each photo's crop** is used when set, so a photo cropped for the cover lines up better.
- **Thumbnails while playing,** the full image when paused, so it stays light on a phone.
- **No autoplay;** with `prefers-reduced-motion`, **Play** steps once a second without fading.
- **The slider and the date** are what a screen reader reads; each photo's caption is its
  alternative text, or "Photo from 3 May 2026".

## No decision needed

Listed so they aren't forgotten:

- **The shared chart (A1)** lives in `components/chart/`: a frame with axes, a line, a band,
  bars and dots, by day or by month, a gap for missing data. The **summary in words** and the
  **table for screen readers** are required props, so no chart can ship without them.
  `SensorChart` moves onto it first, with its tests unchanged, to show nothing is lost. Theme
  tokens only, light and dark; no tooltip (the table and summary carry the numbers), so there's
  nothing to hover on a phone.
- **The household report (A3)** is a new page, **Looking back**, linked from the plant list and
  the account menu, for any member (not for plant sitters). It starts with a sentence ("In the
  last 12 months, 86% of care was on time"), then the chart by month, then three short lists:
  the plants whose watering Sunfleck predicts best and worst (share of "just right" answers in
  the last `SOIL_PERIOD_DAYS`, at least 4 answers), the plants that keep getting "too dry" or
  "still wet" (at least 3 of their last 5 answers), each with a link to the plant, and plants
  added, given away and lost by year (decision 3). It shows "Come back after a month of care"
  until there's a month of care. All lists paginated where they're lists, with query counts
  tested; in the isolation sweep.
- **What you use (A4)** is a section of the report (the household, by month) and a line on the
  plant's year (that plant), with the same numbers.
- **The CSV (A5):** **Download the care log (CSV)** on the report. One row per care: date (ISO,
  the plant's local day), time, plant, care, skipped, amount of water and its unit, fertilizer,
  strength, soil answer, who (member or plant sitter), notes. Headers in the person's language;
  amounts in their units. Built on the server, streamed, all of the household's care.
  **Cells that start with `=`, `+`, `-`, `@`, a tab or a carriage return get a `'` in front**, so
  a plant named `=HYPERLINK(...)` can't run as a formula in a spreadsheet. It's not a backup:
  the ZIP export stays the way to move a household, and the page says so.
- **Docs:** a "Looking back" section in the user guide, the CSV in the data section, the
  changelog, screenshots of the report and the plant's year, and new pages in
  `accessibility.test.tsx`.
- **People:** no usability check is planned for 2.2. A short one on the report (can people
  say which plant is watered too often?) would be worth doing before 2.3, as the
  "not checked with people yet" note for 2.1 also asks.

## The PRs, in order

| | PR | Size |
|---|---|---|
| 1 | The shared chart, and the sensor chart moved onto it (A1) | S |
| 2 | The index on `ScheduleAdjustment`, the prediction in force per care, and "on time" (decisions 2, 4), with the timing test | S |
| 3 | A plant's year: the endpoint and the card (decision 1) | M |
| 4 | When a plant's status changed: `status_since`, the form, export and import (decision 3) | S |
| 5 | Looking back: the page, on time by month, predicted best and worst, too dry or still wet | M |
| 6 | Plants added, given away and lost by year, on the report | S |
| 7 | What you use: the amount on fertilizing, totals on the report and the plant's year (decision 5) | M |
| 8 | The care log as CSV (A5) | S |
| 9 | A fertilizer's bottle (decision 6) | M |
| 10 | The growth time-lapse (decision 7) | M |
| 11 | Docs, screenshots, then the release | – |

1 and 2 come first; everything else uses them. 4 can go any time before 6. 9 and 10 are the
ones to move to 2.3 if 2.2 grows too big: nothing else depends on them.

## Decided

On 2026-12-02, by the maintainer: **decisions 1 to 7 as recommended.**

- [1](#1-what-how-often-means-in-a-plants-year-a2): **A,** the typical days between waterings
  each month, next to the predicted interval in force.
- [2](#2-what-on-time-means-a3): **A,** a margin that grows with the interval; early counts as
  on time.
- [3](#3-when-a-plant-was-given-away-or-died-a3-and-c3-in-24): **A,** `status_since` on
  `Plant`; plants from before 2.2 have no date.
- [4](#4-working-out-the-report-on-each-visit-or-storing-it): **A,** worked out on each visit
  with an index, and stored each night (B) only if the timing test is too slow.
- [5](#5-how-much-fertilizer-was-used-a4): **B,** fertilizing takes an amount of water,
  estimated when it's not given.
- [6](#6-a-fertilizers-bottle-a4-the-optional-part): **A,** two fields on `Fertilizer` and
  **New bottle**, as the last PR but one, so it can move to 2.3.
- [7](#7-the-growth-time-lapse-a6): **A,** a player in the browser.

## Released

2.2 Sunflower was released on 2026-12-02, with PRs 1 to 10 as 11 PRs (#334 to #344): PR 7
was split in two. What differs from the plan, for later releases:

- **The report's numbers are read as plain values** (`household_care_history` returns
  `ScheduledCare`, not care events): with care events and their plants, a year of 150 plants
  took about a second, a Raspberry Pi several. Worked out on each visit, as decided, in 0.1 s.
- **A plant's year** counts a month's gap from the watering before, even in an earlier month,
  so plants watered monthly or less still get a line.
- **"Keeps getting the same answer"** is part of the report's answer, up to 10 plants with
  their count, not a separate paginated list.
- **What you use** estimates with the watering suggested now, not at the time; a plant
  repotted during the year is estimated at its new pot size.
- **A bottle** is measured in ml or g, also with imperial units.
- **The time-lapse** never fades, so reduced motion only makes it slower.
