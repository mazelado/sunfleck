# Depth when you want it, complete (2.0 Quince): the plan

This plan was for the maintainer to decide on before any code was written, as the
[Peony plan](peony-plan-2026-11.md) was for 1.6. Most of Quince is about how things are shown,
and can be changed later. One part can't: **the plant sitter link** is the first time anyone
gets into a household without an account, so its decisions are hard to undo once it ships.
The decisions will be recorded [at the end](#decided).

What the [roadmap](roadmap.md#quince-depth-when-you-want-it-complete-released) promises for 2.0,
from [the plan after Peony](next-releases-plan-2026-11.md):

- **The same four steps on every card,** for water, light and fertilizer: what to do, why,
  the numbers, your measurements. Each step says what the next one adds.
- **A glossary behind every term,** a tap away where it's used.
- **Why a schedule changed,** once, when a plant's interval moves by 2 days or more.
- **Care profiles as readable guides,** with your plants that use them.
- **A link for a plant sitter:** what to do each day while you're away, without an account.
  It can only log care, it expires, and an Admin can end it early.
- **A third usability check,** to compare with the first two.

What is **not** in 2.0: anything from [Rose](roadmap.md#rose-the-right-place-and-the-right-time-released)
onwards; the going-away planner (Tulip), which will use the sitter link; notifications for
the sitter.

**Version 2.0** marks the end of the "depth when you want it" theme, as 1.0 marked "mature and
beautiful". It breaks nothing: the API stays `/api/v1`, the plugin interface stays version 1,
and upgrades from any 1.x work with a backup, as before. Everything below only adds.

## What's there already

- **A schedule row** (`ScheduleRow.tsx`) shows what to do (the interval, when it's due, how
  much water) with two links: **Why?**, which opens the factors in words (`FactorList.tsx`),
  and **History**, which opens what was done next to what was predicted, and the soil answers
  (`ScheduleHistory.tsx`). That's steps 1, 2 and 4 already, without step 3, and without
  saying what each step adds.
- **The light card** (`LightCard.tsx`) shows a verdict, the estimated light, the light through
  the year behind a toggle, and the measured light next to the estimate (1.6).
- **The sensors card** shows each sensor's reading, its last 30 days, and the learned watering
  point (1.4, 1.6), on its own, apart from the watering it informs.
- **Factors carry their numbers:** each has a code, a multiplier and details (the season's
  base days, the DLI and what the profile expects, the pot's volume, and so on). **Why?** shows
  them in words; the numbers are mostly not shown.
- **Each change of a prediction** is kept as a `ScheduleAdjustment`, with its interval, due date
  and factors.
- **Care profile pages** (`CareProfilePage.tsx`, in the Care guide) already show a profile's
  facts in words, its seasonal watering, its genera and its sources, and each plant's
  **About** card links to its profile. Missing: the household's plants that use it, and the
  numbers behind the words (light as DLI, how dry is "top half").
- **A private address without an account already exists:** the calendar feed
  (`CalendarFeed`). Its token is random, shown once, and only its hash is kept; the feed is
  read-only, and served at `/api/v1/calendar/<token>.ics` with no session.
- **Who did the care:** `CareEvent.performed_by` is a user, or empty.
- **Roles:** Viewer, Gardener, Admin, checked by `require_role` on every endpoint. Rate limits
  are per member (`core/limits.py`), so they need a member.
- **The service worker** doesn't cache API answers, only the app's files; pages come from the
  server first.
- **Usability tests:** round 1 (1.0) and round 2 (1.2, on phones), with the test plan in
  [usability-test.md](usability-test.md).

## Decisions

### 1. The four steps on a card

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **One step at a time.** The row stays as it is (step 1). **Why?** opens step 2; at its end, a link to step 3, "The numbers: how much light, in mol/m²/day", and at the end of step 3, a link to step 4, "Your measurements: what you did and what was measured". Each link says what the next step adds. **History** becomes step 4 | The watering, fertilizing and light cards; one shared `CareSteps` component | A long card on a phone with all four open. Each step closes the ones below it when it's closed |
| B | **Tabs once Why? is open:** Why · The numbers · Yours | The same component, as tabs | Tabs hide what the next step adds, which the roadmap asks to say; small tabs at 375px |
| C | **A page per care:** "Watering Monty", with four sections | A route per care type | Leaves the card, which goes against "depth is on each card, one tap away" |

**Recommended: A.** What each step holds:

| Step | Watering | Fertilizing | Light |
|---|---|---|---|
| **1. What to do** | When, and how much | When, and how strong | The verdict ("bright enough") |
| **2. Why** | The factors in words (as today) | The season, whether it's growing, the profile (as today) | Windows and grow lights, in words |
| **3. The numbers** | Base days for the season, and each factor's multiplier: 9 days × 0.8 (pot) × 1.1 (light) = 8 | The profile's interval and strength, the product's N-P-K and dilution | DLI now and through the year, the profile's range |
| **4. Your measurements** | History, soil answers, the soil sensor's watering point | When it was fed, with which product | Measured light, where there's a sensor |

The sensors card stays where it is: its readings also appear in step 4 of the care they
inform.

### 2. The glossary

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **App text,** in `en.json` and `es.json`, translated with the app. A `Term` component: the word with a dotted underline, a button that opens a popover with 2 or 3 sentences, an example from the plant where there is one, and a link to a source. And a **Glossary** page in the Care guide listing every term | S–M: the component, about 20 entries, the page | The Spanish needs a native speaker's read; popovers must work with a keyboard and a screen reader, and open on tap, not hover (WCAG 1.4.13) |
| B | **In the care dataset** (`data/care/glossary.yaml`, CC BY-SA), served by the API | A dataset file, a schema, an endpoint | Explanations of words are the app's text, not plant data; a second place for translations |

**Recommended: A.** The first terms, from what the cards use: daily light integral (DLI), light
levels, "let dry" (top inch, top half, completely), resting season, dormancy, humidity, pot
volume, drainage, N-P-K, strength and dilution, slow-release, the season factor, estimated
and measured, soil moisture, the watering point, and calibration. Each entry is checked against
a source, like the care profiles; the list goes in the PR for the maintainer to read.

### 3. Why a schedule changed

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Worked out by the server** and added to the schedule's answer as an optional `change`: the old and new interval, the day it changed, and the factor that moved most, from the last two `ScheduleAdjustment`s with different intervals. Shown on the card while it's newer than the last time the care was logged | A selector, one optional field (additive to the API), a line on the card | Picking "the factor that moved most" when several did: the one whose multiplier (or, for the season, base days) changed the interval most; the others are in step 3 |
| B | **Worked out in the browser** from the schedule's history | No API change | Every plant page loads every schedule's history; the rule lives in TypeScript, away from the engine |

**Recommended: A.** Shown only when the interval moved by **2 days or more**; changes of the due
date alone (the weather putting watering off) are already in **Why?** and aren't repeated. Not
in the digest in 2.0: the card first, and the digest later if people ask.

### 4. Care profiles as readable guides

Most of this exists. Quince adds:

- **Your plants with this profile,** on the profile page, each linked. From the plant list's
  answer, with a filter by profile (a new optional query parameter, if there isn't one).
- **The numbers behind the words,** with glossary terms: light as a DLI range next to "bright",
  "let the top half dry" with how to check it.

No decision needed; listed so it isn't forgotten.

### 5. The plant sitter link

The biggest decision in Quince. The sitter gets a link from an Admin, by message or email,
opens it on their phone, sees what to do today, and taps **Done**.

**5a. How the link gets in**

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **The token is the key, on its own small API.** `/api/v1/sit/<token>/...` with no session, like the calendar feed: today's care and logging it, nothing else. The token is random (32 bytes), shown once, and only its hash is kept | A model, an admin API, 3 or 4 sitter endpoints, a page | The token is in the address, so it's in browser history and server logs; the page sends no referrer, and the link expires |
| B | **The token signs the sitter in:** opening it starts a session marked "sitter", and the usual endpoints let it through where it's allowed | Reuses the existing API | Every endpoint must now refuse sitter sessions; one forgotten check gives a stranger a household. Hard to review, easy to break later |
| C | **A guest account** with a new role, Sitter | Reuses roles and `require_role` | Needs an account, which the roadmap says it shouldn't; a new role below Viewer changes what roles mean for every endpoint |

**Recommended: A.** It's small enough to read in one sitting, and nothing else in the API changes.
The isolation sweep (`core/tests/test_isolation.py`) gets a sitter token, to check that it
opens none of the other endpoints, and that a token for one household shows nothing of another.
Rate limits are per token, since there's no member.

**5b. What the sitter sees and can do**

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Today's care and tomorrow's, nothing more:** each plant's name, cover photo and room, what's due, how much water, and a note written for the sitter. **Done** and **Skip** for each, with the "How was the soil?" question, and **Undo** for 10 minutes | The smallest useful page | The sitter can't see a plant's history if they wonder whether it was watered yesterday; the page says when it was last done |
| B | A: plus each plant's whole page, read-only | Much more of the API exposed | Notes, conversations with the AI, photos and history go to someone outside the household |
| C | A: plus photos the sitter can add | Uploads without an account | Uploads are the riskiest thing to open to the outside; better added later, if asked |

**Recommended: A.** Never shown to a sitter: the household's members, places' positions on the
map, other notes, AI conversations, sensors, settings. The **note for the sitter** is a new
optional field on the plant ("Water from the bottom", "the one on the left"), written by the
household.

**5c. Who makes and ends a link, and for how long**

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Admins only** make links and end them. A link has a sitter's name and dates; it opens from the first day and stops working the day after the last (in the site's time zone). At most 60 days. Several links can be open at once (two sitters) | Settings → Household → Plant sitters | A Gardener who's going away has to ask an Admin |
| B | **Gardeners too** make links; Admins and the link's maker end them | The same, with a check on the maker | More people can let strangers in; Admins see every link and can end any |

**Recommended: A** for 2.0. B is easy to add later; taking it away would not be.

**5d. Who did the care**

Care logged through a link has no user. It records the link's sitter name on the event (a new
`sitter_name` text field, empty otherwise), so the history says "Watered by Ana (plant
sitter)" even after the link has ended and been deleted. It's in exports. The links themselves
aren't exported, like calendar feeds: their tokens can't be, and they'd have expired.

**5e. Units and language**

The sitter page uses the language of the sitter's browser (English or Spanish), and the units
of the Admin who made the link, shown with the amount ("250 ml"). No settings for the sitter.

### 6. The third usability check

The maintainer asked whether 2.0 changes enough to need another round. What changes, for
someone using Sunfleck:

- **The core tasks don't change:** adding a plant, logging care, finding what's due. The click
  budgets in the end-to-end tests (0.7) keep checking them.
- **The care cards change shape:** **Why?** and **History** become steps 2 and 4, with a step 3
  between them. Round 2 (1.2) tested finding a plant's care history, so that task is affected.
- **Two new kinds of thing to use:** glossary popovers, and the sitter page.
- **The sitter page has a different user:** someone who has never seen Sunfleck, has no account,
  and can't ask the household for help, because the household is away. No test has covered a
  person like that, and no one in the household would notice a problem with it until they're
  gone.
- **Untested since round 2:** 1.3 to 1.6 (the Garden and Collection switches, Spanish, sensors,
  fertilizer) were never in a usability test. That's not a 2.0 change, but a round would see it.

| | Option | Scope | Risk |
|---|---|---|---|
| A | **A full round 3, before 2.0 is released,** with the [test plan](usability-test.md): 3 people, on phones, the core tasks again and the System Usability Scale for comparison with rounds 1 and 2, plus the new tasks | A round 3 section in the test plan, a results file; about an hour per person | The release waits for the sessions; most of the hour re-checks tasks that haven't changed |
| **B** | **A short, focused check, before 2.0 is released:** two tasks only. (1) A person who has never used Sunfleck gets a sitter link on their phone and does a day's care. (2) A household member finds out why a plant's watering changed, and what DLI means. 2 or 3 people, about 15 minutes each, no SUS | A short section in the test plan, a results file | No new SUS score to compare with rounds 1 and 2; the 1.3–1.6 features stay untested |
| C | **No check;** the end-to-end tests and a heuristic review of the new screens instead | A heuristic review in `docs/` | The sitter page's first real user is a real sitter, while the household is away |

**Recommended: B.** A full round mostly re-measures what hasn't changed. The sitter page is the
one part where a problem would surface at the worst time, so it's worth 15 minutes with someone
who's never seen Sunfleck. The roadmap's "to compare with the first two" would change to "a
short check of what's new"; a full round can come later, when more has changed.

## The PRs, in order

| | PR | Size |
|---|---|---|
| 1 | The glossary: the `Term` component, the first entries, the Glossary page | M |
| 2 | Terms on the cards and in **Why?** | S |
| 3 | Why a schedule changed: the `change` field, and the line on the card | M |
| 4 | Profile pages: your plants with this profile, and the numbers behind the words | S |
| 5 | The four steps on the watering and fertilizing cards | M |
| 6 | The four steps on the light card | S |
| 7 | Plant sitters: the model, `sitter_name` on care, the note for the sitter, export and import, the Admin's API and isolation tests | M |
| 8 | Plant sitters: the sitter's API and page | M |
| 9 | Plant sitters: Settings → Household → Plant sitters | S |
| 10 | The usability check (decision 6): the tasks and forms | S |
| 11 | Fixes from the check, then the release | – |

PRs 1–6 and 7–9 don't depend on each other, so they can go in any order between them.

## Decided

On 2026-11-30, by the maintainer:

- **Decisions 1 to 5: as recommended.**
  - [1](#1-the-four-steps-on-a-card): **A,** one step at a time; **History** becomes step 4.
  - [2](#2-the-glossary): **A,** app text, a `Term` popover opened by tap, and a Glossary page.
  - [3](#3-why-a-schedule-changed): **A,** worked out by the server, an optional `change` field,
    for changes of 2 days or more; not in the digest yet.
  - [4](#4-care-profiles-as-readable-guides): your plants with this profile, and the numbers
    behind the words.
  - [5](#5-the-plant-sitter-link): **A** for 5a, 5b and 5c: the token on its own small API;
    today's and tomorrow's care only, with a note for the sitter; Admins only, up to 60 days.
    5d and 5e as described.
- [Decision 6](#6-the-third-usability-check): **B,** a short, focused check before 2.0 is
  released: a sitter link used by someone who has never seen Sunfleck, and finding why watering
  changed and what DLI means. No full round, and no new SUS score. The roadmap's "a third
  usability check, to compare with the first two" is reworded to match.

On 2026-12-01, by the maintainer:

- **The check in decision 6 is postponed** to after the release: 2.0 is released without it.
  Its plan, forms and results file are ready ([round 3](usability-test.md#round-3-20-a-short-check));
  problems it finds rated 3 or 4 will be fixed in a 2.0.x release rather than before 2.0.
