# After Peony: graphs, teaching, and help people don't know they want yet

This plan was for the maintainer to decide on before any code was written, as the
[Peony plan](peony-plan-2026-11.md) was for 1.6. It covers 2.0 Quince and the releases after
it. The decisions are [at the end](#decided); the [roadmap](roadmap.md) is updated to match in
a follow-up PR.

What it's for, in the maintainer's words: **graphs, reports and data, when the user wants
them**, and **more teaching**, because caring for plants can be intimidating at first, with
all the variety and the variables. And: **are there features users don't know they want yet?**
Added after a first read: **every room in the app**, so that finding the best spot has rooms to
choose from, and **the best time to start seeds** indoors, for vegetables that are planted out
in the garden later.

- [How the ideas are judged](#how-the-ideas-are-judged)
- [What's there already](#whats-there-already)
- [Graphs and reports](#graphs-and-reports)
- [Teaching](#teaching)
- [Help people don't know they want yet](#help-people-dont-know-they-want-yet)
- [Starting seeds indoors](#starting-seeds-indoors)
- [Decisions](#decisions)
- [What to keep: a checklist](#what-to-keep-a-checklist)
- [Decided](#decided)

## How the ideas are judged

The [rules for 2.0](roadmap.md#towards-20-depth-when-you-want-it) still apply, and they shape
every idea below:

- **Things appear when there's data for them.** A chart shows once there's care to chart. So
  graphs and reports need no setting: someone with three plants and a week of care sees none.
- **No basic and advanced modes.** Depth is one tap away, on the card it belongs to.
- **Every explanation is true,** and says "estimated" where a value comes from a model.
- **Teaching content is sourced,** like the care profiles: checked against at least two
  sources that can be cited, written in our own words, and approved by the maintainer.
- **Light enough for a Raspberry Pi,** and nothing sent anywhere the household hasn't set up.

**Sizes** below are rough:

| Size | Means |
|---|---|
| **S** | One PR, under ~400 hand-written lines |
| **M** | Two or three PRs |
| **L** | Four or more PRs, or a content review in `docs/` first |

## What's there already

- **Each schedule's history:** every time a prediction changes, a `ScheduleAdjustment` keeps the
  new interval, due date and the factors behind it (`care/models.py`). The plant page shows
  watering history next to what was predicted (`ScheduleHistory.tsx`), and a summary of the
  "How was the soil?" answers.
- **Factors with codes:** light, temperature, humidity, pot size, raised bed, water amount,
  soil feedback, season, weather and soil sensor factors, each with details
  (`prediction/engine.py`). **Why?** turns them into words (`FactorList.tsx`).
- **Care logged with amounts** (water since 1.1, the fertilizer product since 1.5), and soil
  answers with each watering.
- **Light per spot:** the daily light integral (DLI) from each window and grow light, through
  the year (`places/light_report.py`), and the profile's `dli_min`, `dli_ideal` and `dli_max`.
- **One chart:** a sensor's last 30 days, hand-built in SVG, with a summary in words and a
  table for screen readers (`SensorChart.tsx`). There's no chart library.
- **Plant status:** active, dormant, propagating, given away, or died (`PlantStatus`), and an
  optional `acquired_on` date.
- **Built-in care types** include **Repot** and **Check for pests** (`care/migrations/0002`).
- **The daily digest:** what's due, by place, and frost warnings from the weather plugin's
  `Alert`s (`notifications/digest.py`). An `Alert`'s `kind` is a plain string, so new kinds
  don't change the plugin interface.
- **The wishlist:** a name, an optional species (and so a care profile), a link and notes.
- **AI diagnosis from a photo,** only with an AI plugin turned on (`ai/diagnosis.py`).
- **Rooms:** the setup asks for one room (`RoomStep.tsx`), and after that, rooms are mostly
  added when a plant needs one (from the plant form, since 0.8). A room can exist without
  plants. A room without a window or grow light gets no light estimate.
- **The sowing calendar (0.7),** under Garden: for each **seed packet the household has**, when
  to sow indoors or outdoors, plant out and harvest (`garden/calendar.py`). The timing is in
  the dataset as steps in weeks from the place's typical last or first frost (`crop:` in
  `genera.yaml`, 32 entries, from basil and tomatoes to onions). Today mentions what to sow or
  plant out now, and **Sown** adds the seedlings as a plant. The digest doesn't mention sowing.
  Places where it doesn't freeze get no dates, since everything is timed by frost.
- **Frost warnings** from the weather plugin look a few days ahead in its 7-day forecast
  (`_first_frost` in the plugin's `hooks.py`).
- **Export** is a ZIP of the whole household, for backups and moving; there's no CSV.

## Graphs and reports

### A1. A shared chart component (S)

`SensorChart` becomes one small chart component: a line or a band over dates, a gap where
there's no data, a summary in words, and a table for screen readers. Every chart below uses it.
See [decision 2](#2-charts-build-our-own-or-add-a-library).

### A2. A plant's year (M)

On the plant page, under the watering history: how often the plant was watered, month by month,
next to what Sunfleck predicted, with the soil answers as coloured dots. Below it, in words:
"Watered about every 6 days in summer and every 11 in winter."

Why it matters: it shows *why* the schedule moves, which is the thing beginners find most
confusing ("it said 7 days last month"). It builds on `ScheduleAdjustment` and the care log;
it needs one endpoint that groups them by month. Shown once the plant has at least two months
of watering.

### A3. A household report (M)

A new page, linked from the plant list and the account menu, for the whole household:

- care done on time, late or skipped, by month;
- the plants Sunfleck predicts best and worst (from the soil answers, as the plant page does);
- plants that keep getting "too dry" or "still wet" answers, with a link to each;
- plants added, given away and lost, by year.

No streaks, scores or badges: see [decision 4](#4-reports-facts-not-scores). Needs care to have
been logged for at least a month. Query counts tested, as for every list.

### A4. What you use (S, then M)

- **S:** water given and fertilizer used per month, per plant and for the household, from the
  amounts already logged.
- **M, optional:** a bottle size on each fertilizer, then "this bottle lasts about 4 more
  months". A model change (and export), and the start of the
  [supplies inventory](roadmap.md#more-collector-features).

### A5. The care log as a spreadsheet (S)

**Download as CSV** on the household report: one row per care logged (date, plant, care, amount,
fertilizer, soil answer, who). For people who want to make their own graphs. Any member can
already read the care log, so any member can download it. It's not a backup: the ZIP export
stays the way to move a household.

### A6. Growth time-lapse from photos (M)

Moved here from [more collector features](roadmap.md#more-collector-features), because it's
the most visual "look back" there is. It's in 2.2, with the other ways of looking back.

## Teaching

### B1. A glossary behind every term (S)

About 20 short entries: DLI, "top half dry", N-P-K, dormancy, resting season, ET₀, humidity,
pot volume, slow-release, and the rest that **Why?** and the care cards use. Each term in
**Why?** and on the light and fertilizer cards gets a dotted underline that opens its entry:
two or three sentences, an example from the plant ("Monty gets about 8 mol/m²/day; aroids like
10"), and a link to a source.

The text lives with the app's other strings (`en.json`, `es.json`), so it's translated with
the app; the Spanish needs a native speaker's read, as the care notes do. It's what makes step
3 of Quince's four steps ("the numbers") understandable, which is why it's proposed for 2.0.

### B2. Saying why a schedule changed (M)

When a plant's interval changes by 2 days or more, the watering card says so, once, until the
care is next logged: "Changed on 21 November: shorter days, so Monty needs water less often
(every 10 days, was 7)." The factor that moved most is named, from the last two
`ScheduleAdjustment`s.

Optionally, the digest carries the same line, at most once a week per plant. Risk: too many
notes. The 2-day threshold and "once" keep it quiet; it can be tuned after a release.

### B3. The first weeks with a new plant (M)

For a plant added or acquired in the last 4 weeks, a small card on its page, with one tip at a
time:

- **Day 1:** dropping a leaf or two after a move is normal; don't repot yet.
- **Week 1:** how to check the soil for this plant's `let_dry` ("push a finger in up to the
  second knuckle; water when it's dry that far down").
- **Week 2:** look under the leaves for pests (a one-off **Check for pests**, if the household
  wants it).
- **Week 4:** what Sunfleck has learned so far from the soil answers.

The tips are content: they go through a short sourced review, like the care profiles. The card
can be closed for good, per plant. Plants imported from an export don't get it.

### B4. Care profiles as readable guides (S–M)

A page for each care profile, linked from the plant's **About** card: "Tropical aroids", with
the description, light in words and in numbers, watering, humidity, temperature, feeding,
toxicity, the example plants, **your plants with this profile**, and the sources. Everything
is in the dataset already, and reviewed; this is mostly presentation, and it shows people that
the advice comes from somewhere.

### B5. A symptom guide, without AI (L)

"What's wrong?" on the plant page, for everyone, not only households with an AI plugin. Pick
what you see (yellow lower leaves, brown crispy tips, drooping, leggy growth, a soft stem,
white fluff, sticky leaves), and get likely causes, **ranked by this plant's own data**:

> **Yellow lower leaves.** Most likely for Monty: **too much water.** The last 3 soil answers
> were "still wet", and it's in a plastic pot with no light from a south window.
> Also possible: old leaves dying naturally; not enough light.

Each cause says which of the plant's data points to it, and what to do. With an AI plugin on,
a link to **Diagnose from a photo** sits underneath. The symptoms, causes and rules are content:
a dataset file under `data/care/` (CC BY-SA, with sources), proposed first as a review in
`docs/`. See [decision 3](#3-the-symptom-guide).

## Help people don't know they want yet

### C1. Finding the best spot (M)

For a plant: "Would it do better somewhere else?" lists the household's spots that suit its
profile, by estimated light through the year: "Bedroom, east window: about twice the light it
gets now". For a wish with a species: "Where it would do well" before buying it.

Why: putting a plant in the wrong light is the most common beginner mistake, and nothing tells
them. Sunfleck already works out the light at each spot (`location_light`) and what each
profile needs. Spots without windows or grow lights are left out, and the list says so. Light
only, at first, and always "estimated".

**C1b. Knowing every room (S).** The best spot can only be one Sunfleck knows about, and today
most households only add the rooms their plants are already in. So the finder is only as good
as the rooms that have been entered: people need a reason, and an easy way, to add **every room
where a plant could go**, with its windows. See [decision 6](#6-getting-every-room-in-the-app).

- **Asked where it helps:** when the finder (or a seedling's spot, [D3](#d3-a-bright-enough-spot-for-seedlings-m))
  has fewer than three rooms with light to compare: "Sunfleck knows 2 rooms. Add the others
  where a plant could go, with their windows, to compare them all."
- **Several rooms at once:** one short form with a row per room: a name (with common ones to
  tap: kitchen, bedroom, bathroom, office, hallway) and which way its windows face. A window
  needs nothing more than its direction for an estimate.
- **On the Places page:** rooms without a window or grow light are marked "no light estimate",
  with a link to add one.

### C2. Going away (M)

"I'm away from 9 to 20 December": the household's plants in three groups, from their
predicted due dates:

- **Fine:** nothing due while you're away.
- **Water well the day before:** due near the end, and will last.
- **Needs someone:** due early or often; with a link to Quince's plant sitter link.

With a few sourced tips (move plants away from hot windows, group them together). The
predictions already look ahead; this just asks them about a date range. It's most useful
together with the sitter link, but works without it.

### C3. A gentle look back when a plant dies (M)

When a plant is marked **Died**, an optional "What happened?" shows the facts from its history,
next to what Sunfleck suggested: how often it was watered, the soil answers, the light it got,
any diagnosis. It never gives a verdict: plants also die of age, pests and bad luck, and the
page says so. Optionally, the household notes a cause, for themselves.

Why: beginners who lose a plant often decide they have a "black thumb" and give up. Seeing
"watered about every 3 days; suggested every 9" turns a loss into something learned. The tone
matters more than the code; see [decision 5](#5-looking-back-at-a-plant-that-died).

### C4. Early warnings from patterns (M)

Small notes on Today and in the digest, each one easy to dismiss:

- **Three "too dry" answers in a row** for a plant whose interval is already at its shortest:
  "Monty dries out fast. Is it root-bound, or in a hotter spot than before?"
- **No care logged for three times its interval:** "Is Fern still with you?", with buttons to
  log care or change its status. Keeps the plant list honest.
- **A heatwave** in the forecast for outdoor pots: a new `heat` alert kind from the weather
  plugin, like `frost`.
- **The first frost of autumn** for tender plants still outside (the frost alert exists; this
  adds which plants it's about).

### C5. Help with repotting (M)

Repotting scares beginners, and several things depend on it:

- **When:** sourced signs (roots out of the bottom, water running straight through, the years
  since the last repot), shown on the **Repot** card.
- **Logging a repot** asks for the new pot size and material, and updates the plant.
- Where there's a soil sensor, it offers **Start learning again** (from 1.6).
- **Fertilizing pauses** for a few weeks after a repot, as a new factor in **Why?**, if the
  sources agree on how long.

## Starting seeds indoors

Tomatoes, peppers, aubergines and many flowers need a longer season than the garden gives, so
they're started indoors weeks before the last frost and planted out after it. Getting the
timing wrong is the most common way it fails: too early gives tall, weak seedlings waiting by
the window; too late gives a harvest that frost ends first. The sowing calendar already does
the arithmetic, but only for seeds the household has entered, and only as a list. These ideas
are all in the Garden area, so households without it see none of them.

**The timing matters for the plan itself.** The dataset starts peppers indoors 10 to 8 weeks
before the last frost, so with a last frost in late April or May, that's February or March in
much of the northern hemisphere. To help in the 2027 season, these need to ship by late
January. That's why [decision 1](#1-the-order-of-releases) puts them
straight after Quince.

### D1. What to start, and when, before you have the seeds (M)

- **On each crop in the Care guide:** "At Home: start indoors 1–15 February, plant out from
  10 May, first harvest from late July", from the place's frost dates. With more than one
  place, one line each.
- **Wishes count too:** a wish with a crop's species shows on the sowing calendar, marked
  "on your wishlist", so people know when they need to have bought the seeds.
- **"What can I start now?"** on the Seeds page: the crops whose indoor or outdoor sowing
  window is open this month at the place, whether or not the household has the seeds.
- **Too late this year:** when the indoor window has passed, it says so, and offers what's
  left: sow outdoors from a date, or buy young plants to plant out.

### D2. Reminders to sow (S)

The digest and push notifications carry sowing and planting out, as they carry care: "This
week: start peppers indoors (2 packets)". Once per window, at its start. Today already shows
it; this is for people who don't open the app in February.

### D3. A bright enough spot for seedlings (M)

Seedlings started by a window in late winter are the classic failure: the light is weak, and
they grow long and pale reaching for it. Sunfleck can see this coming, because it estimates
each spot's light month by month:

> **East window, in February:** about 4 mol/m²/day. Seedlings need much more; they'll grow
> leggy. A grow light 10 cm above them would give enough.

**Sown** already asks where the seedlings are, so the check runs on that spot in the months the
seedlings will be there. It reuses [C1](#c1-finding-the-best-spot-m) (the brightest spot in the
house) and grow lights by distance (0.8). The light seedlings need is content, from sources,
added to the dataset.

### D4. Hardening off (M)

Between sowing indoors and planting out there's a step the calendar doesn't have: hardening
off, a week or two of getting seedlings used to sun, wind and cold, a little longer outside
each day. Seedlings planted out without it often scorch or stall. It becomes a step on the
calendar, before planting out, with a short daily guide ("Day 1: an hour outside in shade,
out of the wind"), and a task on Today for each day. See
[decision 7](#7-hardening-off-one-rule-or-per-crop).

### D5. Planting out with the forecast (S–M)

The plant-out date comes from the *typical* last frost. With the weather plugin on, the
forecast is checked too: "Wait: frost likely on Thursday night." Warm crops (tomatoes,
peppers, cucumbers, squash, beans) also wait for warm nights, which matters as much as frost;
how warm is content from sources, and becomes a new alert kind in the weather plugin, as
`frost` is. Without the weather plugin, it says the date is typical, not a forecast.

### D6. More crops, and when to expect sprouts (L)

A content review, like the care reviews: crop timing for more vegetables and flowers that are
started indoors (32 entries have it today), and for each, how many days seeds take to come up.
Then the seedling plant says "Sprouts usually show in 7–14 days", and after that, "Nothing yet?
Seeds this old may not come up" (seed packets already have a year to sow by).

Not proposed: timing for places where it doesn't freeze, where sowing follows the wet season
or the heat instead of frost. That needs different data, and someone growing there to say
what's useful.

## Decisions

### 1. The order of releases

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Quince gets the cheap teaching** (B1 glossary, B2 why it changed, B4 profile guides) as well as what's planned. 2.1: the right place and time (C1, the rooms it needs, seeds). 2.2: graphs and reports. 2.3: the next step (C2, B3, C5). 2.4: when things go wrong (B5, C3, C4) | Quince grows by three S–M features | Quince gets bigger |
| B | Quince as planned. Then a release for graphs and reports, then one for teaching, then seeds | No change to 2.0 | Quince's cards ship without the glossary that makes "the numbers" step understandable, and seeds miss the 2027 season |
| C | C1 and C2 first, right after Quince, because they reuse the most | Medium | Graphs and teaching, which the maintainer asked for, wait longest |

**Recommended: A,** with seeds and the best spot straight after Quince. The four-step card is
where teaching happens, and "learn as they go" is already in the 2.0 theme. Seed starting has
a deadline the other ideas don't (see [starting seeds indoors](#starting-seeds-indoors)), and
the best spot, the rooms it needs and a seedling's light all use the same light estimates, so
they belong together. Proposed releases (names are proposals, in alphabetical order):

| Release | Theme | Ideas |
|---|---|---|
| **2.0 Quince** | Depth when you want it, complete | As planned (four steps, sitter link, third usability check), plus B1, B2, B4 |
| **2.1 Rose** | The right place and the right time | C1, C1b, D1, D2, D3, D4, D5; finished before late January |
| **2.2 Sunflower** | Looking back | A1, A2, A3, A4 (totals, then bottle size), A5, A6 |
| **2.3 Tulip** | The next step | C2, B3, C5 |
| **2.4 Uvularia** | When things go wrong | B5 (after its content review), C3, C4 |

D6's content review can run alongside, and its crops added whenever it's approved: new
dataset entries need no release of their own beyond a patch.

2.2 is the largest after 2.1 (two S and four M ideas). If it grows too big, A4's bottle size and
A6 can move to 2.3 without changing anything else.

After 2.0, a theme for the 2.x releases, to replace "depth when you want it":
**confidence**, Sunfleck helping people get better at this, not only telling them what to do.

### 2. Charts: build our own or add a library

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Our own:** grow `SensorChart` into a shared component (A1) | S, and each chart is small | We maintain axes and tooltips ourselves; fine for lines, bands and bars, harder for anything fancier |
| B | **Mantine Charts** (`@mantine/charts`), which fits the "Mantine only" rule | Small code, a new dependency | It's built on Recharts, a much larger download than the app's own charts, on every phone; screen reader tables still to add |
| C | A small library such as uPlot | Small code, a small dependency | Its own look, outside the Mantine theme; canvas, so less accessible by default |

**Recommended: A,** for now. The charts proposed are simple (lines, bands, bars by month). If
more than four kinds are needed later, B is the one to look at again.

### 3. The symptom guide

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Sourced content and plain rules,** ranked by the plant's data, as in B5. AI diagnosis linked when it's on | L: a content review, a dataset file, rules in `prediction/` with tests, a page | The biggest content job since the care reviews; rules that rank wrongly would mislead, so each ranking shows its reasons |
| B | **AI only:** point people to the photo diagnosis | None; it exists | Only households with an AI plugin get help, and AI output is a suggestion only |
| C | **Articles without the plant's data:** a list of symptoms and causes | M: content, a page | Generic: the same as any website, without what makes Sunfleck useful |

**Recommended: A,** with its content proposed in `docs/` first and the code in a later
release (2.4), so the content can be reviewed without hurry.

### 4. Reports: facts, not scores

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Plain facts:** what was done, when, and how it compares with the predictions | As in A3 | Less "sticky" than a game |
| B | **Streaks and badges** | More | Makes people feel guilty for a late watering, or water to keep a streak; the opposite of what a plant needs |

**Recommended: A.**

### 5. Looking back at a plant that died

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Offered** when **Died** is chosen ("See what happened?"), and on the plant's page afterwards; facts only, never a verdict; a cause can be noted | M; a cause field means a migration and export | Getting the tone right needs a careful read in both languages |
| B | **Shown straight away** when it's marked died | The same | Can feel like blame at a sad moment |
| C | **Not done** | None | Loses one of the best moments to learn |

**Recommended: A.** The wording goes into the PR for the maintainer to read before it ships.

### 6. Getting every room in the app

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Asked where it helps,** as in C1b: when there are too few rooms to compare, with a form to add several at once, and "no light estimate" marked on the Places page | S | People who never open the finder never get asked; that's fine, they don't need it |
| B | **A "your rooms" step in the setup,** with common rooms to tick and their windows | S–M | A longer setup for everyone, including people with three plants on one windowsill; it goes against [simple by default](roadmap.md#monstera-simple-by-default-released), and the click budgets (0.7) count it |
| C | **A compass,** as an extra to A: point the phone at a window to fill in its direction, which is the question people find hardest | M | Needs the phone's orientation sensor: HTTPS only, a permission prompt on iPhones, and readings thrown off by metal nearby. Always editable, never trusted blindly |

**Recommended: A** in 2.1. C is worth a try on real phones afterwards; if it's reliable, it
helps every window, not only new rooms.

### 7. Hardening off: one rule, or per crop

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **One rule for every crop sown indoors:** hardening off starts 7 to 14 days before planting out, with the same daily guide, from extension sources | S for the data; M with the daily guide | A few crops differ; the guide says "about" |
| B | **A step per crop** in the dataset's `crop:` timing | Every crop sown indoors reviewed again | More precise, but much more content to source, for small differences |

**Recommended: A.** B can follow for a crop where the sources clearly differ.

Corrected by the [seed-starting review](care-review-2026-11-seed-starting.md#hardening-off-d4):
most sources say two weeks or more, so the rule is **14 days**, not 7 to 14.

## What to keep: a checklist

**Keep** (in the release proposed), **Later** (in an unscheduled list in the roadmap), or
**Drop**. The maintainer kept every idea, on 2026-11-30.

| | Idea | Size | Proposed for | Keep / Later / Drop |
|---|---|---|---|---|
| A1 | A shared chart component | S | 2.2 | Keep |
| A2 | A plant's year | M | 2.2 | Keep |
| A3 | A household report | M | 2.2 | Keep |
| A4 | What you use (totals; bottle size later) | S, then M | 2.2 | Keep |
| A5 | The care log as CSV | S | 2.2 | Keep |
| A6 | Growth time-lapse | M | 2.2 (moved from more collector features) | Keep |
| B1 | A glossary behind every term | S | 2.0 | Keep |
| B2 | Saying why a schedule changed | M | 2.0 | Keep |
| B3 | The first weeks with a new plant | M | 2.3 | Keep |
| B4 | Care profiles as readable guides | S–M | 2.0 | Keep |
| B5 | A symptom guide, without AI | L | review alongside, code in 2.4 | Keep |
| C1 | Finding the best spot | M | 2.1 | Keep |
| C1b | Knowing every room | S | 2.1 | Keep |
| C2 | Going away | M | 2.3 | Keep |
| C3 | A gentle look back when a plant dies | M | 2.4 | Keep |
| C4 | Early warnings from patterns | M | 2.4 | Keep |
| C5 | Help with repotting | M | 2.3 | Keep |
| D1 | What to start, and when, before you have the seeds | M | 2.1 | Keep |
| D2 | Reminders to sow | S | 2.1 | Keep |
| D3 | A bright enough spot for seedlings | M | 2.1 | Keep |
| D4 | Hardening off | M | 2.1 | Keep |
| D5 | Planting out with the forecast | S–M | 2.1 | Keep |
| D6 | More crops, and when to expect sprouts | L | content review alongside | Keep |

Not in this plan: anything in [more integrations](roadmap.md#more-integrations) or
[more platform](roadmap.md#more-platform); measured temperature and humidity in the
predictions; teaching by AI (it stays a suggestion, through the plugins that exist).

## Decided

On 2026-11-30, by the maintainer:

- **Every idea is kept,** in the release proposed for it (the [checklist](#what-to-keep-a-checklist)).
  The growth time-lapse (A6) moves from more collector features into 2.2.
- **Decision 1: A.** Quince takes the glossary, "why it changed" and the profile guides; 2.1
  Rose follows with the best spot, every room, and starting seeds, and is finished before late
  January, in time for the 2027 sowing season.
- **Decisions 2 to 7: as recommended.**
  - [2](#2-charts-build-our-own-or-add-a-library): **A,** our own charts, from `SensorChart`.
  - [3](#3-the-symptom-guide): **A,** sourced content and plain rules ranked by the plant's
    data, with its content reviewed in `docs/` first.
  - [4](#4-reports-facts-not-scores): **A,** plain facts, no streaks or badges.
  - [5](#5-looking-back-at-a-plant-that-died): **A,** offered when a plant is marked died, never
    shown unasked, never a verdict.
  - [6](#6-getting-every-room-in-the-app): **A,** asked where it helps, not in the setup; the
    compass is tried on real phones afterwards.
  - [7](#7-hardening-off-one-rule-or-per-crop): **A,** one hardening-off rule for every crop sown
    indoors.
- **Release names:** 2.1 Rose, 2.2 Sunflower, 2.3 Tulip, and 2.4 **Uvularia** (bellwort, a
  woodland flower), as proposals until each release starts.

The roadmap is updated to match in a follow-up PR: the release plan, the names, a section for
each release, the growth time-lapse moved out of more collector features, and a theme for 2.x.
