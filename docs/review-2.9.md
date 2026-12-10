# Review after 2.9: bugs, security and code

A third review, after the [2.4 reviews](code-review-2.4.md) and their
[second pass](review-2.4-second-pass.md). Since then, 235 commits added the 2.5 to 2.8
releases (flowering, milestones, the compass, a secret key made on first start, the default time
zone from the first place, care logged offline and sent later, the Not sent list) and the 2.9
Zinnia work (findings, Worth a look, how Sunfleck learns, I tried this, the digest line). The
2.9 code was read most closely, as it's the newest. This is a report only: nothing was fixed.
Each finding is meant to become one fix, in the work packages at the end.

## Summary

**No security problem was found, and nothing loses or corrupts data (no 4), or is a major bug
(no 3).** No request reached another household's data, the new endpoints check roles, and no
page's queries grow with the number of plants.

Two findings are **minor (2)**:

- Behind a reverse proxy, which the install guide recommends, care logged while Sunfleck
  restarts isn't kept to send later (R1). The offline work of 2.8 only covers "no answer at
  all", but a proxy answers 502 instead.
- A plant without a location uses the time zone of the first place on the server, which can be
  another household's (R2).

The other six are small (1): three about how "I tried this" reads (R3 to R5), one about finding
responses growing without a limit (R6), one about the secret key on some USB drives (R7), and
files at their size limit (R8).

