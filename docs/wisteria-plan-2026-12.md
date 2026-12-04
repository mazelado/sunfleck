# Gentle milestones (2.6 Wisteria): the plan

This plan is for the maintainer to decide on, as the [Verbena plan](verbena-plan-2026-12.md)
was for 2.5. The decisions were made when it was written, and are recorded
[at the end](#decided). Everything here only adds: the API stays `/api/v1`, the plugin interface
isn't touched, the care dataset doesn't change, and the export gains one optional field (with a
test that 2.5 exports still import).

## Why this, and why now

The roadmap promised it since [2.2](sunflower-plan-2026-12.md) said "plain facts, no streaks or
badges": rewards that celebrate **time and skill, never activity.** A care app's usual rewards
(daily streaks, points for each watering, leaderboards) teach the wrong lesson. The most common
way to lose a houseplant is too much water, and good care is often to wait. A streak would
reward watering a plant that doesn't need it.

But there are real moments worth noticing, and Sunfleck already knows about them:

- **A year with a plant.** Most houseplants that die do so in their first months. A plant that
  is still there a year later is a quiet success.
- **A cutting that took.** Propagating is slow and uncertain; the day a cutting roots is a good
  day.
- **Watering learned together.** Sunfleck's predictions start from a care profile and learn
  from the "How was the soil?" answers. When the soil keeps being "just right" after it wasn't,
  both the person and Sunfleck got better at it.

The goal for 2.6: **notice these moments, quietly, where people already look, and never give a
reason to do something a plant doesn't need.**

What is **not** in 2.6, and why:

- **Streaks, points, levels, leaderboards, comparing members:** never (decided in
  [the plan after Peony](next-releases-plan-2026-11.md#4-reports-facts-not-scores)).
- **Milestones that count care** ("your 100th watering"): they reward activity, not skill.
- **Notifications or emails for milestones:** a milestone is never a reason to open the app.
  See [decision 3](#3-where-milestones-are-shown).
- **First flowers, first harvest:** Sunfleck doesn't record flowering, and harvests are part of
  Garden, which most households don't turn on. Good candidates for later, once flowering can be
  logged.
- **Sharing a milestone** (an image for social media): later, if people ask.

## What's there already

- **When a plant arrived:** `arrived_on` in `plants/services.py`: `acquired_on`, or the day it
  was added. Plants grown from another have `acquired_on` set to the day they were started.
- **Status and its day:** `status_since` (2.2) is the day the status last changed. It's only the
  latest change: a cutting that took in spring and went dormant in winter has its dormant day.
  So **Sunfleck doesn't keep the day a cutting took.**
- **Propagation:** **Propagate** (part of Collection) adds plants with `parent`,
  `propagation_method` (cutting, division, offset, seed, layering, other) and the status
  **Propagating**; the user guide says to set them to **Active** once they've taken. Seedlings
  sown from Garden are added as Active straight away, with the method "seed".
- **Soil answers:** `CareEvent.feedback` (too dry, just right, still wet) on waterings, skipped
  ones included; `care_for(schedule)` gives the care that counts for a schedule, without
  estimated care. Looking back (2.2) already finds plants whose last answers "keep" saying the
  same thing (`care/report.py`).
- **Gentle cards:** the first-weeks card (2.3) and the look back when a plant dies (2.4) set the
  tone: quiet, closable, and with words reviewed in both languages.
- **Member preferences:** `User.locale` and `User.unit_system`, on the **Profile** form.
  They're not part of the household's export, which holds the household's data.

## Decisions

### 1. Which milestones

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **The three the roadmap names:** a year with a plant (and each year after), a cutting that took, and watering learned together | One module of rules, each with tests | Few milestones: most plants reach one a year. That's the point |
| B | A, and **first flowers** and **first harvest** | Flowering needs a new kind of care or a field; harvests only for Garden | Builds logging for flowers to give a reward, before anyone asked to log flowers |
| C | A, and **counts** (10th plant, 100th watering, a year of using Sunfleck) | Small | Rewards activity, which is what the roadmap rules out |

**Recommended: A.** The rules:

- **A year with a plant:** on the day a plant has been with you for 1, 2, 3… years, counted from
  `arrived_on`. Only years reached **after the plant was added to Sunfleck**: a plant added
  today that you've had since 2019 gets its next anniversary, not seven at once. A plant that
  arrived on 29 February has its anniversary on 28 February in other years.
- **A cutting that took:** on the day a plant grown from another (any method) goes from
  **Propagating** to **Active** or **Dormant**. That day needs storing: see
  [decision 2](#2-working-them-out-or-storing-them).
- **Watering learned together:** the first time a plant's watering gets **5 "just right"
  answers in a row** after at least one "too dry" or "still wet". See
  [decision 5](#5-what-learned-together-means).
- **Only plants still looked after** (active, dormant, propagating). A plant that died or was
  given away has no milestones shown, not even past ones: an anniversary of a plant that died
  isn't a celebration. Its look back (2.4) is the place for its history.

### 2. Working them out, or storing them

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Worked out on each visit** from what's stored, plus **one new field, `Plant.took_on`**, set by the service when a plant leaves Propagating | One field, a migration, export and import; one selector module; query counts tested | A milestone's rule can't change without changing past ones too; fine for three simple rules |
| B | **A `Milestone` model,** filled in by a nightly job and by the services | A model, a job, export and import, a way to rebuild it after an import | One more thing to keep in step with the data it's made from: an edited arrival day or a deleted care event leaves a wrong milestone behind |
| C | **Worked out, no new field:** a cutting took on its `status_since` while it's Active | Nothing stored | Wrong after the first dormancy, and gone once the status changes again |

**Recommended: A.** Everything but the day a cutting took is already stored, and working them
out means a corrected date or a deleted care event corrects the milestone too.

About `took_on`:

- **Set when the status goes from Propagating to Active or Dormant,** to the day given under
  **Since**, or today. Going back to Propagating clears it; it's set again when it takes again.
- **Shown in the plant's About,** under where it was grown from: "Took on 3 May 2026".
- **Not editable** on its own: changing **Since** in the same edit sets it. A wrong day is
  corrected by setting the status back to Propagating and then Active with the right day.
- **Plants that took before 2.6** have no day, and so no milestone. Guessing from
  `status_since` would be wrong for any plant that has been dormant since.
- **Exported and imported,** optional, so 2.5 exports still import.

### 3. Where milestones are shown

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **On the plant's page** (all of its milestones), **on Today** for a week after each one, and **in Looking back** (the last 12 months) | Two endpoints, three places in the app | Three places to keep consistent; all use the same selector |
| B | Only on the plant's page | Smallest | Nobody sees them unless they happen to open that plant on the day |
| C | A, and **a notification** (push or the daily digest) | The notification code, a setting for it | A reason to open the app that isn't a plant's need, which the roadmap rules out |

**Recommended: A.** In detail:

- **The plant's page:** a small **Milestones** card, after the photos, listing each with its
  date, newest first. No card when there are none. No empty state: a missing milestone is
  never shown as something still to do ("2 more to go").
- **Today:** one quiet note under the warnings for milestones reached in **the last 7 days**,
  each linking to its plant. At most 3 named, then "and 2 more", linking to Looking back. The
  note closes with **×**; closing is remembered on that device (as a plugin card's open state
  is), and the note is gone after 7 days anyway.
- **Looking back:** a **Milestones** card listing the last 12 months' milestones, newest first.
- **The same for every member,** viewers included. Plant sitters don't see them.
- **No notification, no digest line, no sound, no confetti.**

### 4. Turning them off

Some people don't want any celebration, from an app or at all.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **A member preference,** "Show milestones", on by default, on the **Profile** form | A field on `User`, a migration, one switch on the form | One more preference |
| B | **A part of the app** an Admin turns on, like Garden and Collection | A field on `Household`, the areas form | One person decides for everyone in the household |
| C | **No setting** | None | People who don't want them can only close the Today note each time |

**Recommended: A, on by default.** Off, milestones leave Today, the plant's page and Looking
back for that member only. It isn't part of the household's export, like the other member
preferences. On by default because they're rare and quiet; the user guide's section on
milestones says where to turn them off.

### 5. What "learned together" means

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **5 "just right" in a row,** after at least one "too dry" or "still wet" | One rule over the watering's answers | A plant whose watering was right from the start never gets it; that's fine, there was nothing to learn |
| B | **A share:** 8 of the last 10 answers "just right" | The same | Harder to say in a sentence, and reached and lost again as the share moves |
| C | **3 in a row** | The same | Too easy: three waterings can be a week for a thirsty plant in summer |

**Recommended: A.** It's said in one sentence ("The soil was just right the last 5 times"), and
5 waterings is weeks to months for most plants. The rest:

- **Only the plant's first watering schedule** (as the look back uses), counting every kind of
  watering, skipped ones included, as the soil summary does. Estimated care is left out.
- **Once per plant:** the first time it happens. A later "too dry" doesn't take it away, and a
  second run of 5 doesn't add another.
- **Reached on the day of the fifth answer,** in the plant's time zone.

## The words

Proposed English, kept short and without exclamation marks; the Spanish follows the
[translation guide](translating.md#spanish).

| Milestone | Title | Line under it |
|---|---|---|
| A year | **A year with Fern** · **3 years with Fern** | With you since 3 December 2025. |
| Took | **Fern took** | Grown from a cutting of Monty, and growing on its own. (Division, offset, seed, layering: "from a division of", "from an offset of", "from a seed of", "by layering", "from Monty") |
| Learned | **Fern's watering, learned together** | The soil was just right the last 5 times, after your answers taught Sunfleck. |

- **Today's note:** title "Milestones this week"; each line "A year with Fern"; then "and 2 more"
  (to Looking back).
- **The preference:** "Show milestones" — "A year with a plant, a cutting that took, watering
  learned together. Never streaks or points."

## The order of the PRs

Each is small, with its tests, its part of the user guide and changelog, and its Spanish.

1. **Milestones on a plant's page:** the selector (a year, learned together), `GET
   /plants/{id}/milestones`, and the card (decisions 1, 2, 3 and 5).
2. **A cutting that took:** `Plant.took_on`, its migration, export and import, the About line,
   and the milestone (decision 2).
3. **Milestones on Today, and turning them off:** `GET /milestones?since=`, the note on Today,
   and the preference (decisions 3 and 4).
4. **Milestones in Looking back** (decision 3).

Then the release, 2.6.0 Wisteria.

## Decided

On 2026-12-04, the maintainer asked for 2.6 to go ahead with the recommendations, to be
reviewed in the PRs: **decisions 1 to 5 as recommended.**

- [1](#1-which-milestones): **A,** the three the roadmap names, for plants still looked after.
- [2](#2-working-them-out-or-storing-them): **A,** worked out on each visit, with
  `Plant.took_on`.
- [3](#3-where-milestones-are-shown): **A,** the plant's page, Today for a week, and Looking
  back; no notifications.
- [4](#4-turning-them-off): **A,** a member preference, on by default.
- [5](#5-what-learned-together-means): **A,** 5 "just right" in a row after a miss, once per
  plant.

## Released

2.6 Wisteria was released on 2026-12-04, with PRs 1 to 4 as planned (#389 to #392). What differs
from the plan, for later releases:

- **"A year with Fern"** shows the day it was reached, like the other milestones, rather than
  "With you since…": the day it arrived is already in the plant's About.
- **The preference** is on the Profile form, under language and units: there's no separate
  Preferences section.
- **Closing Today's note** is remembered on the device (as decided), not on the server: it's
  gone after 7 days anyway.
- **The plugin interface** gains one field: plugins receive `Plant` objects, so `took_on` is
  recorded in its baseline. An addition, like the API's.
- **Not checked with real people yet:** the words, in English and Spanish, are worth a look in
  the next usability round, especially whether the Today note feels quiet enough.
