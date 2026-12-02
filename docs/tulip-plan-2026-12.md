# The next step (2.3 Tulip): the plan

This plan is for the maintainer to decide on, as the [Sunflower plan](sunflower-plan-2026-12.md)
was for 2.2. Only one part can't be changed easily once it ships, because it goes into every
export from then on: **which plants get the first-weeks tips** (decision 3). Logging a repot
(decision 4) changes the pot fields a plant already has, and everything else is worked out, not
stored. The decisions are recorded [at the end](#decided).

What the [roadmap](roadmap.md#tulip-the-next-step-released) promises for 2.3, from
[the plan after Peony](next-releases-plan-2026-11.md#help-people-dont-know-they-want-yet):

- **Going away** (C2): for the dates you're away, which plants will be fine, which to water
  well the day before, and which need someone, with the plant sitter link.
- **The first weeks with a new plant** (B3): one tip at a time, from "dropping a leaf after a
  move is normal" to checking for pests.
- **Help with repotting** (C5): when, what logging a repot updates (the pot, a soil sensor's
  learning), and a pause in fertilizing after it.

The tips are teaching content, so, as the [rules for 2.x](next-releases-plan-2026-11.md#how-the-ideas-are-judged)
say, each is checked against at least two sources that can be cited, written in our own words,
and approved by the maintainer. They're proposed in their own document,
[the Tulip content review](care-review-2026-12-tulip.md), before the code that shows them.

What is **not** in 2.3: anything from [Uvularia](roadmap.md#uvularia-when-things-go-wrong-released)
(the symptom guide, early warnings, looking back when a plant dies); a pause in fertilizing
after a repot ([decision 5](#5-a-pause-in-fertilizing-after-a-repot-c5)); storing trips; pausing
notifications while away; a repot schedule; repotting outdoor beds.

Everything below only adds: the API stays `/api/v1`, the plugin interface isn't touched, and
upgrades from 2.2 need nothing but the usual backup.

## What's there already

- **Predictions look ahead:** each `CareSchedule` keeps its `interval_days` and `next_due`, and
  `due_on` applies a snooze. `schedules.due_tasks` refreshes a household's schedules and lists
  what's due within up to 31 days. An interval of None means the care isn't needed now (a
  resting season, a pause in fertilizing); `next_due` then says when it resumes.
- **"On time" (2.2):** `care/punctuality.py` has the margin that grows with the interval: 1 day
  up to 7 days, 2 up to 14, then a fifth of the interval.
- **Plant sitter links (2.0):** an Admin makes one for a sitter's name and a first and last day
  (up to 60 days); the sitter sees what's due today and tomorrow. `plant.sitter_note` is shown to
  them.
- **Built-in care types** include **Repot** (key `repot`, `affects_prediction` already true but
  used by nothing) and **Check for pests** (`pest_check`, suggested every 30 days).
- **The pot:** `container_diameter_cm`, `container_height_cm`, `container_material` and
  `soil_type` on `Plant`, edited on the plant form (`PlantPotFields.tsx`). The pot's size sets the
  water amount and, with the material, how fast it dries (`pot_factors`). Changing the plant
  marks its schedules for recalculation.
- **A soil sensor's learning (1.6):** **Start learning again** on the sensor's menu
  (`RecalibrateDialog.tsx`, `POST .../sensors/{kind}/recalibrate`), "for after repotting".
- **Fertilizing pauses** already exist for the profile's pause months, dormant plants and
  propagating plants, each a factor in **Why?** (`predict_fertilizing`).
- **When a plant arrived:** `acquired_on` (optional), `created_at`, and `parent` with
  `propagation_method` for plants grown from another. Seedlings from **Sown** have the method
  `seed`. Import keeps `acquired_on` but `created_at` is the day of the import.
- **Soil answers:** `soil_summary` counts "too dry", "just right" and "still wet" per schedule.
- **Teaching content** lives as app text, with its values and sources in a dataset file when
  there are values (`data/care/seedlings.yaml` for hardening off).

## Decisions

### 1. How plants are sorted when you go away (C2)

You enter your first and last day away. You're back on the day after the last, and can care
for plants then. Each plant's **watering** schedule decides its group:

| | Option | Scope | Risk |
|---|---|---|---|
| A | **Strictly by the due date:** fine if watering is due after you're back; water the day before if watering the day before leaving makes it due after you're back; otherwise it needs someone | A selector and an endpoint; no model change | A cactus due the day before you're back "needs someone", though a day late doesn't matter to it |
| **B** | **The same, with the "on time" margin from 2.2:** a plant counts as fine if watering it on the day you're back is still on time (1 day late for a 7-day interval, 6 for 30 days) | The same, reusing `punctuality` | The groups lean on a prediction, which is an estimate; the page says so |
| C | **Simulate each day,** asking the prediction engine for every day away (the season and weather change it) | Much more: the engine has no "what if" for future days, and weather beyond the forecast is unknown | Looks more precise than it is |

**Recommended: B.** It uses the rule people already see on Looking back, so "fine" means the
same thing in both places, and a slow plant isn't sent to a sitter for a day. The rest:

- **Fine:** watering it when you're back is on time. **Water well the day before:** watering it
  the day before you leave makes that true. **Needs someone:** neither.
- **Only watering decides.** Other care due while away (fertilizing, rotating, checking for
  pests, the household's own kinds) is listed under the plant as "can wait until you're back":
  none of it harms a plant for being a week or two late. A plant in a resting season with
  nothing due is fine.
- **Plants without a watering schedule** are listed apart: "Sunfleck can't say for these".
- **Up to 60 days,** as for a sitter link, starting today or later.
- **Estimated** is said once at the top: predictions can't know the weather that far ahead.

### 2. Where going away lives, and whether trips are stored (C2)

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **A page, not stored:** **Going away** asks for the dates and shows the groups; the dates are in its address, so it can be shared with the household. Admins get **Make a plant sitter link for these days**, with the dates filled in | A page, a link from Today's menu and from Plant sitters in Settings | Nothing reminds you on the day; the trip is forgotten when the page is closed |
| B | **Trips stored** (a `Trip` model), which could also quiet notifications and the digest while away | A model, a migration, export and import, notification changes | More to build and keep, for something people plan a few times a year |
| C | **Only inside the plant sitter dialog,** after choosing the days | The dialog grows | Only Admins see it, and only people who already want a sitter |

**Recommended: A.** Every member can see which plants need someone; only Admins make links, as
today. B can follow if people ask for quiet notifications. With the link made, the plants in
**Needs someone** are the ones a sitter sees first, since they're due soonest; the sitter page
doesn't change.

A few **sourced tips** sit under the groups (water well the day before, move plants out of direct
sun or to a cooler room, ask someone for more than a couple of weeks), as proposed in the
content review.

### 3. Which plants get the first-weeks tips, and closing them for good (B3)

The card appears for a plant that has just arrived, and can be closed for good, per plant.
Imported plants mustn't get it (they arrived long ago), and neither should plants grown at home
(a cutting didn't "move").

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **A field `first_weeks_tips` on `Plant`** (true or false), set to true by the service when a plant is added from the form and arrived in the last 4 weeks, and not grown from another plant; **Close** sets it to false | A field, a migration, export and import (older exports import it as false), the card | One more field on `Plant` |
| B | **Closed in the browser** (local storage), and shown from the dates alone | Frontend only | Comes back on every phone and after clearing the browser; imported plants added in the last 4 weeks (by `acquired_on`) get it |
| C | **From the dates alone, no close** | Frontend only | Can't be closed, which the plan promised |

**Recommended: A.** It's one field that answers both questions, it's the same on every device,
and imports are safe by default. The rest:

- **Four weeks** from `acquired_on`, or the day it was added without one.
- **One tip at a time,** the one for the plant's week, with **Close for good** (gardeners and
  Admins). Viewers see it but can't close it.
  - **First week:** settling in (a few dropped or yellow leaves are normal for a few weeks), keep
    it apart from other plants for 2 to 3 weeks, and no fertilizer yet.
  - **Second week:** how to check the soil for this plant's `let_dry`, from its care profile.
  - **Third week:** look under the leaves for pests, with **Log a check for pests**.
  - **Fourth week:** what Sunfleck has learned so far, from its soil answers ("3 answers so
    far: 2 just right, 1 still wet"), or a nudge to answer "How was the soil?".
- **Not for:** plants grown from another plant (`parent` or `propagation_method`), seedlings,
  plants that are given away or died, and plants added by import.

### 4. What logging a repot updates (C5)

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **One request:** logging care of the built-in **Repot** type takes an optional new pot (diameter, height, material, soil), and the plant is updated with the care, all or nothing | `CareEventIn` gains an optional `pot`; the log dialog shows the pot fields, filled with the current pot | The care endpoint learns about plants; only for new care, not corrections |
| B | **Two requests from the app:** log the repot, then save the plant | Frontend only | Half done if the second fails; the API doesn't say what a repot means |
| C | **A Repot dialog of its own,** on the plant | A new dialog and endpoint | Two ways to log the same care |

**Recommended: A.** A repot means a new pot, so the API says so, and the predictions see the new
pot at once (the plant's change marks its schedules for recalculation). The rest:

- **The pot fields** show only when the care type is Repot, for new care, and not when it's
  skipped. Left as they were, the plant doesn't change.
- **A soil sensor:** when the plant has one, the dialog has **Start learning again** ticked,
  calling the existing recalibrate endpoint after the care is logged, with the 1.6 explanation.
- **Corrections** of a logged repot don't touch the pot: by then the plant form is the place.

### 5. A pause in fertilizing after a repot (C5)

The roadmap says "a pause in fertilizing after it", and the earlier plan added: **"if the
sources agree on how long."** They don't. The [content review](care-review-2026-12-tulip.md#fertilizing-after-a-repot)
found no two sources that give the same wait for houseplants in general: one gives four months
for jade plants, one gives two to six weeks after planting a new container (not a repot), and
the rest are shops and blogs, from two weeks to two months.

| | Option | Scope | Risk |
|---|---|---|---|
| A | **A factor in the prediction:** fertilizing isn't due until some weeks after the latest repot, shown in **Why?**, with the weeks as a dataset value | The engine, the history it reads, one dataset value, **Why?** text | A number that no two sources agree on, presented as Sunfleck's advice; against the content rules |
| B | **A tip only,** in the repot dialog, without a number | Text only | Today and the digest still say to fertilize a week after a repot; the tip needs two sources too |
| **C** | **Wait for sources:** leave the pause out of 2.3, and keep it in the roadmap with what was found, for the maintainer to source or drop | None now | The roadmap's third repotting promise moves to a later release |

**Recommended: C.** The engine only uses values that are sourced, and this one isn't. Once two
reliable sources agree (a houseplant book, or a botanic garden's guide the maintainer trusts),
A is a small PR: the engine already has pauses for dormancy and propagating, and the code to
read the latest repot is the same as for slow-release fertilizer. Until then, nothing in the
app promises a pause.

### 6. When to repot (C5)

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **On the plant's About card, next to the pot:** "Repotted 14 months ago" (or "Not repotted in Sunfleck yet"), and **When to repot?**, which opens the sourced signs, with **Log a repot** | A small component and text | Easy to miss; that's fine, it's there when someone wonders |
| B | **A suggested Repot schedule,** every year or two | A schedule like rotating | The sources say to repot on signs, not on a date; a reminder would have people repot for nothing |
| C | **A card on every plant** | A card | Clutters the plant page for something done once a year or less |

**Recommended: A,** for plants in pots (not in the ground or a bed). The signs and the advice on
timing (spring, a pot only a little bigger) come from the content review.

## No decision needed

- **Going away** has a page at `/away`, and `GET /household/away?first_day=...&last_day=...`
  returns the three groups, each a list of plants with their watering due date and the other
  care due while away. Plants are those looked after (active, dormant, propagating). Not
  paginated: it's one entry per plant, as the plant list's ids are; query counts tested, in the
  isolation sweep.
- **The first-weeks card** sits at the top of the care column on the plant page, above **Care**.
  Its text is in `en.json`, with the profile's `let_dry` in words as the glossary already says it.
- **The repot's signs** and every tip are app text, with their sources in the content review.
  None of them is a value the engine uses, so there's no dataset file, and the dataset's version
  doesn't change.
- **Docs:** "Going away", "A new plant" and "Repotting" sections in the user guide, the changelog,
  new pages in `accessibility.test.tsx`, and screenshots of the going-away page.
- **People:** a short usability check of the going-away page (can people tell which plants need
  someone?) would be worth doing before 2.4.

## The PRs, in order

| | PR | Size |
|---|---|---|
| 1 | This plan | – |
| 2 | The content review: the tips and the signs, with sources | – |
| 3 | Going away: the groups, the endpoint (decisions 1, 2) | S |
| 4 | Going away: the page, the tips, and a sitter link for those days | M |
| 5 | Logging a repot updates the pot, and a soil sensor starts learning again (decision 4) | M |
| 6 | When to repot, next to the pot (decision 6) | S |
| 7 | The first weeks with a new plant: the field, export and import (decision 3) | S |
| 8 | The first weeks with a new plant: the card | M |
| 9 | Docs, screenshots, then the release | – |

They're stacked: each builds on the one before, so they're merged in order. The groups (3 and
4, 5 and 6, 7 and 8) don't depend on each other, but they touch the same lines of the changelog,
`en.json` and the generated API types, so the order above is the easy one.

## Decided

On 2026-12-02, the maintainer asked for 2.3 to go ahead with the recommendations, to be
reviewed in the PRs: **decisions 1 to 6 as recommended.**

- [1](#1-how-plants-are-sorted-when-you-go-away-c2): **B,** by the due date, with the "on time"
  margin from 2.2.
- [2](#2-where-going-away-lives-and-whether-trips-are-stored-c2): **A,** a page, not stored,
  with a sitter link for those days for Admins.
- [3](#3-which-plants-get-the-first-weeks-tips-and-closing-them-for-good-b3): **A,** a
  `first_weeks_tips` field on `Plant`.
- [4](#4-what-logging-a-repot-updates-c5): **A,** logging a repot takes the new pot, in one
  request.
- [5](#5-a-pause-in-fertilizing-after-a-repot-c5): **C,** wait for sources; the pause stays in
  the roadmap, out of 2.3.
- [6](#6-when-to-repot-c5): **A,** next to the pot on the About card.

## Released

2.3 Tulip was released on 2026-12-02, with PRs 1 to 8 as planned (#346 to #353). What differs
from the plan, for later releases:

- **Going away** is linked from the account menu, the bottom of Today (not for a new household)
  and **Plant sitters** in Settings. A plant has one watering schedule at most, so the "several
  kinds of watering" case didn't arise.
- **The first weeks:** the server says which day of its first weeks a plant is on
  (`first_weeks_day`), so the app doesn't repeat the rule.
- **When it was last repotted** (`last_repotted_at`) is only on a plant's own page, not in the
  plant list.
- **The content review left out** "don't repot yet", grouping plants before going away, and not
  fertilizing before leaving: each had only one source.
- **No screenshots** of the new pages were made for 2.3.
