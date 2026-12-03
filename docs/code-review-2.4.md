# Code quality review for 2.4

A second code review, after 2.4 Uvularia, as the [1.0 review](code-review-1.0.md) was before
1.0. Since then, the 1.x and 2.x releases added sensors, fertilizer, sitter links, reports, the
seed-starting calendar, the symptom guide, early warnings and a look back when a plant dies:
about 220 commits. This is a report only: nothing was fixed. Each finding is meant to become one
fix, in the work packages at the end. The security review of the same code is in
[security-review-2.4.md](security-review-2.4.md); its findings aren't repeated here.

## Summary

**The code is in good shape.** All 15 findings of the 1.0 review are fixed (PRs #194 to #211).
No page's database queries grow with the number of plants. The linters and type checkers pass
with nothing switched off, the backend has 97% test coverage, and new features came with tests
that assert behaviour. **Nothing found loses or corrupts data (no 4), and nothing is a major bug
(no 3).**

One finding is **minor (2)**, a bug people with a soil sensor can meet: when the sensor goes
quiet, its last reading keeps deciding watering until the next day (R1). The other three are
small (1): a cutting's start date can be a day off far from UTC (R2), and two files are growing
past what's comfortable to work in (R3, R4).

| | |
|---|---|
| **Reviewed** | What changed since the 1.0 review (`1ceaee8..345547e`): the backend's new modules (`care/` warnings, away, look back, symptoms, usage, report, year; `garden/seedlings.py`; `sensors/`; `sitters/`; `places/spots.py`) and the changes to `care/schedules.py`; the frontend's structure and tests |
| **At commit** | `345547e` (main, 2026-12-03; 2.4.0 plus the fixes from the security review) |
| **How** | The modules above read in full, looking for wrong dates and time zones, edge cases, two ways of working out the same thing that could disagree, and paths that don't refresh. Suspected bugs were tried with throwaway pytests (not kept; each finding describes its test). Query counts: every GET endpoint without an id, or with only a plant's, called with 2 and with 10 plants (each with two schedules and four waterings) under `CaptureQueriesContext`. List endpoints compared with the paging rule from the OpenAPI schema. Frontend component sizes counted without blank lines and comments, as ESLint's `max-lines` does |
| **Results of the checks** | Ruff and mypy: clean. ESLint, `tsc`, knip and the translation-key check: clean. Backend: 1522 tests pass (1 skipped), 97% coverage. Frontend: 521 tests pass |

**Not covered:**
- The frontend was reviewed by tooling, sizes and test coverage, not component by component.
- `make e2e` wasn't run, and nothing was checked by hand in a browser.
- PostgreSQL: everything ran on SQLite.
- The care dataset's contents, and the prediction engine's numbers.
- The older endpoints, reviewed in 1.0, weren't read again; their query counts were measured.

Severity uses the scale of [heuristic-review.md](heuristic-review.md): 4 critical, 3 major,
2 minor, 1 cosmetic or hardening.

## Findings

| ID | Title | Severity | Area | Where | Status |
|---|---|---|---|---|---|
| R1 | A soil sensor that goes quiet keeps deciding watering until the next day | 2 | Sensors, care | `backend/sunfleck/sensors/services.py:166` | Confirmed |
| R2 | A cutting's start date is the server's day, not the plant's | 1 | Plants | `backend/sunfleck/plants/services.py:308` | Confirmed |
| R3 | `care/api.py` has grown to 1558 lines: 35 endpoints and 62 schemas | 1 | Backend structure | `backend/sunfleck/care/api.py` | Confirmed |
| R4 | Seven components are within 50 lines of the 300-line limit | 1 | Frontend structure | `frontend/src/features/care/PlantTimeline.tsx` and others | Confirmed |

---

### R1. A soil sensor that goes quiet keeps deciding watering until the next day (2)

**What's wrong.** Since 1.6 Peony, a calibrated soil sensor's reading decides whether watering
is due today: soil still moist puts it off until tomorrow, dry soil makes it due now. A reading
older than three hours (`SOIL_READING_MAX_AGE`) stops counting. Schedules are recalculated once a
day, after each site's midnight, and in between only when something marks them out of date.
For sensors, `collect_readings` does that when a plant's soil "crossed" its watering point,
or when its reading started or stopped counting. But it only looks at sensors that got a **new
reading** this round (`for sensor in updated`). A sensor that sends nothing at all (Home
Assistant is down, the plugin was turned off for the household, the battery died, the sensor is
out of range) is
never looked at, so its old reading going stale is never noticed.

**Tried.** In `sensors/tests/test_soil_factor.py`'s setup: a calibrated sensor reads 42% (moist,
watering point 29%), and the schedule says watering is due tomorrow (`soil_moist`). Then the
plugin answers nothing for it, and four hours later `tasks.read_sensors` runs. The schedule still
says tomorrow, with `soil_moist` in **Why?**, while `schedules.predict` for the same moment says
today. It stays like that until the next recalculation after midnight, up to a day later.