| | |
|---|---|
| **Reviewed** | What changed since the second pass (`aaa9e1d..3b31286`). Read in full: `care/findings.py`, `care/tried.py`, the new endpoints in `care/api.py`, `care/selectors.interval_changes`, `notifications/digest.py`, the `dataio` changes, `care/services.log_care` (the app's ids for care), `config/secret_key.py`, `config/env.py`, `places/time.py`, and on the frontend `api/careQueue.ts`, `api/keptCare.ts`, `api/savedCache.ts`, `api/client.ts`, `api/accounts.ts` (sign-in and sign-out) and `features/findings/` |
| **At commit** | `3b31286` (main, 2026-12-10; 2.9.0.dev0 with all of Zinnia) |
| **How** | Each suspicion was tried against the real code with a throwaway test (not kept; each finding describes it). Query counts: every new GET endpoint called with 2 and with 10 plants, each with two schedules, four waterings and a finding response, under `CaptureQueriesContext`. Frontend file sizes counted without blank lines and comments, as ESLint's `max-lines` roughly does |
| **Results of the checks** | `make lint`: clean. Backend: 1672 tests pass (1 skipped), 97.4% coverage. Frontend: 639 tests pass. `pip-audit`: no known vulnerabilities in 96 locked packages. `npm audit`: none |
| **Query counts** | The same with 2 and with 10 plants: `GET /milestones` 7, `/household/worth-a-look` 8, a plant's `findings` 24, `flowerings` 5, `milestones` 7, a schedule's `learning` 5 |

**Not covered:**
- PostgreSQL: everything ran on SQLite.
- `make e2e`, a real reverse proxy, a real phone going offline, and a real digest sent through
  a real channel. R1 was shown with a fake 502 in the frontend's tests.
- The Docker image wasn't built.
- Flowering, milestones and the compass (2.5 to 2.7) were checked through the isolation sweep,
  their roles and their query counts, not read line by line.
- The care dataset's contents, and the prediction engine's numbers.

Severity uses the scale of [heuristic-review.md](heuristic-review.md): 4 critical, 3 major,
2 minor, 1 cosmetic or hardening.

## Findings

| ID | Title | Severity | Area | Where | Status |
|---|---|---|---|---|---|
| R1 | Behind a reverse proxy, care logged while Sunfleck restarts isn't kept | 2 | Offline care | `frontend/src/api/client.ts:36` | Confirmed |
| R2 | A plant without a location takes another household's time zone | 2 | Dates | `backend/sunfleck/plants/time.py:14` | Confirmed |
| R3 | A repotting that fixed a finding leaves no trace | 1 | Findings | `backend/sunfleck/care/tried.py:101` | Confirmed |
| R4 | "No longer showing" also when a finding can't be worked out any more | 1 | Findings | `backend/sunfleck/care/tried.py:94` | Confirmed |
| R5 | A soil answer given earlier the same day counts as "since" | 1 | Findings | `backend/sunfleck/care/tried.py:161` | Confirmed |
| R6 | Finding responses have no limit, and every read loads all of them | 1 | Findings | `backend/sunfleck/care/tried.py:78`, `:109` | Confirmed |
| R7 | The secret key can't be made on a drive without hard links | 1 | Install | `backend/sunfleck/config/secret_key.py:58` | Confirmed by reading |
| R8 | Two frontend files are at the 300-line limit | 1 | Frontend structure | `frontend/src/api/plants.ts`, `features/layout/AppLayout.tsx` | Confirmed |

---

### R1. Behind a reverse proxy, care logged while Sunfleck restarts isn't kept (2)

**What's wrong.** Since 2.8, care logged while Sunfleck can't be reached is kept on the phone
and sent later. "Can't be reached" means the request got **no answer at all**:
`fetchSunfleck` calls `noteReachable(true)` for any response (`client.ts:36`), and the care
queue only retries an `unreachable` error (`careQueue.ts:58`). The install guide recommends
running Sunfleck behind Caddy, or behind your own reverse proxy. While Sunfleck restarts (an
update, a crash, the Pi rebooting its container), the proxy is still up and answers
**502 Bad Gateway**. That's an answer, so:

- Care logged then fails at once with "Something went wrong. Please try again." It isn't kept,
  and the Done button comes back.
- Care already kept on the phone and sent at that moment is moved to **Not sent**, as if
  Sunfleck had refused it.

Nothing is lost silently: the person sees an error, or the Not sent list. But the case 2.8 was
built for doesn't work in the setup most people are told to use.

**How it was shown.** A throwaway test in `features/today/today.test.tsx`, a copy of "keeps care
done while Sunfleck can't be reached", with the care endpoint answering
`502 text/html "<html>502 Bad Gateway</html>"`. After tapping Done: not kept, the Done button
back, and an alert "Something went wrong. Please try again."

**Root cause.** "Reachable" is decided by the transport (did a response arrive?), not by who
answered. A gateway error comes from the proxy, not from Sunfleck.

| | Fix | Scope | Risk |
|---|---|---|---|
| **A** | In `fetchSunfleck`, treat a 502, 503 or 504 that isn't one of Sunfleck's own JSON errors as no answer: note it as unreachable and throw `unreachable` | `client.ts` and its tests; every page then says "Sunfleck can't be reached" during a restart, which is true | Low. Sunfleck doesn't send gateway errors itself; the JSON check keeps any it might send in future |
| B | Retry care on any 5xx as well, with a back-off, keeping it paused | `careQueue.ts` only | A real server error (a bug) would be retried for ever instead of being shown; needs a cap, and pages still say "Something went wrong" during a restart |

**Recommended: A.** It fixes the cause in one place, for care and for every page.

---

### R2. A plant without a location takes another household's time zone (2)

**What's wrong.** Since 2.5, when `TIME_ZONE` isn't set, the time zone for a plant without a
location is "the default zone": the time zone of the **first place on the server**
(`places/time.default_zone_name`). On a server with more than one household, that can be
another household's place. Sitter links and the notification preferences already use the
household's own first place (`sitters/services.household_zone`), so the two disagree.
"Today" for that plant can be a day off near midnight: when it's due, overdue, the start of
its follow-up after "I tried this".

**How it was shown.** A throwaway test: another household's place in Pacific/Auckland made
first, then this household's place in America/Los_Angeles, and a plant of this household
without a location. At 13:00 UTC, `plant_today` said April 16 (Auckland), while
`household_zone` said America/Los_Angeles, where it was still April 15.

Most servers have one household, so most people won't meet this.

**Root cause.** `plant_zone` falls back to a server-wide default, not to the plant's household.

| | Fix | Scope | Risk |
|---|---|---|---|
| **A** | Without a location, use the household's own zone (its first place's), then the default | `plants/time.py`, and `care/schedules.out_of_date`, which groups plants without a location under the default zone and would group them by household instead | Medium: `out_of_date` runs every few minutes for every schedule; needs a test of both households' midnights |
| B | Use the first place only on a server with one household; with more, `TIME_ZONE` (UTC when unset) | `places/time.py` only | Low, but a second household's plants without a location are then in UTC, still not theirs |

