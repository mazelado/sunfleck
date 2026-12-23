# Feedback you can act on (2.9 Zinnia): the plan

This plan is for the maintainer to decide on before any code is written, as the
[Yucca plan](yucca-plan-2026-12.md) was for 2.8. The decisions are [at the end](#decided).

Most of Zinnia is about what's shown, and can be changed later. One part can't be changed easily
once it ships, because it goes into every export from then on: **remembering what was tried**
([decision 5](#5-remembering-what-was-tried)). Everything else only adds: the API stays
`/api/v1`, the plugin interface isn't touched, and upgrades from 2.8 need nothing but the usual
backup.

**The name:** *Zinnia*. In 2016, zinnias were the first flowers to bloom on the International
Space Station, after the crew watched them closely and changed their care when they struggled.
It's the next plant name in alphabetical order, a proposal until the release starts. It's also
the last letter: the release after Zinnia needs [a new way to choose names](#open-questions).

## Where Sunfleck is heading

The maintainer is thinking about how Sunfleck describes itself (2026-12-09). Three directions
were weighed:

| | Pitch | Good at | Risk |
|---|---|---|---|
| A | **"Plant care for nerds"** | Clear and memorable for people who self-host | Puts off the rest of the household and plant sitters; sounds like many other projects; hard to translate |
| **B** | **"Plant care that shows its work"**: precise, open about how it decides, learns from feedback | Says what's really different, without leaving anyone out. Fits [depth when you want it](roadmap.md#towards-20-depth-when-you-want-it) | Less catchy |
| C | **"Get better with plants"**: a coach | Puts improvement first | Vague; many apps say it |

**B was chosen.** What it means for the product:

- **Aimed at the person who installs Sunfleck:** someone who likes to see the numbers and the
  reasons. Everyone else in the household still gets
  [simple by default](roadmap.md#monstera-simple-by-default-released): the numbers are one tap
  away, never in the way.
- **About the plants, not the people.** Findings say what a plant's data shows ("Fern's soil was
  still wet 4 times out of 5"), never who did it. As in Sunflower, nothing is per person and no
  one is compared with anyone else.
- **Every conclusion shows its evidence.** A suggestion says what it's based on, how much data
  that is, and the rule that turned it into a suggestion.

For now this is a direction, not a new pitch: the README, the docs and the app's words stay as
they are until the maintainer decides (see [decision 1](#1-how-sunfleck-describes-itself)).

## Why this, and why now

Sunfleck already collects everything needed to tell people what to change: every care with its
time, the soil answers, the prediction in force at the time and the factors behind it, light,
pots, weather and sensors. But what it concludes from all that is spread across six places, and
most of them only describe what happened:

- **Looking back** (2.2) gives facts for the household: care on time, late or skipped; the plants
  predicted best and worst; plants that keep getting the same soil answer. It doesn't say what to
  do about any of them.
- **A plant's year** (2.2) and its watering history show waterings next to what was predicted.
  The reader has to spot the pattern.
- **Your routine** (`care/learning.py`) suggests matching a schedule to how someone really
  waters. It's the only place that suggests a change, and only for timing.
- **Early warnings** (2.4) on Today: keeps drying out, still with you, too cold or too hot.
- **The symptom guide's signals** (2.4) are the best "why" Sunfleck has, but they're only shown
  once someone has noticed a symptom.
- **A look back at a plant that died** (2.4): useful, but too late to help.

Two questions have no answer anywhere:

1. **"What should I change?"**, in one place, for the plants where it matters, with the reason.
2. **"Is Sunfleck getting better at predicting this plant?"** It learns from every soil answer,
   but never shows that it does. It also never says when it has **stopped** learning: the soil
   feedback can move the watering interval by at most ×0.6 to ×1.6 (`FEEDBACK_LIMITS` in
   `prediction/engine.py`). A plant that's still "too dry" at ×0.6 needs something Sunfleck
   can't adjust: a bigger pot, more light, different soil. Today nothing says so.

The goal for 2.9: **for each plant, Sunfleck says what its data shows, what to try, and
afterwards, whether it worked.**

What is **not** in 2.9, and why:

- **Feedback about people:** who watered late, or who's "best". Decided against in Sunflower and
  still true.
- **Scores, grades or a single "accuracy %"** for the household. A number like that hides which
  plants need help ([facts, not scores](next-releases-plan-2026-11.md#4-reports-facts-not-scores)).
- **AI-written reports.** AI stays optional and off by default, and its output is a suggestion.
  Every finding here comes from rules that can be read and tested. A later release could let an
  AI provider *explain* a finding, if asked.
- **Sending reports by email or as a PDF.** See [decision 6](#6-where-findings-reach-people).
- **Changing the prediction engine.** Zinnia shows what the engine does; it doesn't change it.

## What's there already

- **The prediction and its reasons:** each schedule keeps its `factors` (light, temperature,
  humidity, pot, dormancy, soil feedback), and a `ScheduleAdjustment` is stored with them each
  time the interval or due date changes. It has an index on `(schedule, calculated_at)` since
  Sunflower, so "what changed, and why" can be read cheaply.
- **The soil feedback factor:** the last `FEEDBACK_MEMORY` (10) answers, each "too dry" ×0.9 and
  each "still wet" ×1.125, kept within ×0.6 to ×1.6. Its details (the counts of each answer) are
  already in `factors`.
- **Punctuality** (`care/punctuality.py`): on time, late or skipped against the prediction in
  force. Early counts as on time, because watering early shows up as "still wet".
- **Signals** (`care/symptoms.py`): soil answers, watering timing, light against the care profile,
  air, temperature, a new arrival, feeding and resting. Each true signal comes with its facts
  (`details`), and one that can't be worked out is named in `unchecked`. These thresholds aren't
  from sources: they're how Sunfleck decides a pattern is a pattern.
- **Early warnings** (`care/warnings.py`): worked out when they're read and never stored. One can
  be put aside for 30 days (`WarningDismissal`, plant + kind + date: the only thing stored).
- **Routine suggestions** (`care/learning.py`): shown on the plant's page; accepting sets
  `routine_multiplier`, and it can be undone.
- **Sensor calibration** (`prediction/calibration.py`): the soil reading at which watering is
  "just right", once the answers are in order.
- **The household report** (`care/report.py`, `features/report/LookingBackPage.tsx`): worked
  out on each visit, in a few queries however many plants there are.
- **Milestones** (`care/milestones.py`): "watering learned together" already celebrates the
  first run of "just right" answers after some "too dry" or "still wet".
- **The daily digest** (`notifications/digest.py`): what needs care today, and warnings.

## Decisions

### 1. How Sunfleck describes itself

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Wait:** keep the direction (B above) for building Zinnia, and change the README and docs when the maintainer is ready | None now | The pitch and the product drift apart for a while |
| B | **Change the README's first lines now**, in the release PR, e.g. "A self-hosted plant care app that shows its work: it predicts when each plant needs care, explains why, and tells you what to change when the soil says it got it wrong." | A few lines | It's a promise that Zinnia then has to keep |
| C | **Also change the app's words** (welcome page, empty pages) | Translations in every language | Too early for a direction that's still being thought about |

**Recommended: A,** then B in the release PR, once the maintainer has seen the findings working.

### 2. Where findings are shown

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **On the plant's page,** a "What its data shows" card, and **at the top of Looking back,** "Worth a look": up to 10 plants with a finding, linking to their pages | One new card, one new section, one new endpoint per plant and one for the household | Looking back gets longer; the new section goes first so it's still seen |
| B | **A new Reports page** | A new page, a new place in the navigation | A seventh place to look, and it repeats Looking back |
| C | **Only in the daily digest** | Small | Nowhere to see the evidence; people stop reading digests that tell them off |

**Recommended: A.** The finding goes where the plant is; Looking back points to the plants that
have one.

### 3. What counts as a finding

Every finding has four parts, always shown together: **what the data shows**, **the evidence**
(counts, dates, the rule used), **one thing to try**, and **a link** to where to do it. Only from
the plant's own data. Never about toxicity, and never from AI.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Reuse what Sunfleck already works out** (signals, warnings, routine suggestions, calibration), and add the two findings nothing covers yet (the first two below) | One new module (`care/findings.py`) that collects, ranks and words them | The existing rules decide what's shown; some may need tuning once they're seen more often |
| B | A new rule engine, with rules people can edit | Large | Hard to test, and the defaults are what nearly everyone sees anyway |
| C | Only the two new findings | Small | Leaves the six places as they are |

**Recommended: A.** The findings, most important first:

1. **New: Sunfleck can't adjust any further.** The soil feedback is at its limit (×0.6 or ×1.6)
   and the last answers still say the same thing. *"Monty's soil was too dry 4 of the last 5
   times, and Sunfleck already waters it as often as it will (×0.6). Something besides timing is
   going on: try a bigger pot, or check how fast the soil drains."* Links to the symptom guide.
2. **New: watered early, soil still wet.** Two signals the symptom guide already has, true
   together: watered earlier than suggested (at least 3 waterings in the last 60 days, more than
   half of them early) and "still wet" in 2 of the last 3 answers. Apart, each is a fact; together
   they say what to try. *"Fern was watered before its date 4 times out of 5, and the soil was
   still wet in 3 of the last 3 answers. Try waiting for the date."* About the plant's waterings,
   never the person.
3. **Its routine doesn't match the schedule:** the routine suggestion, moved here from where it
   is now (it stays on the plant page, as part of this card).
4. **Keeps drying out:** the early warning, with its pot.
5. **Light:** the light estimate is below (or above) the daily light its care profile likes.
   Links to its spot.
6. **Feeding:** not fed for more than twice its interval, or fed early 2 of the last 3 times.
7. **A soil sensor with a watering point:** *"Water when the sensor reads below 31%."* Good
   news counts too.

Findings 2 to 6 use the symptom guide's own thresholds, so the two never disagree. The new one
(4 of the last 5 answers at the limit) is a proposal, not from a source, like those thresholds.
The page says which rule was used.

### 4. Showing how Sunfleck learns

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **On the plant's page, behind "Show how Sunfleck learns":** its "just right" share by month for the last 12 months; how many answers it has learned from; the feedback factor now (×0.85, "can move from ×0.6 to ×1.6"); and the last 5 changes to the interval with the factor that moved most each time ("8 → 10 days: winter, less light") | A section on the plant's year; the changes come from `ScheduleAdjustment` | A lot of numbers; kept behind one tap |
| B | **One "prediction accuracy" percentage** per plant and for the household | Small | A score; and with few answers a percentage looks surer than it is |
| C | Nothing new: the plant's year already shows waterings next to predictions | None | The second question in [why now](#why-this-and-why-now) still has no answer |

**Recommended: A.** With fewer than 5 soil answers it says "Not enough answers yet to say".

### 5. Remembering what was tried

The heart of "with feedback": when someone acts on a finding, Sunfleck later says whether it
helped.

| | Option | Scope | Risk |
|---|---|---|---|
| A | **Put aside only,** for 30 days, like early warnings | Reuses `WarningDismissal` with new kinds | Nothing closes the loop: Sunfleck never says whether the change helped |
| **B** | **"I tried this"**, stored with the date (plant, finding, date, an optional note). From then on the card shows before and after: *"Since you repotted on 3 January: 4 of 5 answers just right (before: 1 of 5)."* After 30 days, or 5 answers, it says what the data shows, without a verdict. Put aside stays as well | A new model, in exports, with a test that 2.8 exports still import | A model that every later release keeps; what's stored must be right the first time |
| C | Infer what changed (a new pot size, a new spot) from the plant's own history, and store nothing | No new model | Only works for what Sunfleck stores; "checked the drainage" can't be seen |

**Recommended: B,** with C used where it can: a new pot or spot after a finding counts as
tried, with that date, without asking.

### 6. Where findings reach people

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Only in the app,** for Gardeners and Admins (who can act on them), as with early warnings | None more | Findings are only seen by people who open Looking back or a plant |
| B | **Also once a month in the daily digest:** "2 plants are worth a look", with a link, never the findings themselves | A line in the digest, on the first digest of the month | One more line in something that should stay short |
| C | A monthly email or PDF report | Templates, a new setting, a new kind of notification | A lot for something most people can open in the app |

**Recommended: A** in 2.9, with B as the last, optional PR if there's room.

### 7. How much is shown

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **The finding, its main fact and the thing to try are shown; the full evidence and the rule are behind "Show the numbers"** | Small | The person who installs Sunfleck has to tap more |
| B | Everything always shown, as the symptom guide does | Smallest | Fine for one cause on the symptom guide; too much for a card that can hold several findings |
| C | A, plus a setting for each person, "Always show the numbers" | One field on the profile, in exports | A setting for a small thing; easy to add later |

**Recommended: A** now; C later if people ask.

## The words

Draft lines, to be checked in a content review as for Uvularia. Plain and specific, never
blaming, and never sure of more than the data shows.

- Card title: **What its data shows**. Empty: "Nothing to change. Its soil answers are mostly
  just right."
- Not enough data: "Sunfleck needs a few more soil answers to say anything about this plant."
- Looking back: **Worth a look**: "2 plants where their data suggests a change."
- Buttons: **I tried this**, **Put aside**, **Show the numbers**.
- After trying: "Since you tried this on 3 January: 4 of 5 answers just right (before: 1 of 5)."
  When nothing has changed: "No change yet in the soil answers. It may need longer, or something
  else."

## The PRs

In this order, each one usable on its own:

| | PR | Size | Pull request |
|---|---|---|---|
| 1 | `care/findings.py`: collect, rank and word the existing signals, warnings and suggestions; the two new findings; `GET /plants/{id}/findings` | M | [#449](https://github.com/mazelado/sunfleck/pull/449) |
| 2 | The plant page's **What its data shows** card, with **Show the numbers** | M | [#450](https://github.com/mazelado/sunfleck/pull/450) |
| 3 | **Worth a look** at the top of Looking back (household endpoint, up to 10 plants, query count tested) | S | [#451](https://github.com/mazelado/sunfleck/pull/451) |
| 4 | **Show how Sunfleck learns** on the plant's year (decision 4) | M | [#452](https://github.com/mazelado/sunfleck/pull/452) |
| 5 | **I tried this**: the model, the API, export and import, before and after on the card (decision 5) | M | [#453](https://github.com/mazelado/sunfleck/pull/453) |
| 6 | Docs: a "What its data shows" section in the user guide, the changelog, screenshots, new pages in the accessibility test | S | [#454](https://github.com/mazelado/sunfleck/pull/454) |
| 7 | *Optional:* the monthly line in the digest (decision 6, B) | S | [#455](https://github.com/mazelado/sunfleck/pull/455) |

PR 5 is the only one that changes the database. If 2.9 grows too big, PRs 4 and 7 can move to the
next release without changing anything else.

**People:** a short check with two or three people who self-host, as with the 2.4 round: given a
plant with a finding, can they say what Sunfleck suggests and why, without help?

## Open questions

- **Names after Z.** 3.0 needs a new way to choose: start the alphabet again with a second plant
  per letter (3.0 *Agave*), or something else. Not needed until after 2.9.
- **Findings in the API for Home Assistant** (a sensor per plant: "has a finding"). Easy once PR 1
  exists; later, if people ask.

## Decided

On 2026-12-09, the maintainer chose direction **B, "plant care that shows its work"**, aimed at
the person who installs Sunfleck, with feedback about the plants rather than the people. The
README and the app's words don't change yet.

Later the same day, the maintainer asked for 2.9 to go ahead with the recommendations, to be
reviewed in the PRs: **decisions 1 to 7 as recommended.**

- [1](#1-how-sunfleck-describes-itself): **A,** the README and docs stay as they are while
  Zinnia is built; new first lines for the README are proposed in the release PR, once the
  findings can be seen working.
- [2](#2-where-findings-are-shown): **A,** a **What its data shows** card on the plant's page,
  and **Worth a look** at the top of Looking back, up to 10 plants.
- [3](#3-what-counts-as-a-finding): **A,** the existing signals, warnings, routine suggestions
  and calibration, collected in `care/findings.py`, with the two new findings.
- [4](#4-showing-how-sunfleck-learns): **A,** **Show how Sunfleck learns** on the plant's year,
  with no single score, and "Not enough answers yet" below 5 answers.
- [5](#5-remembering-what-was-tried): **B,** **I tried this**, stored with its date and an
  optional note, in exports; a new pot or spot after a finding counts as tried by itself.
- [6](#6-where-findings-reach-people): **A,** only in the app, for Gardeners and Admins; the
  monthly line in the digest is the last PR, if there's room.
- [7](#7-how-much-is-shown): **A,** the finding, its main fact and the thing to try; the rest
  behind **Show the numbers**.

The name stays *Zinnia*. No new dependencies.

## Released

2.9 Zinnia was released on 2026-12-14: PRs 1 to 7 (#449 to #455), then the fixes from
[the review](review-2.9.md) (#457 to #462). What differs from the plan, for later releases:

- **A move to another spot doesn't count as trying a finding** (decision 5, C): Sunfleck doesn't
  keep when a plant moved. A repotting does, but only for the findings about the pot (soil that
  keeps drying out, and watering at its limit), and is worked out when read, never stored (#453,
  #459).
- **The follow-up lasts 60 days,** and shows the answers before and since side by side, without
  a verdict, rather than saying something after 30 days or 5 answers (#453).
- **Worth a look counts only the findings that can be worked out for every plant at once**
  (watering at its limit, soil that keeps drying out, too little or too much light, not fed).
  The others need each plant's history, so they're on its page only, and the query count stays
  fixed (#451).
- **The digest line was built** (decision 6, B): there was room, so it's on the first digest of
  each month, for Gardeners and Admins (#455).
- **Only the latest answer to each finding is read,** and members can answer at most 30 a minute
  (#460).
- **The check with people who self-host** (in [the PRs](#the-prs)) wasn't part of these PRs; it
  can still be done with 2.9 as released.
- **Names after Z** were still [an open question](#open-questions) at the release. Decided on
  2026-12-23: the alphabet starts again with a second plant for each letter, from 2.10 *Agave*.
