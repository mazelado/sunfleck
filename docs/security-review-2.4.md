# Security review for 2.4

A second security review, after 2.4 Uvularia. The [1.0 review](security-review-1.0.md) was done
at 0.9; since then, eleven minor releases added plant sitter links (a way in with only a token),
sensors and a Home Assistant plugin that holds a powerful token, Spanish, the care log as CSV,
many new endpoints, and import and export for every new model. This is a report only: nothing
was fixed. Each finding is meant to become one fix, in the work packages at the end.

## Summary

**No critical (4) or major (3) problem was found.** No request by a member of one household
reached another household's data, and no sitter link reached anything beyond its own
household's care for today and tomorrow. **All 14 findings of the 1.0 review are fixed** (PRs
#191 to #205). One finding is **minor (2)**: after the Home Assistant address is changed, the
new access token can be sent to the old address (T1). The other three are hardening (1).

| | |
|---|---|
| **Reviewed** | What changed since the 1.0 review (220 commits, `1ceaee8..250b30c`): the new `sitters/` and `sensors/` apps, the Home Assistant plugin (`plugins/homeassistant/`), the care-status sharing hook (`care/sharing.py`), the care log CSV (`care/care_log.py`), the import changes (`dataio/importer.py`), request limits (`core/limits.py`), the frontend's handling of untrusted data, the Docker entry point, and the fixes for the 1.0 findings |
| **At commit** | `250b30c` (main, 2026-12-03; version 2.4.0) |
| **How** | The modules above read in full; the large new read-only endpoints (reports, a plant's year, the symptom guide, warnings) checked for scoping by their household filters and by the isolation sweep (`core/tests/test_isolation.py`), which calls every API path that takes an id with another household's ids. Each suspicion was tried with a throwaway test or script against the real code (not kept; each finding describes it). `pip-audit` on the exported `uv.lock` and `npm audit` were run. The backend suite passed (1518 tests) |
| **Dependencies** | `pip-audit`: no known vulnerabilities in 96 locked packages. `npm audit`: none in production dependencies; two in development tools only (T4) |

**Not covered:**
- PostgreSQL: everything ran on SQLite.
- The built Docker image wasn't built or run; the Dockerfile and entry point were read.
- A real Home Assistant, and the other outside services, weren't called. The plugins were
  exercised with their network functions replaced.
- The frontend was checked for injection, storage and outside links, not page by page.
- Each new endpoint wasn't read line by line: the read-only ones rely on the isolation sweep
  and their household filters. Denial of service from heavy reports was reasoned about, not
  load-tested.

Severity uses the scale of [heuristic-review.md](heuristic-review.md): 4 critical, 3 major,
2 minor, 1 cosmetic or hardening.

## Findings

| ID | Title | Severity | Area | Where | Status |
|---|---|---|---|---|---|
| T1 | After the Home Assistant address changes, the new token can go to the old address | 2 | Plugins | `plugins/homeassistant/sunfleck_homeassistant/sharing.py:87` | Confirmed |
| T2 | A sitter link with a blank name can take back care it didn't log | 1 | Sitters | `backend/sunfleck/sitters/services.py:59`, `sitters/selectors.py:106` | Confirmed |
| T3 | With the access log on, sitter and calendar tokens are written to it | 1 | Logging, deployment | `docker/entrypoint.sh:35`, `docs/install.md:273` | Confirmed (by reading) |
| T4 | Two advisories in development tools (cross-spawn, terser) | 1 | Dependencies | `frontend/package-lock.json` | Confirmed |

---

### T1. After the Home Assistant address changes, the new token can go to the old address (2)

**What's wrong.** When sharing plants' watering is on, `sharing.share` remembers, in the
worker's memory, which server each plant's state was last sent to (`Sent.base_url`). A plant
that's no longer in the list (removed, died, its schedule turned off) is marked unavailable on
*that* server, but with the token from the *current* settings
(`client.set_state(last.base_url, token, ...)`, line 87). So if an Admin moves Sunfleck to a
new Home Assistant, and enters its token (the settings ask for it again: `bound_to`), any plant
that left the list since the last run is marked unavailable on the old address with the new
token.

**Tried.** With `client.post` replaced: share plants 1 and 2 to `http://old-ha:8123` with token
`OLD`, then share only plant 1 to `http://new-ha:8123` with token `NEW`. The second run sends
`NEW` to `http://old-ha:8123/api/states/binary_sensor.sunfleck_plant_2_needs_water`.

**Why it matters.** A Home Assistant long-lived token can control everything in the house that
Home Assistant controls (locks, alarms, cameras). The plugin promises that the token is "only
ever sent to the server it was saved with", and this breaks that promise. It needs a change of
address and a plant leaving the list before the next run, which is unlikely, but a home
network's old address is often given to another device later (DHCP), and a server someone moved
away from is often one they no longer trust.

**Fix.** Mark plants unavailable only on the current server: when `last.base_url` isn't the
current `base_url`, forget the entry without sending anything (the old server isn't Sunfleck's
to tidy any more). A regression test: the probe above, asserting nothing goes to the old
address.

### T2. A sitter link with a blank name can take back care it didn't log (1)

**What's wrong.** `SitterLinkIn.sitter_name` needs at least one character, but
`services.create_link` strips it, so a name of spaces makes a link named `""`. A sitter can
take back care for ten minutes, and `selectors.undoable_event` finds it by household, no member
(`performed_by=None`) and the *sitter's name*, not by the link. Care with no member and an empty
sitter name is care logged by a member who has since been removed (their events are kept, with
`performed_by` set to null). So a blank-named link can delete that care, if it was logged in the
last ten minutes. A second link with the same name as the first can also take back the first
one's care.

**Tried.** As an Admin, make a link named `"   "` (201, `sitter_name: ""`); make a care event
with no member; `DELETE /api/v1/sit/{token}/care/{id}` answers 204 and the event is gone.

**Why it matters.** Little: only an Admin can make a link, and the window is ten minutes. But it
also means care logged through a blank link shows no name anywhere (the CSV's "Who" is empty),
and the undo rule depends on names being unique, which nothing enforces.

**Fix.** Validate the stripped name (a `str_strip_whitespace` schema setting, or a check in the
service that raises a `SittersError`), and record which link logged the care (a nullable
`sitter_link` on `CareEvent`, set null when the link ends) so undo matches by link, not by name.
The second part needs a migration and an export field, so it could wait; the first is a
one-line fix.

### T3. With the access log on, sitter and calendar tokens are written to it (1)

**What's wrong.** A sitter link (`/sit/<token>`, and its API under `/api/v1/sit/<token>/`) and
the calendar feed (`/api/v1/calendar/<token>.ics`) carry their token in the path, by design: they
work without an account. `SUNFLECK_ACCESS_LOG=true` makes Gunicorn log every request's path, so
whoever can read the logs can use those links for as long as they work. The same is true of the
reverse proxy's own access log, which Sunfleck doesn't control.

**Why it matters.** Logs are often kept longer, and read by more people or tools, than the
database. It's off by default, and a sitter link ends within 60 days.

**Fix.** Say so in `docs/install.md` beside `SUNFLECK_ACCESS_LOG` and in the reverse-proxy
examples. Optionally, a Gunicorn `access_log_format` or logger filter that replaces the token
part of those two paths with `…`.

### T4. Two advisories in development tools (1)

`npm audit` reports `cross-spawn` 7.0.6 (GHSA-ghv9-86vm-4v8m, critical: command injection when
spawning batch files on Windows) and `terser` 5.51.2 (GHSA-6jpm-p5cq-9q44, moderate: source
maps can leak the input's sources). Both are development dependencies only (`npm audit
--omit=dev` finds nothing), so nothing in the Docker image is affected; the first only on
Windows, the second only where a build writes source maps. `npm audit fix` updates both within
their ranges; Dependabot would too.

## The 1.0 findings

Each was fixed in its own pull request. The fixes were not re-tested one by one here (their
regression tests are in the suite, which passes); T1 is the one path found that slips past a
fix (S8's).

| ID | Fixed in | The fix, in its PR's words |
|---|---|---|
| S1, S13 | #191 | Protect the instance's superuser from other Admins |
| S2 | #192 | Push devices can't reach or reveal other servers |
| S3 | #193 | Plugin API routes need sign-in and a CSRF token by default |
| S4 | #199 | Limits on failed sign-ins hold across workers and proxies |
| S5 | #200 | Only the first plugin that answers is asked for AI, identification and frost |
| S6 | #201 | Imported photos are stored as uploads are, without metadata |
| S7, S12 | #202, #203 | Limits on request size and repeated work; HSTS; health hides the version. Web workers answer several requests at once |
| S8, S9 | #204 | A stored key goes only where it was saved for; http-only AI addresses |
| S10, S11, S12, S14 | #205 | Less surface, no sign-in links in the logs, one setup at a time, pinned images |

## What's good

Worth keeping exactly as it is while fixing the above:

- **Sitter links are done like invitations:** 256-bit tokens shown once and stored only as
  SHA-256 hashes, open only from their first day to their last in the household's time zone,
  at most 60 days, ended at once by deleting them. Their API has no session, is limited per
  link, and answers only today's and tomorrow's care, cover photos of plants looked after, and
  the sitter's own undo for ten minutes. Their tests check that a link reaches nothing of
  another household and opens no other endpoint.
- **The isolation sweep still covers every endpoint,** and fails a new endpoint with a body
  that has no example. The public paths are listed by name, each tested on its own.
- **The Home Assistant plugin** sends its token with `add_unredirected_header` (so a redirect
  doesn't carry it elsewhere), refuses anything but `http(s)`, quotes entity ids in paths,
  doesn't show answer bodies in its errors, and binds the token to the address.
- **Sensors** can only be chosen from the plugin's own list for the household, and are read
  only for households where the plugin is on.
- **The care log CSV** writes cells that could run as a formula with a `'` in front, and
  streams rather than loading the log into memory.
- **Import** checks every new model (fertilizers, sowings, sensors, readings, warnings put
  aside) with the model's own validation and the services' rules, in the same single
  transaction.
- **The frontend** still has no `dangerouslySetInnerHTML`, keeps only open/closed flags in
  storage, and opens outside links with `rel="noreferrer"`.

## Fix plan

One pull request per package, each with the regression tests named in its finding.

| # | Package | Findings | Files | How to test |
|---|---|---|---|---|
| 1 | **The Home Assistant token stays with its server** (candidate for a 2.4.1) | T1 | `plugins/homeassistant/sunfleck_homeassistant/sharing.py`, its tests, `CHANGELOG.md` | The new test; by hand, change the address with sharing on and check the old server gets nothing |
| 2 | **Sitter names that mean something** | T2 | `sitters/services.py` or `sitters/api.py`; later `care/models.py`, `sitters/selectors.py`, `dataio/` | The new tests; make a link named with spaces and see it refused |
| 3 | **Tokens out of the logs** | T3 | `docs/install.md`, optionally `docker/entrypoint.sh` | With the access log on, open a sitter link and read the log |
| 4 | **Development tools up to date** | T4 | `frontend/package-lock.json` (minimal edit, see `CLAUDE.md`) | `npm audit`, `npm ci --dry-run`, `make test-frontend`, `make e2e` |

## How it was tested

- The backend suite on SQLite: 1518 passed, 1 skipped, coverage 97%.
- Throwaway tests for T1 and T2, as described in each finding (not kept).
- `pip-audit` and `npm audit`, as above.
- Not run: the frontend tests, `make e2e`, PostgreSQL, the Docker image.