**Recommended: A**, so a plant's day is always its own household's.

---

### R3. A repotting that fixed a finding leaves no trace (1)

**What's wrong.** A repotting counts as trying "Keeps drying out" (and "Timing can't fix this"
when too dry), and the card then shows the soil answers before and since. But only while the
finding is still true. If the repotting worked, the finding just disappears. After an explicit
**I tried this**, it would stay as "No longer showing", with the answers. So the outcome
people most want to see, "the new pot helped", is the one that isn't shown.

**How it was shown.** A throwaway test: three "too dry" answers, a repotting 25 days ago, then
three "just right" answers. `plant_findings` returned nothing.

**Root cause.** In `tried.responses`, a repotting is only matched against findings true now
(`for code, answer in found.items()`). Explicit responses are matched against every code, so
they can become "no longer".

| | Fix | Scope | Risk |
|---|---|---|---|
| **A** | Also show a repotting as "no longer" for "Keeps drying out" when the answers before it would have shown that finding (the last 3 before it all too dry) | `tried.py`, a few lines and a test | Low. Worked out when read, as now |
| B | When a repotting is logged, store a "tried" response for each pot finding shown then | `care/services.log_care`, a new step in logging care | Care logging gets a side effect; imports would need it too |

**Recommended: A.**

---

### R4. "No longer showing" also when a finding can't be worked out any more (1)

**What's wrong.** A finding tried in the last 60 days that's no longer true is shown as
"No longer showing: …", in the colour used for good news. "No longer true" also includes
"can't be worked out any more": the schedule it's about was removed, or the plant lost its care
profile. Then it reads as success when nothing was measured.

**How it was shown.** A throwaway test: "Not fed lately" tried 5 days ago, then the fertilizing
schedule deleted. `plant_findings` returned `not_fed` with `still_true=False`.

**Root cause.** `tried.responses` only knows which codes are true now
(`tried if code in found else no_longer`, line 94), not which could have been.

| | Fix | Scope | Risk |
|---|---|---|---|
| **A** | Pass `plant_findings`'s knowledge of which codes it could check (a watering schedule, a fertilizing schedule, a care profile) and leave out the others | `findings.py` and `tried.py`, a test | Low |
| B | Show "no longer showing" in a neutral colour, worded without implying success | Frontend words only | Leaves the misleading case in the API |

**Recommended: A.**

---

### R5. A soil answer given earlier the same day counts as "since" (1)

**What's wrong.** A response only has a day (`on`), so "since" starts at midnight
(`tried.py:161`). Someone who waters in the morning (answer "too dry") and taps **I tried this**
in the evening sees that morning's answer as the first one "since".

**How it was shown.** A throwaway test: an answer at 10:00, then a response the same day.
`since` counted one "too dry".

**Root cause.** The day is stored, not the moment, though `created_at` is.

| | Fix | Scope | Risk |
|---|---|---|---|
| **A** | Start "since" at `created_at` when it's on the response's day, otherwise at the start of `on` (for imported responses, whose `created_at` is the import) | `tried.py`, one helper and a test | Low |
| B | Leave it, and say in the user guide that "since" counts from the start of that day | Docs | The first comparison can be skewed |

**Recommended: A.**

---

### R6. Finding responses have no limit, and every read loads all of them (1)

**What's wrong.** Every response is kept (on purpose: it's history, and exported), and nothing
limits how many a Gardener can make. Each plant page loads all of its plant's responses
(`tried.py:78`). Worth a look and, on the first of the month, each Gardener's digest load
**all of the household's** (`tried.py:109`), notes included, to find the latest per code.