**Why it matters.** A sensor that goes quiet is common: batteries die, Wi-Fi drops, Home
Assistant restarts. The plant then shows "not due, the soil is moist" for most of a day, on the
evidence of a reading that no longer counts, and its **Why?** says so. The fallback, the normal
prediction, is already there; it just isn't used until the next day.

**Fix.**

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | In `collect_readings`, also look at the calibrated soil sensors that got no new reading: if their reading was counted at the last round (15 minutes ago) but isn't now, add their plant to `crossed` | ~15 lines in `sensors/services.py`, one test | Low. It should also cover sensors of a plugin that was uninstalled, which `_sensors_by_household` leaves out |
| B | Keep, with each schedule, until when its sensor decision holds (the reading's time plus 3 hours), and have `out_of_date()` include schedules past it | A field and a migration, `care/schedules.py` | More code; but it holds whatever stops the readings, without relying on the collection job |

**Recommended: A**, with the probe above as its regression test.

### R2. A cutting's start date is the server's day, not the plant's (1)

**What's wrong.** Propagating a plant without a start date sets the new plants' `acquired_on`
to `timezone.localdate()`: the day in the server's `TIME_ZONE` (UTC unless set). Everywhere
else, "today" is the plant's own, in its site's time zone (`plants.time.plant_today`, as
`CLAUDE.md` asks). It came with propagation in 0.8, before the 1.0 review, which missed it. Its
test asserts `timezone.localdate()`, so it passes either way.

**Tried.** A site in `Pacific/Auckland`; at 21:00 UTC on 14 April (9 in the morning on the 15th
there), propagate a cutting. Its `acquired_on` is 2026-04-14.

**Why it matters.** A day off in the plant's start date: in the parent's list of offspring, in
how long it has been growing, and in the look back's "with you since". Only far from UTC, and
only when no date is given.

**Fix.** Use `plant_today(parent)` (or the new location's site), and make the test use a site
whose day differs from UTC's. The care log CSV's file name (`care/api.py:1264`) and the export's
(`dataio/api.py:56`) use the server's day too; that's harmless, but `household_today` would be
consistent.

### R3. `care/api.py` has grown to 1558 lines: 35 endpoints and 62 schemas (1)

**What's wrong.** It was 664 lines at 1.0. It now holds care types, fertilizers, the care log,
schedules and the suggested routine, the look back, the symptom guide, early warnings and Today,
with all their schemas and conversions in one file. `garden/api.py` went from 287 to 774 lines
the same way.

**Why it matters.** Not a bug. But it's the file most features touch, so it's where changes
conflict, and finding a schema means scrolling past 60 others. The frontend has a 300-line limit
for this reason; the backend has none.

**Fix.**

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | Split it into a `care/api/` package by area (`types.py`, `fertilizers.py`, `log.py`, `schedules.py`, `today.py`, ...), one router each, added in `config/api.py` | Moves code only | Django Ninja names each operation after its module, so `operationId`s in `openapi.json` change (the stability baseline doesn't record them, and the frontend doesn't use them; outside clients generating code from the schema would see new names). Setting `operation_id` explicitly, or a custom `get_operation_id` on the API, keeps them |
| B | Only move the schemas and conversions (about 850 lines) to `care/schemas.py` | Moves code only, no operation changes | Leaves a 700-line file |
| C | Leave it, and split when a feature next touches it | None now | It keeps growing |

**Recommended: B now** (no risk, halves the file), A when one of its areas next grows.

### R4. Seven components are within 50 lines of the 300-line limit (1)

ESLint's `max-lines` is an error at 300 lines of code. These are close: `PlantTimeline.tsx` (291),
`LocationFormPage.tsx` (278), `WishlistPage.tsx` (267), `AppLayout.tsx` (267),
`LightSourceForm.tsx` (264), `SeedsPage.tsx` (252), `PluginCard.tsx` (251). The next feature in
one of them will hit the limit in the middle of other work. Overall it's better than at 1.0:
27 of 248 components are over the style guide's 150 lines, against 30 of 141 then.

**Fix.** Split `PlantTimeline.tsx` and `LocationFormPage.tsx` now (the two closest), the others
when they're next changed.

## The 1.0 findings

All fixed, each in its own pull request; their regression tests are in the suites, which pass.

| ID | Fixed in |
|---|---|
| Q1 (a snooze holds) | #194 |
| Q2 (secrets survive setting a key) | #195 |
| Q3 (Today is ready before you are) | #196, #197 |
| Q4, Q10, Q15 (deletable households, cheaper export, races) | #209 |
| Q5, Q7, Q8 (errors people can read) | #206 |
| Q6 (paginated lists) | #198 |
| Q9 (the Claude plugin's models) | #208 |
| Q11 (tests that guard isolation) | #207 |
| Q12, Q14 (component sizes, shared helpers) | #211 |
| Q13 (dead keys and stale comments) | #210 |

## What's good

Worth keeping as it is:

- **Query counts don't grow with plants.** All 47 GET endpoints measured make the same number of
  queries for 2 plants as for 10: Today 11, the household report 11, the plant list 7.
  Recalculating many schedules reads their shared history in a few queries
  (`schedules.load_histories`), and the early warnings say "three queries, however many plants"
  in their docstring, and keep to it.
- **Dates are each plant's own.** Every "today" in the new code comes from `plant_today` or
  `site_today`; R2 is the one exception found, and it's older.
- **New lists follow the paging rule.** The only unpaginated lists are small and bounded
  (members, care types, sites); a schedule's history is capped at 20, and the timeline pages
  with a cursor.
- **Worked out, not stored.** Warnings, the going-away groups, the look back and the symptom
  guide are computed from the history when read, so they can't drift from it.
- **New features came with their tests,** including accessibility checks (axe) on new pages
  such as the sitter's page, the symptom guide and the look back.
- **The 1.0 review's tools stayed in CI:** knip, the unused translation keys check, and the
  isolation sweep that fails a new endpoint without an example.

## Fix plan

One pull request per package, each with the regression test named in its finding.

| # | Package | Findings | Files | How to test |
|---|---|---|---|---|
| 1 | **A quiet sensor stops deciding** | R1 (option A) | `sensors/services.py`, `sensors/tests/test_soil_factor.py`, `CHANGELOG.md` | The new test; with Home Assistant, unplug a soil sensor that says "moist" and check the plant is due by the normal prediction three hours later |
| 2 | **A cutting's day is the plant's** | R2 | `plants/services.py`, `plants/tests/test_api.py`, optionally `care/api.py`, `dataio/api.py`, `CHANGELOG.md` | The new test with a site in Auckland |
| 3 | **Smaller files** | R3 (option B), R4 | `care/api.py`, a new `care/schemas.py`; `PlantTimeline.tsx`, `LocationFormPage.tsx` | Both suites unchanged and passing; `make api-types` and `make stability-baseline` show no change |
