# Easy to start (2.5 Verbena): the plan

This plan is for the maintainer to decide on, as the [Uvularia plan](uvularia-plan-2026-12.md)
was for 2.4. The decisions were made when it was written, from a discussion after 2.4.1, and are
recorded [at the end](#decided). Nothing here changes the API, the plugin interface, the care
dataset or the export format, and an instance that's already set up keeps working without any
change to its `.env`.

## Why this, and why now

Next to the plant apps of large companies, Sunfleck's biggest gap isn't a feature: it's getting
started. A commercial app is installed from a store and ready in a minute. Sunfleck today needs
five steps and seven settings before it works on a phone:

1. Download `compose.yaml` and `env.example`.
2. Make a `SECRET_KEY` with `openssl`.
3. Write the same address three times: `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS` and
   `SUNFLECK_PUBLIC_URL`.
4. Choose a `TIME_ZONE`.
5. Start it, run `manage encryption_key`, paste the key into `.env`, and start it again.
6. And, to use it on a phone, put a reverse proxy with HTTPS in front of it, on your own.

Steps 2 to 5 can be done by Sunfleck. Step 6 is the real barrier, and it can be made much
smaller for the two common cases: a domain of your own, or only your own devices.

The goal for 2.5: **download one file, write your address once, `docker compose up -d`.**

What is **not** in 2.5, and why:

- **iOS and Android apps,** in a store or wrapping the web app: more than the maintainer wants
  to look after (store accounts, reviews, and a relay for push notifications). The web app,
  installed from the browser, stays the app.
- **Self-hosting app stores** (Unraid, CasaOS, Umbrel, TrueNAS and the like): later, one at a
  time, when someone asks. Each is a small template, but it needs updating with every release.
- **A Home Assistant add-on:** Sunfleck can't run under a sub-path (`/api/hassio_ingress/…`),
  which an add-on's page in Home Assistant needs. The app, its service worker and cookies would
  all have to learn it, and that touches everything.
- **Sample plants to try it with:** later, if the usability rounds show that people hesitate in
  an empty app.
- **Gentle milestones** ("a year with Fern", "your first cutting rooted"): the next release,
  [2.6](#after-25-gentle-milestones), with a plan of its own.

## What's there already

- **The encryption key is optional.** Without `SUNFLECK_ENCRYPTION_KEY`, stored secrets are
  encrypted with a key derived from `SECRET_KEY` (`core/crypto.py`), and a warning is logged.
  The derived key always decrypts too, so setting a key later keeps everything readable. So
  step 5 is only needed because the guide asks for it.
- **Each place has its own time zone,** taken from the browser when it's made
  (`frontend/src/features/places/timezones.ts`). `TIME_ZONE` is only used where there's no place: a plant without a
  location (`places/time.py`), a member's notification time zone before the household has a
  place (`notifications/services.py`), and the date in the export's and the care log's file
  names.
- **The Compose file** stops with a message when `SECRET_KEY` is empty
  (`${SECRET_KEY:?…}`), and needs a `.env` file to exist (`env_file: .env`).
- **The install guide** already has a line on Tailscale for home-only HTTPS
  (`tailscale serve --bg 8000`).

## 1. The secret key

| | What | Scope | Risk |
|---|---|---|---|
| A | As now: `SECRET_KEY` must be set | None | None, but it's the first thing that stops people |
| **B** | **Made on first start when it isn't set,** kept in the data volume (`/data/secret_key`, readable only by Sunfleck), and read from there afterwards. A key set in `.env` always wins | Settings, the Compose file, the guide, tests | Medium: see below |
| C | Made by an install script (`curl … \| sh`) that writes `.env` | A script to keep working on every system | Medium: many self-hosters, rightly, don't run scripts piped from the internet |

**The trade-off in B:** today a backup of the volume can't decrypt the stored secrets
(notification addresses with tokens, plugins' API keys), because the key is in `.env`, outside
the volume. With B, a volume backup holds the key next to what it protects. The export isn't
affected: it leaves secrets out.

So B goes with a middle path: the key is made automatically, and the install guide says plainly
that a volume backup then holds it, and how to keep them apart (copy the key into `.env` as
`SECRET_KEY` and delete the file; nothing else changes). The log says once, at start, where the
key came from. The encryption key needs nothing new: without `SUNFLECK_ENCRYPTION_KEY` it's
derived from the secret key, as now, and the guide moves "make an encryption key" from the
install steps to the section on keeping keys apart.

The web container makes the file. The worker starts only once the web container is healthy, so
the two never race; the file is created with "only if it doesn't exist", so a second start
reads it rather than replacing it. `manage` commands read the same file.

## 2. The address

| | What | Scope | Risk |
|---|---|---|---|
| A | As now: three settings | None | People get one wrong, and see "Bad Request (400)" or a failed sign-in |
| **B** | **`SUNFLECK_PUBLIC_URL` alone:** its host is added to `ALLOWED_HOSTS` and its origin to `CSRF_TRUSTED_ORIGINS` | Settings, `env.example`, the guide, tests | Low: the two settings stay, and add to it, for anyone who opens Sunfleck at more than one address |

`env.example` then has one line to fill in: `SUNFLECK_PUBLIC_URL`. Just trying it on the
computer it runs on, it can stay empty: `localhost` always works.

## 3. The time zone

| | What | Scope | Risk |
|---|---|---|---|
| A | Only the guide: say `TIME_ZONE` is optional, and what it's for | The guide | Low, but a plant without a location keeps the server's "today" (UTC unless set), which can be a day off in the evening |
| **B** | **Where there's no place, use the household's first place's time zone,** as notification preferences already do; the server's only when the household has no place at all. Then `TIME_ZONE` leaves the install steps | `places/time.py`, `plants/time.py`, the stale-schedule query, the file names, tests | Low: for a household whose places are in the server's time zone, nothing changes. For the others, plants without a location get the right day |

The schedules out of date at midnight are found per time zone
(`care/schedules.py`); plants without a location move from the server's zone to their
household's first place's zone, so that query needs a test of its own.

## 4. HTTPS

| | What | Scope | Risk |
|---|---|---|---|
| A | As now: the guide shows Caddy, Nginx and the like, set up on your own | None | It stays the step where people give up |
| **B** | **A second Compose file with HTTPS included,** `compose.https.yaml`: Sunfleck, its worker and Caddy, which gets certificates automatically. You give it your domain (`SUNFLECK_PUBLIC_URL`), and it sets `SUNFLECK_BEHIND_PROXY` itself. **And a short Tailscale section** for people without a domain, or who only want their own devices to reach it | One Compose file, the guide, a check in CI that the file is valid | Low. Caddy needs a domain pointing at the server and ports 80 and 443 open, so the Tailscale route stays for everyone else |
| C | Build HTTPS into the Sunfleck image | Certificates, renewal, ports in the app | High: duplicates a reverse proxy, and gets in the way of the many who have one already |

In B, Caddy is configured on its command line (`caddy reverse-proxy`), so there's no Caddyfile
to download. It sets `X-Forwarded-For` to the visitor's own address and has no upload limit,
which is what Sunfleck needs. Its certificates are kept in a volume of their own. Caddy is a
separate image under the Apache 2.0 licence, not a dependency of Sunfleck's code.

## The order of the PRs

Each is small, with its tests and its part of the install guide and changelog:

1. **The secret key** (decision 1).
2. **The address** (decision 2).
3. **The time zone** (decision 3).
4. **HTTPS:** `compose.https.yaml`, the Tailscale section, and the install guide rewritten
   around the new, shorter steps, with the old settings under "All settings" (decision 4).

Then the release, 2.5.0 Verbena.

## What would help decide what comes after

The [2026 self-host user survey](https://selfh.st/survey/2026-results/) asks people what they
run: their hardware and operating system, how they deploy, their reverse proxy and how they
reach their server from outside. Its figures would show which of the self-hosting app stores to
start with, and whether to say more in the guide about Nginx Proxy Manager, Traefik or
Cloudflare Tunnels. They weren't read for this plan: its figures load from a separate file that
couldn't be fetched from where this plan was written. None of decisions 1 to 4 depends on them.

## After 2.5: gentle milestones

For 2.6, with a plan of its own. A care app's usual rewards (streaks, daily points) would
teach the wrong lesson: the most common mistake is too much water, and good care is often to
wait. So no streaks, no points and no leaderboards. Instead, quiet milestones that celebrate
time and skill, built on the look back of [Sunflower](roadmap.md#sunflower-looking-back-released):
a year with a plant, a cutting that rooted, soil answers that now agree with the predictions.
Never a reason to do something a plant doesn't need.

## Decided

On 2026-12-03, the maintainer asked for 2.5 to go ahead with the recommendations, to be
reviewed in the PRs: **decisions 1 to 4 as recommended.**

- [1](#1-the-secret-key): **B,** made on first start and kept in the data volume, with the
  guide saying what that means for backups and how to keep the key apart.
- [2](#2-the-address): **B,** `SUNFLECK_PUBLIC_URL` alone.
- [3](#3-the-time-zone): **B,** the household's first place's time zone where there's no place.
- [4](#4-https): **B,** `compose.https.yaml` with Caddy, and a Tailscale section.

Also decided: no store apps; gentle milestones (no streaks or points) for 2.6; self-hosting app
stores and sample plants later, when there's a need; no Home Assistant add-on for now.

## Released

2.5 Verbena was released on 2026-12-03, with PRs 1 to 4 as planned (#382 to #385). What differs
from the plan, for later releases:

- **The example settings** got a PR of their own (#386): `env.example` lists every setting,
  with only `SUNFLECK_PUBLIC_URL` in use, and a test keeps it in step with the install guide's
  table and the settings Sunfleck reads.
- **The time zone** where there's no place is the instance's first place's, not each
  household's: the question "what day is it" is asked without a household in several places
  (the stale-schedule query, notifications, sitter links). For an instance with one household,
  the usual case, that's the same. It's remembered for a minute, and forgotten when a place
  changes.
- **A malformed `SUNFLECK_PUBLIC_URL`** is logged as a warning, and Sunfleck still starts,
  rather than refusing to: an install upgraded with an old, unused value keeps working.
- **HTTPS included** was checked with `docker compose config` in CI, not on a server with a
  real domain and certificate. Trying it once there is the first thing to do after release.