**How it was shown.** A throwaway test made 5,000 responses with 2,000-character notes for one
plant: all are accepted and stored. In normal use there are a few a year, so this is hardening.

**Root cause.** The latest response per code is found in Python, from every row.

| | Fix | Scope | Risk |
|---|---|---|---|
| **A** | Ask the database for the latest response per plant and code only (a `Subquery` on the existing `finding_response_latest` index), without the note where it isn't shown | `tried.py`, two queries, a query-count test | Low |
| B | Also limit responding per member and minute (`core.limits.per_member`), as for downloads | `care/api.py`, one line | Low; on its own it doesn't help a household with years of history |

**Recommended: A**, and B as a one-line addition.

---

### R7. The secret key can't be made on a drive without hard links (1)

**What's wrong.** Since 2.5, without `SECRET_KEY` Sunfleck makes a key on its first start. It
writes a draft file and links it into place with `os.link`, catching only
`FileExistsError` (`secret_key.py:58`). On a filesystem without hard links (exFAT or FAT32,
common on USB drives plugged into a Raspberry Pi, and some network shares), `os.link` raises
another `OSError`, and Sunfleck doesn't start. Setting `SECRET_KEY` avoids it, but the error
doesn't say so.

**How it was found.** By reading; not tried on such a drive.

| | Fix | Scope | Risk |
|---|---|---|---|
| **A** | On another `OSError`, fall back to creating the file with `O_CREAT \| O_EXCL` (still never replacing a key) and writing it; a reader that finds it empty waits a moment and reads again | `secret_key.py`, a test that makes `os.link` fail | Low |
| B | Catch it and fail with a clear message: "set SECRET_KEY, or put the data folder on a drive that supports links" | A few lines | Low, but installing on such a drive still needs a step by hand |

**Recommended: A.**

---

### R8. Two frontend files are at the 300-line limit (1)

**What's wrong.** `src/api/plants.ts` is at 300 lines of code, the ESLint `max-lines` limit, and
`src/features/layout/AppLayout.tsx` is at about 292. The next change to either fails `make lint`,
in a PR about something else.

| | Fix | Scope | Risk |
|---|---|---|---|
| **A** | Move a group of hooks out of `api/plants.ts` (e.g. photos, or the list queries, as `api/flowering.ts` was), and the offline banner wiring out of `AppLayout.tsx` | Two moves, imports updated | Low: tests cover both |
| B | Leave them until a change needs the room | None now | The split then lands in an unrelated PR |

**Recommended: A.**

---

## Checked and fine

- **Isolation and roles.** The new endpoints are in the isolation sweep, refuse another
  household's ids with 404, and check roles: findings, responding and Worth a look need a
  Gardener; learning, flowering and milestones can be read by anyone in the household.
- **The app's ids for care (2.8).** Sending care again with the same id returns what was logged,
  only for the same plant; the ids are random, so they can't be used to reach other care. Two
  requests at once are caught by the unique constraint.
- **The saved cache (2.8).** Only kept while someone is signed in, deleted at sign-out, and not
  written again once the session has ended. Kept care is stored per person and only sent as them.
- **The secret key file** is made with mode 0600, and never replaced.
- **The public address** is checked before it's added to `ALLOWED_HOSTS` and
  `CSRF_TRUSTED_ORIGINS`.
- **Findings agree with the symptom guide.** Worth a look's "not fed" and light rules use the
  same functions as the plant page, and both treat a resting season the same way.
- **Notes are shown as text**, never as HTML.

## Work packages

| Package | Findings | Size |
|---|---|---|
| 1. Gateway errors count as "can't be reached" | R1 | S |
| 2. A plant's day is its household's | R2 | M |
| 3. I tried this, read right: repotting that worked, what can't be checked, the same day | R3, R4, R5 | S |
| 4. Finding responses, the latest only | R6 | S |
| 5. The secret key on any drive | R7 | S |
| 6. Room under the size limit | R8 | S |
