# A second pass after 2.4: security and code

The [security review](security-review-2.4.md) and the [code review](code-review-2.4.md) after
2.4 Uvularia were done earlier today, and every finding in them is now fixed (#365 to #373).
No feature has been added since. So this pass doesn't read the same code again: it checks the
fixes, and goes where both reviews said they hadn't: a household with years of history, the
app running with its production settings, the line between Gardeners and Admins, the plugins
other than Home Assistant, and the frontend's tests. This is a report only: nothing was fixed.
Each finding is meant to become one fix, in the work packages at the end.

## Summary

**One finding is major (3): the export fails on SQLite once a household has logged more than
32,766 care events** (V1). SQLite is the default database, and the households that hit it are
the ones with the most history to lose. Nothing is lost or changed, but those households can't
back up or move their data, which Sunfleck promises they always can.

One finding is **minor (2)**: the plant list gets slower with every care event ever logged,
because of how it works out when each plant was last watered (V2). The other three are small
(1). **No security problem was found**: no request reached data it
shouldn't, and nothing is sent to an outside service that its documentation doesn't say.

| | |
|---|---|
| **Checked** | The fixes merged since the reviews; a household of 305 plants with three years of care (43,816 care events), on PostgreSQL 16 and SQLite; every endpoint called by a Gardener; the weather, Pl@ntNet and AI plugins; the app with `DEBUG` off; the frontend's test coverage |
| **At commit** | `aaa9e1d` (main, 2026-12-03; 2.4.0 plus the fixes from both reviews) |
| **How** | The large household was built from the demo household, with plants added through the services and care events in bulk. Every GET endpoint without an id, or with only a plant's, was timed and its queries counted, on both databases. Suspected bugs were tried with throwaway tests and scripts (not kept; each finding describes its test). The frontend's coverage was measured with `@vitest/coverage-v8`, installed for the run only |
| **Results of the checks** | Backend on SQLite: 1527 tests pass (1 skipped), 97% coverage. CI on `main`: all ten jobs pass, including the tests on PostgreSQL 17 and building and smoke-testing the image. `npm audit`: no vulnerabilities, development tools included. `pip-audit`: none in 274 locked packages. Frontend: 521 tests pass, 93.7% of lines and 84.9% of branches covered |

**Not covered:**
- The Docker image wasn't built here: the network this review ran in couldn't fetch its base
  image. CI builds it and checks that it starts, answers and reports its health on `main`.
  Its production settings were checked by running the app with them instead.
- A Raspberry Pi. The timings below are from a fast machine; a Pi is several times slower.
- Real outside services (Open-Meteo, Pl@ntNet, OpenAI, Anthropic, Home Assistant, Tailscale).
  The plugins were run against stand-ins.
- The frontend wasn't read page by page, or tried in a browser.

Severity uses the scale of [heuristic-review.md](heuristic-review.md): 4 critical, 3 major,
2 minor, 1 cosmetic or hardening.

## Findings

| ID | Title | Severity | Area | Where | Status |
|---|---|---|---|---|---|
| V1 | The export fails on SQLite after 32,766 care events | 3 | Export | `backend/sunfleck/dataio/exporter.py:271` | Confirmed |
| V2 | The plant list gets slower with every care event ever logged | 2 | Plants, performance | `backend/sunfleck/plants/api.py:550` | Confirmed |
| V3 | A hung AI service keeps people waiting over six minutes | 1 | AI plugins | `plugins/ai-anthropic/sunfleck_ai_anthropic/client.py:41` | Confirmed |
| V4 | Exports and the care log download have no limit per member | 1 | Limits | `backend/sunfleck/dataio/api.py:48`, `care/api.py:449` | Confirmed (by timing) |
| V5 | Most of the symptom guide's facts have no frontend test | 1 | Frontend tests | `frontend/src/features/symptoms/signalText.ts` | Confirmed |

---

### V1. The export fails on SQLite after 32,766 care events (3)

**What's wrong.** The export reads everything of each plant in one query per kind, not per
plant (since the 1.0 review's Q10). One of those queries reads each care event's sensor
readings, with the ids of **every** care event in the household in one `IN (...)` list.
SQLite allows at most 32,766 values in a query. Past that, the query fails with "too many SQL
variables", the export answers 500, and nothing is downloaded. PostgreSQL has no such limit.

**Tried.** On SQLite, the large household (43,816 care events): **Export** answers 500. Then,
deleting care events until 32,766 were left, the export worked; with one more, 32,767, it
failed again. The other prefetches in the export list plant, schedule, conversation or sensor
ids, which no household comes near 32,766 of. The import writes in batches (Django's
`bulk_create` splits them for SQLite), so a large export imports.

**Why it matters.** Users own their data: everything is exportable. 32,766 care events is a
lot, but not rare for someone keen: 100 plants watered weekly and fed monthly reach it in about
five years, sooner with a garden. Those are the households with the most to lose, they find out
only when they try to back up or move, and the error doesn't say why.

**Fix.**

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | Read the household's readings in one query of their own (`CareReading.objects.filter(event__plant__household=household)`), grouped by event in Python, instead of the nested prefetch | About 15 lines in `exporter.py`, a regression test with 32,767 care events on SQLite (`bulk_create` makes them in about a second) | Low: the same data, read differently; the existing export tests check what's written |
| B | Export plants in batches of a few hundred, each with its own prefetches | More: `build` changes shape | Bounds every list and the memory used, for households far larger than any today; more to get wrong |
| C | Document the limit and suggest PostgreSQL for large households | `docs/install.md` | Leaves the bug: SQLite is the default, and people find out too late |

**Recommended: A.** It removes the only list that can grow that long. B can come later if
memory ever becomes the limit.

### V2. The plant list gets slower with every care event ever logged (2)

**What's wrong.** To show when each plant was last watered and whether it has a care routine,
the plant list joins every plant to all its care events **and** all its schedules, and groups
the result by every column of the plant, its place, species, care profile and cover photo. With
two schedules per plant, that's about twice as many rows as care events, grouped before the
page is cut. So it costs the same for a page of 24 plants as for 100, and grows with the
household's whole history.

**Tried.** On the large household, `GET /api/v1/plants?limit=24`:

| | Today's query | With subqueries (option A) |
|---|---|---|
| PostgreSQL 16 | 202 ms | 9 ms |
| SQLite | 571 ms | 5 ms |

Both versions gave the same "last watered" and number of schedules for all 305 plants.

**Why it matters.** The plant list is one of the most used pages. On a Raspberry Pi, several
times slower than the machine above, a household with a few years of history waits seconds for
it, and every year makes it slower.

**Fix.**

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | Work out both with subqueries (the latest watering per plant, the number of schedules per plant), which use the existing index on care events by plant and time | `_plants` in `plants/api.py`, a few lines; the query-count test stays as it is | Low: the same answers, checked above; the plant page uses the same function |
| B | Store when each plant was last watered on the plant, updated when care is logged, changed or deleted | A field, a migration, export and import, every place care changes | Fast reads, but one more thing that can drift from the care log |

**Recommended: A.**

### V3. A hung AI service keeps people waiting over six minutes (1)

**What's wrong.** Asking the AI (a question, **Diagnose from a photo**, a suggested care
profile) waits for the answer inside the web request. The Claude plugin waits up to 120 seconds
for an answer and, through its client, tries twice more after a timeout: more than six minutes
in all. (The OpenAI-compatible plugin asks a second time only after a quick refusal, so it
stays near 120 seconds.)

**Tried.** The Anthropic client the plugin uses, with the plugin's settings scaled down
(a 0.5 second timeout, two retries), against a local server that never answers: it gave up
after three attempts and 2.8 seconds. At 120 seconds, that's more than 360.

The web server doesn't cut this short. Each of its 2 workers answers in 4 threads
(`WEB_THREADS`), and with threads Gunicorn's `--timeout` (250 s) restarts only a worker that
stops answering altogether, not a slow request: a Gunicorn worker with a 3-second timeout
answered a request that took 6 seconds. (A first version of this report said the request was
cut off at 250 seconds. It isn't.)

**Why it matters.** When the AI service hangs, which happens, the person watches a spinner for
more than six minutes before the plugin's own message ("couldn't be reached"), unless their
browser or proxy gives up first, with a less helpful error. One of the 8 request threads waits
with them. Nothing is lost.

**Fix.**

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | One retry at most, with a timeout of 110 seconds: the longest wait goes from over 6 minutes to under 4, and a brief error is still tried again once | Two constants in `sunfleck_ai_anthropic/client.py`, a test of the longest wait | Low: an answer that takes 110 to 120 seconds now fails, with the plugin's own message |
| B | Ask the AI in the worker (Huey), and have the page wait for the answer | A task, an endpoint to poll, frontend changes | No web request waits; much more work and new states to test |
| C | Leave it | None | Rare, and nothing is lost |

**Recommended: A.** B is worth it if AI use grows.

### V4. Exports and the care log download have no limit per member (1)

The export (Admins) and the care log CSV (any member) are the two heaviest requests: 4.1 and
2.7 seconds for the large household on PostgreSQL, and the CSV 2.1 seconds on SQLite. Unlike
the AI, identification and channel tests, they aren't limited per member and minute
(`core/limits.py`). With 2 web workers of 4 threads each, a script signed in as any member
could keep them all busy. Members are trusted, so it's hardening.

**Fix:** a limit per member, say 5 a minute, with `limits.per_member`, as for the others.

### V5. Most of the symptom guide's facts have no frontend test (1)

`signalText.ts` turns each fact behind a cause into a sentence ("2 of the last 3 soil answers
were still wet"). Only 52% of it runs in a test: the facts about watering timing, the air,
the temperature (inside and outside), feeding and the resting season don't. Each was compared
with the details the backend sends (`care/symptoms.py`), and they all match today. But this is
the page where people decide how much to trust what Sunfleck says, and a renamed key would show
an empty place or "NaN" without failing a test.

**Fix:** a table test with one example of each signal and the sentence it should give.

## The checks that found nothing

- **The fixes hold.** The quiet soil sensor fix (#370) can't loop: a schedule it marks out of
  date is recalculated, plants nobody looks after included, so its stale "soil moist" goes.
  The others were each a few lines with their regression tests.
- **Gardeners and Admins.** All 150 endpoints, called by a Gardener: refused (403) exactly for
  the household's settings, members, invitations, sitter links, plugins, export and import, as
  the [user guide](user-guide.md) says. The isolation sweep already does the same for Viewers.
- **What leaves the server.**
  - **Photos for Pl@ntNet and the AI** are sent without metadata. That was tried with a photo
    holding a GPS position in both its EXIF and its XMP: neither survived.
  - **The weather plugin** sends the site's position rounded to about 1 km, and logs only the
    site's id.
  - **The AI** is told no member's name and no address. Plant and care notes are sent, as the
    AI plugins' READMEs say.
  - **Pl@ntNet's key** is in the address, as its API requires. The errors that are logged don't
    include that address.
- **The app with its production settings** (`DEBUG` off): every answer has a content security
  policy, `X-Frame-Options: DENY`, `nosniff`, a referrer policy and `Cross-Origin-Opener-Policy`.
  With `SUNFLECK_BEHIND_PROXY=true`, which the install guide sets for a reverse proxy and for
  Tailscale, cookies are HTTPS-only and HSTS is sent. `manage.py check --deploy` warns only
  about HTTPS settings, which depend on that proxy.
- **Query counts** on the large household are the same as with 2 plants (for example Today 14,
  Going away 8), on both databases. Apart from V1 and V2, every endpoint answered within
  0.3 seconds, except the export and the care log (V4).
- **Dependencies:** no known vulnerabilities (above).

## Fix plan

One pull request per package, each with the regression test named in its finding.

| # | Package | Findings | Files | How to test |
|---|---|---|---|---|
| 1 | **A large household can export** | V1 (option A) | `dataio/exporter.py`, `dataio/tests/`, `CHANGELOG.md` | The new test with 32,767 care events on SQLite |
| 2 | **A quick plant list** | V2 (option A) | `plants/api.py`, `plants/tests/`, `CHANGELOG.md` | The existing tests and query counts; a test that "last watered" ignores skipped care and care that isn't watering |
| 3 | **The AI answers or says why, sooner** | V3 (option A) | `plugins/ai-anthropic/` and its tests, `CHANGELOG.md` | A test of the longest wait |
| 4 | **Limits and tests** | V4, V5 | `core/limits.py`, `dataio/api.py`, `care/api.py`, `signalText.test.ts` | The new tests |
