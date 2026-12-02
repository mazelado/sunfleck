# When things go wrong (2.4 Uvularia): the plan

This plan is for the maintainer to decide on, as the [Tulip plan](tulip-plan-2026-12.md) was for
2.3. Two parts can't be changed easily once they ship, because they go into every export from
then on: **what is kept when a plant dies** (decision 3) and **how a warning is put aside**
(decision 4). The symptom guide's structure goes into the care dataset, which has a version, so
it can change in a later release; everything else is worked out, not stored. The decisions are
recorded [at the end](#decided).

What the [roadmap](roadmap.md#uvularia-when-things-go-wrong-released) promises for 2.4, from
[the plan after Peony](next-releases-plan-2026-11.md#help-people-dont-know-they-want-yet):

- **A symptom guide, without AI** (B5): yellow leaves, crispy tips, leggy growth and more, with
  likely causes ranked by the plant's own data, and each cause's reasons. Its content is
  reviewed in `docs/` first, like the care profiles.
- **A gentle look back when a plant dies** (C3): offered, never shown unasked; the facts from its
  history next to what was suggested, never a verdict.
- **Early warnings from patterns** (C4): a plant that keeps drying out, one not cared for in a
  long time ("Is Fern still with you?"), a heatwave for outdoor pots, the first frost for
  tender plants still outside.

The symptoms, their causes, and every tip are teaching content, so, as the
[rules for 2.x](next-releases-plan-2026-11.md#how-the-ideas-are-judged) say, each is checked
against at least two sources that can be cited, written in our own words, and approved by the
maintainer. They're proposed in their own document, [the Uvularia content
review](care-review-2026-12-uvularia.md), before the code that shows them.

What is **not** in 2.4: diagnosing from a photo without AI; pests and diseases of outdoor crops
(the guide is for the plants in the care profiles, mostly houseplants); a cause of death
suggested by Sunfleck; warnings sent as push notifications of their own (they're in the digest);
a pause in fertilizing after a repot (still waiting for sources, see the
[Tulip plan](tulip-plan-2026-12.md#5-a-pause-in-fertilizing-after-a-repot-c5)).

Everything below only adds: the API stays `/api/v1`, the plugin interface isn't touched (not
even a new alert kind, see [decision 5](#5-heat-and-cold-for-plants-outside-c4)), and upgrades
from 2.3 need nothing but the usual backup.

## What's there already

- **Soil answers:** `soil_summary` counts "too dry", "just right" and "still wet" per watering
  schedule; each `CareEvent` keeps its `feedback`.
- **"On time" (2.2):** `care/punctuality.py`, and `schedule_history` gives each care's interval
  next to the one predicted when it was done. A plant's year (`care/year.py`) gives the waterings
  per month next to what was predicted.
- **Light at a glance:** `care/glance.py` gives the estimated light (DLI) at the plant's spot and
  what its profile likes at this time of year; `light_verdict` turns them into "too little",
  "about right" or "a lot".
- **Care profiles** have a sourced `temperature_c` range (`min`, `ideal_min`, `ideal_max`, `max`),
  `humidity`, `let_dry` and light values. Locations are indoor or outdoor, with a humidity.
- **The forecast's days (2.1):** `SiteConditions.days` has each day's low and high from the
  weather plugin, as far as its forecast goes (7 days for Open-Meteo). The `frost` alert warns
  about the whole site, not about plants.
- **The daily digest** lists what's due, sowing reminders and frost (`notifications/digest.py`).
- **Putting a suggestion aside:** a routine suggestion is dismissed for 30 days with
  `routine_dismissed_on` on the schedule (`care/learning.py`).
- **Plant status:** active, dormant, propagating, given away or died, with `status_since` (2.2),
  changed on the plant form.
- **AI diagnosis from a photo,** only with an AI plugin turned on (`ai/diagnosis.py`).
- **Teaching content** lives as app text, with its values and sources in a dataset file when
  there are values (`data/care/seedlings.yaml`).

## Decisions

### 1. How the symptom guide ranks causes (B5)

You pick what you see on the plant. Each symptom has a few causes from the content review. Each
cause lists the **signals** that point to it, from a fixed list Sunfleck can work out from the
plant's data: "the last soil answers were still wet", "watered more often than suggested", "less
light than its profile likes", "the air is drier than it likes", "arrived in the last 4 weeks",
"repotted in the last 4 weeks", and a few more.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Count the signals:** the causes with the most of their signals true come first, then the order in the content review (the most common first, as the sources put it). Every cause shows which of the plant's data points to it, in words | A dataset file, a pure function in `prediction/` with tests, an endpoint, a page | Two signals aren't always worth more than one; but the page shows them, so people can judge |
| B | **Weights per signal** in the dataset, adding up to a score | The same, plus a number per signal | Numbers no source gives, so precise-looking guesses; against the content rules |
| C | **No ranking:** every cause in the review's order, with the plant's signals marked on each | A little less code | Doesn't do what the roadmap promised: "most likely for Monty" |

**Recommended: A.** It's the honest version of "ranked by the plant's own data": the order comes
from facts the page shows, and nothing is weighed in secret. The rest:

- **"Most likely"** is said only of a cause with at least one signal, and only when it has more
  than the next one. Otherwise the page says "Sunfleck can't tell from its data", and lists the
  causes in the review's order. A plant with no data (no soil answers, no light) still gets the
  list, with what to check for each.
- **Signals are facts about now** (the last 3 soil answers, the last 60 days of watering, the
  light this season), so the guide answers "what's wrong today".
- **With an AI plugin on,** **Diagnose from a photo** sits underneath, as the roadmap says.
  Without one, nothing about AI is shown.

### 2. Where the symptom guide's content lives (B5)

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Structure in the dataset, words in the app:** `data/care/symptoms.yaml` (CC BY-SA, with a schema and sources) lists each symptom, its causes in order, and each cause's signals; the words are app text in `en.json`, like `seedlings.yaml` and the hardening-off guide | A dataset file and schema, loaded with the dataset; keys in `en.json` | Two places to change for a new symptom; the dataset's check makes sure every key has words |
| B | **All in the dataset,** words included, in English and Spanish | The dataset grows text, translated outside the app's translation tools | Translators work in two places; the dataset has never held sentences beyond names |
| C | **All in the app,** as code and `en.json` | The least | The rules aren't open data under CC BY-SA, as the plan after Peony decided |

**Recommended: A.** It's the pattern the dataset already uses: the values and their sources in
`data/care/`, the sentences translated with the app. The dataset's version is bumped, and the
symptom keys, like profile keys, are never changed once released.

### 3. What is kept when a plant dies (C3)

The look back is offered after a plant is marked **Died** ("See what happened?") and from the
plant's page afterwards; it's never shown unasked. It shows facts: how long it was with you, how
often it was watered next to what was suggested, the soil answers, its light next to what its
profile likes, where it was and in what pot, and the last care. It never gives a verdict, and it
says plants also die of age, pests and bad luck.

The plan after Peony said the household can note a cause, for themselves.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **A cause from a short list:** too much water, too little water, light, cold or heat, pests or disease, old age, an accident, not sure, other; a field `loss_cause` on `Plant`, optional | A field, a migration, export and import (older exports import it as empty) | A list can feel like a form at a sad moment; "Not sure" is first after the empty choice, and it's optional |
| B | **A note in words,** a field of its own | A field and export, as A | Free text can't be shown next to the other plants lost on Looking back later |
| C | **Nothing stored:** the facts only; the plant's notes are there for words | None | The plan after Peony promised a way to note a cause |

**Recommended: A.** It's quicker to tap than to write when it hurts, it's translated, and it can
sit next to "plants lost" on Looking back in a later release without asking anyone again. The
plant's notes stay there for anything more. Only gardeners and Admins can set it, like the
status.

### 4. How an early warning is put aside (C4)

Warnings are small notes on Today, one per plant and kind, each easy to put aside.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Worked out when Today is read,** and put aside for 30 days per plant and kind, stored in a small model `WarningDismissal` (plant, kind, day), in exports | A selector, a model, a migration, export and import, two endpoints | One more model, for something small |
| B | **Put aside in the browser** (local storage) | Frontend only | Comes back on every phone and for every member; the digest can't know |
| C | **Made by a daily job** and stored as warnings | A model, a job, cleanup of warnings that stopped being true | Warnings that are out of date by the time they're read; more to keep in step |

**Recommended: A.** It's the same as a routine suggestion today (30 days, then back if still
true), it's the same on every device, and the digest leaves out what the household put aside.
The weather warnings (decision 5) are for a day, so they aren't put aside: they go when the day
passes.

### 5. Heat and cold for plants outside (C4)

The roadmap says "a heatwave in the forecast for outdoor pots" with a new `heat` alert kind from
the weather plugin, and "the first frost of autumn for tender plants still outside".

| | Option | Scope | Risk |
|---|---|---|---|
| A | **A `heat` alert from the weather plugin,** like `frost`, at a temperature set in the plugin | The plugin, its settings, the digest | One number for every plant: 30 °C is nothing to a cactus and too much for a fern; frost says nothing about a tropical plant at 8 °C |
| **B** | **Each outdoor plant against its own profile:** Sunfleck compares the forecast's days (`SiteConditions.days`, since 2.1) with the `temperature_c` range of each plant outside: a low below its `min` ("too cold for it"), a high above its `max` ("too hot for it") | A selector in `care/`, words; no plugin change | Profiles give one range per group of plants; the warning says "for plants like it" |
| C | **Both** | Both | Two warnings for the same night |

**Recommended: B.** The ranges are already in the profiles, checked against sources, and the
forecast days are already there. It covers the first frost for tender plants (a `min` above
0 °C) and cold nights for tropical plants on a balcony in summer, which A can't. The rest:

- **Plants outside** are those in an outdoor location, looked after (active, dormant,
  propagating), with a profile. Plants in the ground get the cold warning too, but the heat
  warning only in pots, as the roadmap says (beds are in the ground, which holds water).
- **The next 3 days,** as frost warnings do, one warning per plant: the first day it's about.
  Grouped on Today when several plants share it ("Too cold on Thursday night for Basil, Lemon
  and 2 more").
- **In the digest,** once per site and day, next to the frost line.
- **With no weather plugin,** there are no weather warnings, and nothing says so on Today (the
  weather card already doesn't show).

## No decision needed

- **"Keeps drying out":** the last 3 soil answers on its watering schedule were all "too dry",
  and the latest is from the last 30 days. The note says Sunfleck already waters it sooner, and
  asks the review's questions (has it outgrown its pot? is it somewhere warmer or brighter than
  before?), with **When to repot?** from 2.3.
- **"Is Fern still with you?":** a plant looked after, with a watering schedule, and no care of
  any kind logged for three times its watering interval, at least 30 days (from the day it was
  added if nothing was ever logged). Buttons: **Log care** and **Change its status** (to the
  plant form), and **Not now**, which puts it aside for 30 days. Only for gardeners and Admins;
  viewers don't see warnings they can't act on.
- **Warnings on Today** sit under the weather card, above what needs care, one line each with a
  link to the plant. Not on the plant page in 2.4.
- **The look back** is at `/plants/{id}/looking-back`, from `GET /plants/{id}/looking-back`, only
  for a plant that died. It reuses the plant's year, `soil_summary` and the light at a glance;
  nothing new is worked out for it. Its words go into the PR for the maintainer to read, as the
  plan after Peony asked.
- **The symptom guide** is **What's wrong?** in the plant page's menu, at `/plants/{id}/symptoms`,
  for everyone who can see the plant, from `GET /plants/{id}/symptoms?symptom=...`. The list of
  symptoms comes with the answer, so a symptom added to the dataset shows without a new app.
  Only plants looked after. Each cause has **What to do**, from the review.
- **Docs:** "When something's wrong", "Early warnings" and "When a plant dies" sections in the
  user guide, the changelog, the new pages in `accessibility.test.tsx`, and screenshots of the
  symptom guide.
- **People:** a short usability check of the symptom guide (can people find the cause the
  plant's data points to, and do they trust it the right amount?) would be worth doing before
  2.5, with the one still open for the going-away page.

## The PRs, in order

| | PR | Size |
|---|---|---|
| 1 | This plan | – |
| 2 | The content review: the symptoms and their causes, the warnings' words, the look back, with sources | – |
| 3 | Early warnings: the patterns, putting one aside, export and import (decision 4) | M |
| 4 | Early warnings: heat and cold for plants outside, on Today and in the digest (decision 5) | M |
| 5 | A look back when a plant dies: the facts and the cause (decision 3) | M |
| 6 | A look back when a plant dies: the page, offered when it's marked died | M |
| 7 | The symptom guide: the dataset file and the ranking (decisions 1, 2) | M |
| 8 | The symptom guide: the page | M |
| 9 | Docs, screenshots, then the release | – |

They're stacked: each builds on the one before, so they're merged in order. The groups (3 and
4, 5 and 6, 7 and 8) don't depend on each other, but they touch the same lines of the changelog,
`en.json` and the generated API types, so the order above is the easy one.

## Decided

On 2026-12-02, the maintainer asked for 2.4 to go ahead with the recommendations, to be
reviewed in the PRs: **decisions 1 to 5 as recommended.**

- [1](#1-how-the-symptom-guide-ranks-causes-b5): **A,** count the signals, and show them.
- [2](#2-where-the-symptom-guides-content-lives-b5): **A,** `data/care/symptoms.yaml` for the
  structure and sources, the words in the app.
- [3](#3-what-is-kept-when-a-plant-dies-c3): **A,** an optional `loss_cause` from a short list.
- [4](#4-how-an-early-warning-is-put-aside-c4): **A,** worked out when read, put aside for 30
  days, in exports.
- [5](#5-heat-and-cold-for-plants-outside-c4): **B,** each plant outside against its own
  profile's temperature range; no plugin change.

## Released

2.4 Uvularia was released on 2026-12-02, with PRs 1 to 8 as planned (#355 to #362). What differs
from the plan, for later releases:

- **The order of the PRs:** the early warnings each shipped with their Today notes (#357, #358),
  rather than the backend first; the look back and the symptom guide shipped API first, then the
  page.
- **Cold and hot in the symptom guide** also use a room's lowest and highest temperatures, when
  they were entered, not only the forecast outside (the content review had said indoor
  temperature isn't known).
- **The symptom guide** is a button on the plant page, not in its menu, and **Diagnose from a
  photo** moved under it, so a plant has one **What's wrong?** for everyone.
- **The weather warnings** are worked out per plant in `care/warnings.py` and shared with the
  symptom guide; they aren't put aside, as planned.
- **No screenshots** of the new pages were made for 2.4.
