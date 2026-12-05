# Flowers and first fruits (2.7 Xerochrysum): the plan

This plan is for the maintainer to decide on, as the [Wisteria plan](wisteria-plan-2026-12.md)
was for 2.6. The decisions are [at the end](#decided). Everything here only adds: the API stays
`/api/v1`, the plugin interface isn't touched, the care dataset doesn't change, and the export
gains one optional list, with a test that 2.6 exports still import.

**The name:** *Xerochrysum bracteatum*, the everlasting daisy or strawflower, whose papery
flowers keep for years once dried. It's the next plant name in alphabetical order. A proposal
until the release starts, like the others.

## Why this, and why now

Wisteria left two milestones out because Sunfleck couldn't see them:

- **First flowers.** Getting a plant to flower is one of the moments people tell others about,
  and getting it to flower *again* (an orchid, a Christmas cactus, a poinsettia) is a real skill:
  it needs the right light, rest and season. That's exactly what milestones are for: time and
  skill, never activity. But **Sunfleck doesn't record flowering.**
- **First harvest.** Sunfleck already records harvests (Garden, since 0.7), so this one only
  needs a rule.

Flowering is also worth recording for its own sake. "It flowered in February last year" is
how people learn when to expect it, when not to move or repot it, and that a plant without
flowers in June isn't failing. It's the kind of fact the 2.x theme,
[confidence](roadmap.md#after-20-confidence), is about.

And the next usability round is due. Four releases have added screens no test has seen: Rose's
sowing screens (never tried on phones before the release), Looking back, the milestones and,
since 2.6, the compass. 2.7 runs [round 5](#6-usability-round-5) on them and on what 2.7 adds,
and fixes what it finds before the release.

The goal for 2.7: **remember when each plant flowers, notice its first flowers and first
harvest quietly, and check the last four releases with real people.**

What is **not** in 2.7, and why:

- **When a plant usually flowers,** from the care dataset ("Christmas cactus: November to
  January"). It would need sourced values for every profile: a content review first, if
  people want it.
- **Advice about flowering** ("Why won't my orchid flower?"). The symptom guide (2.4) is the
  place for that, with its own sourced content, later.
- **Reminders or notifications** about flowering or milestones: never, as decided in Wisteria.
- **Counting flowers or harvests** ("your 10th harvest"): it rewards activity.
- **Offline care logging:** [2.8](yucca-plan-2026-12.md).

## What's there already

- **Milestones** (`care/milestones.py`, 2.6): a year with a plant, a cutting that took, and
  watering learned together. They're worked out on each visit from what's stored, only for
  plants still looked after, newest first. They're shown on the plant's page, on Today for a week,
  and in Looking back, and each member can turn them off (`User.milestones`). `MilestoneKind` is
  a `StrEnum`; `MilestoneOut.kind` is recorded as a plain string in the API baseline.
- **Harvests** (`garden/models.py`): `Harvest` with `harvested_on`, an optional amount and unit,
  notes and who logged it, on any plant, through `GET/POST /plants/{id}/harvests`. They're shown
  only when the household has **Garden** on; turned off, the data is kept.
- **A plant's year** (`care/year.py`, `PlantYear.tsx`, 2.2): watering month by month next to what
  was predicted, with the soil answers and what it was given, drawn with the shared chart.
- **Care types** (`care/models.py`): built-in ones (water, fertilize, repot, prune, mist, rotate,
  clean leaves, check for pests) and a household's own. Each is something *done to* a plant;
  care is counted as on time, late or skipped in Looking back, and listed in the care log and its
  spreadsheet.
- **Photos** with a `taken_at` and a caption, and the growth time-lapse (2.2).

## Decisions

### 1. How flowering is recorded

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **A flowering period:** a new `Flowering` model with the day it started, the day it ended (empty while in flower) and notes. **In flower** on the plant's page, then **Finished flowering** | A model, a migration, export and import, four endpoints, a card | One more thing to export; an open period can be forgotten (see [decision 4](#4-a-period-left-open)) |
| B | **A built-in care type, "Flowering"** | A data migration only; logging, the care log, export and the spreadsheet come free | It isn't care: it would need leaving out of what's due, punctuality, Looking back's counts, routines and the care log's filters, one by one; and a one-day event can't say how long it flowered |
| C | **A photo marked "in flower"** | A field on `Photo` | Only people who take photos; no end, so no "how long" |

**Recommended: A.** Flowering is something a plant does, not something done to it, and how long
it lasts is half of what's worth knowing. The details:

- **Fields:** `plant`, `started_on`, `ended_on` (optional, not before `started_on`, not in the
  future), `notes`, `logged_by`, `created_at`. At most one open period per plant: starting a new
  one while one is open is refused with a clear error.
- **Who:** Gardeners and Admins log and edit; Viewers see. Plant sitters don't see it.
- **Any plant still looked after,** not only flowering species: Sunfleck doesn't know which
  plants flower, and people's "flowers" include bracts and spathes.
- **On the plant's page:** a small **Flowering** card, after the photos. While in flower: "In flower
  since 3 March (2 weeks)" with **Finished flowering**. Otherwise its past periods, newest first
  ("3 March to 20 April 2026 · 7 weeks"), and **In flower** in the page's actions menu, so a
  plant that never flowers gets no empty card.
- **Days in the plant's time zone,** as for the other days a plant keeps.

### 2. Which milestones

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **First flowers** and **first harvest**, once per plant | Two rules in `care/milestones.py` | None much; both are rare |
| **B** | A, and **flowered again:** the first time a plant starts flowering at least 6 months after its first flowering started | One more rule | "6 months" has to be explained; a plant that flowers twice a year gets it at its third flowering, which is still a real "again" |
| C | **First flowers each year** | One rule, repeated yearly | Becomes a yearly score: it starts to reward logging, not the plant |

**Recommended: B.** Flowering again is the skill people are proudest of, and it's once per plant.
The rules, in the same style as Wisteria's:

- **First flowers:** on `started_on` of the plant's first flowering period that started **after
  the plant was added to Sunfleck**. A plant whose earlier flowering is entered afterwards gets
  the milestone from that one, as entered, if it was after the plant was added.
- **Flowered again:** on `started_on` of the first period that starts at least 183 days after the
  first one started. Once per plant.
- **First harvest:** on `harvested_on` of the plant's first harvest. Only while the household
  has **Garden** on (see [decision 3](#3-first-harvest-and-garden)).
- **Only plants still looked after,** as in 2.6.

### 3. First harvest and Garden

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Only while Garden is on,** as harvests themselves | A check in the selector | A household that turns Garden off loses these milestones from view (the harvests are kept, and they come back) |
| B | Always, from whatever harvests are stored | None | A milestone about data the household can't see |

**Recommended: A,** as "an area that's off leaves the navigation and the forms" already says.

### 4. A period left open

People will tap **In flower** and forget **Finished flowering**.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Ask on the plant's page only:** after 12 weeks, the card says "Still in flower?" with **Yes** and **Finished**. **Finished** asks for the day (today by default). **Yes** asks again 12 weeks later | Small; the day it was last confirmed (`confirmed_on`) is stored | An open period stays open until someone opens the plant |
| B | **Close it automatically** after a set time | A nightly job | A wrong end day, written without asking: Sunfleck doesn't make up facts |
| C | Nothing | None | "In flower since March" in December |

**Recommended: A.** No reminders on Today or by notification: flowering isn't a plant's need.

### 5. Flowering in a plant's year

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **A row under the chart in a plant's year:** the months it was in flower, as a band, with its words in the summary and the table for screen readers | Small; the shared chart already draws bands | One more row on a chart that's already full on a phone |
| B | Only the Flowering card | None | The pattern through the year, which is the point, is harder to see |
| C | A, and a household view in Looking back ("In flower in March: 4 plants") | A, plus a card | Starts to count; little use beyond the plant's own pattern |

**Recommended: A.** The row shows only when the plant has flowered in the 12 months shown.

### 6. Usability round 5

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **A short check, as rounds 3 and 4:** 3 people, about 20 minutes each, on their own phones; no SUS. Four parts: **sowing** (Rose: what to start now, a sowing, hardening off), **Looking back**, **milestones and flowering** (the Today note and the words, logging a flowering), and **the compass** (adding a window) | `docs/usability-test.md` gets a round 5 section, the forms a page; results in a new file; fixes in PRs before the release | Short sessions find the big misreadings, not the small ones |
| B | **A full round,** with SUS, comparable with rounds 1 and 2 | 5 people, 45 minutes each | Most of its tasks were tested and fixed already; much more of the maintainer's time |
| C | **Two short checks:** sowing and the compass first (they matter before the 2027 season), the rest later | Two rounds | Two rounds to organise |

**Recommended: A,** run on a build of the release before it's tagged, with sowing first in each
session because it has a deadline. The compass part needs HTTPS and a phone with a compass, so
it's done on the participant's phone against the test copy behind Caddy or Tailscale.

### 7. New milestone kinds in the API

`MilestoneOut.kind` gains `flowered`, `flowered_again` and `harvest`. The stability tests record
it as a string, so they pass, but a client that checks the values strictly would break.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Add the values, and say in `docs/stability.md` and the field's description that new values can be added to `kind` fields, which clients should ignore** | Two lines of documentation | A strict client written against 2.6 shows nothing for the new kinds, rather than failing, if it follows the note |
| B | A new endpoint for the new kinds | More API | Two lists of milestones to merge in every client, for no gain |

**Recommended: A.** It's the usual rule for enums in a stable API, and writing it down now helps
plugin authors and the [2.8 offline queue](yucca-plan-2026-12.md) too.

## The words

Proposed English, short and without exclamation marks; the Spanish follows the
[translation guide](translating.md#spanish).

| What | Text |
|---|---|
| The action | **In flower** · then **Finished flowering** |
| The card | **Flowering** · "In flower since 3 March (2 weeks)" · "3 March to 20 April 2026 · 7 weeks" |
| Asking after 12 weeks | "Still in flower?" · **Yes** · **Finished** |
| First flowers | **Fern's first flowers** · "In flower since 3 March 2026." |
| Flowered again | **Fern flowered again** · "Its first flowers were in March 2025." |
| First harvest | **First harvest from Tomato** · "Harvested on 12 July 2026." |
| The preference's hint | "A year with a plant, a cutting that took, watering learned together, first flowers and harvests. Never streaks or points." |

## The order of the PRs

Each is small, with its tests, its part of the user guide and changelog, and its Spanish.

1. **Flowering, recorded:** the `Flowering` model, its migration, services, the four endpoints
   (list, start, edit, delete), the isolation test's bodies, export and import with a test that
   2.6 exports still import, and the card with **In flower** and **Finished flowering**
   (decisions 1 and 4). If it's over ~400 lines, the backend and the card go in two PRs.
2. **Milestones from flowers and harvests:** the three rules, the words on the plant's page, on
   Today and in Looking back, the preference's hint, and the note in `docs/stability.md`
   (decisions 2, 3 and 7).
3. **Flowering in a plant's year** (decision 5).
4. **Usability round 5:** the round's section in `docs/usability-test.md` and its forms, before the
   sessions (decision 6).
5. **The fixes round 5 finds,** each in its own PR, and its results file.

Then the release, 2.7.0 Xerochrysum. The seed-starting review's
[part 2](care-review-2026-12-seed-starting-part-2.md) is applied alongside, as dataset patches,
whenever it's decided: it doesn't wait for 2.7.

## Decided

On 2026-12-04, the maintainer asked for 2.7 to go ahead with the recommendations, to be
reviewed in the PRs: **decisions 1 to 7 as recommended.**

- [1](#1-how-flowering-is-recorded): **A,** a flowering period, with a `Flowering` model.
- [2](#2-which-milestones): **B,** first flowers, flowered again (183 days after the first
  flowering started) and first harvest, once per plant.
- [3](#3-first-harvest-and-garden): **A,** first harvest only while Garden is on.
- [4](#4-a-period-left-open): **A,** "Still in flower?" on the plant's page after 12 weeks; never
  closed automatically.
- [5](#5-flowering-in-a-plants-year): **A,** a row under the chart in a plant's year.
- [6](#6-usability-round-5): **A,** a short round 5 with 3 people, sowing first, on a build of the
  release before it's tagged.
- [7](#7-new-milestone-kinds-in-the-api): **A,** the new values, and a note in
  `docs/stability.md` that `kind` fields can gain values.

The name stays *Xerochrysum*. Part 2 of the seed-starting review, which the plan expected
alongside, was decided and applied before 2.7 started (#397 to #400).

## Released

2.7 Xerochrysum was released on 2026-12-05, with PRs 1 to 4 as planned (#402 to #406; the first
was split into the backend and the card). What differs from the plan, for later releases:

- **Five flowering endpoints, not four:** **Yes** to "Still in flower?" records the day it was
  asked, so it has its own, `POST /flowerings/{id}/still-in-flower` (#402).
- **Dates on the card** use the app's usual format ("Mar 3, 2026"), as the rest of the plant's
  page does, not "3 March" (#403).
- **In flower** is in the plant page's **⋯** menu, which now also appears without Collection
  for this one item (#403).
- **Flowered again counts from the very first flowering,** even one entered from before the
  plant was added: an orchid that flowered at the shop and again at home is the skill the plan
  names. The again itself must be since the plant was added (#404).
- **No line under first flowers and first harvest:** every milestone already shows its day
  (#404).
- **Flowering in a plant's year** is in the watering schedule's year, where the year's chart
  is; a plant without a watering schedule shows its flowering only on the Flowering card (#405).
- **Usability round 5 isn't run yet.** Its section is ready (#406), without hardening off and
  planting out, which only show in spring. Its fixes come in patch releases, so step 5 of the
  plan follows the release instead of coming before it.
