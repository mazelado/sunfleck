# Care without a connection (2.8 Yucca): the plan

This plan is for the maintainer to decide on, as the [Xerochrysum plan](xerochrysum-plan-2026-12.md)
is for 2.7. The decisions are [at the end](#decided). Everything here only adds: the API stays
`/api/v1` and gains one optional request field, the plugin interface isn't touched, and the export
gains one optional field, with a test that 2.7 exports still import.

**The name:** *Yucca*, tough plants that do fine when they're left alone for a while. It's the next
plant name in alphabetical order, a proposal until the release starts.

## Why this, and why now

**Offline care logging** has been on the roadmap since 1.0, under
[more platform](roadmap.md#more-platform). Sunfleck is self-hosted, so it's often reached through a
home network, a VPN or Tailscale, and care often happens where that doesn't reach:

- **In the garden, the greenhouse or the allotment,** where Wi-Fi ends. Since Gardenia (0.7) and
  Rose (2.1), more of Sunfleck's care is outdoors.
- **When the server is down:** a Raspberry Pi rebooting after an update, a power cut, a VPN that
  didn't reconnect.
- **At a holiday home, or a plant sitter's flat,** on a phone that isn't on the home network.

Today the app opens from its stored files, but only to say "Sunfleck can't be reached". Care
tapped without a connection is either refused ("Something went wrong") or waits unseen and is
recorded at the wrong time, or lost if the app is closed first (see
[what the app does today](#what-the-app-does-today-checked-on-2026-12-06)). People then log the
care later from memory, or not at all, and the predictions learn from what's logged: a watering
that's never logged makes the next one look late, and the soil answer that came with it is lost.

The goal for 2.8: **care logged without a connection is kept on the phone and sent when the
server can be reached, once, with the time it was really done.**

What is **not** in 2.8, and why:

- **Editing anything else offline** (plants, places, schedules, photos). Those are rarer, and
  changes to the same thing on two phones would need merging. Care is added, never merged.
- **Plant sitter links offline.** A sitter's page has no account and different rules: later, if
  sitters ask.
- **Offline photos.** Large, and the phone's own camera roll already keeps them.
- **A native app.** The web app stays the app (as decided in Verbena).

## What's there already

- **An installable app** (`vite-plugin-pwa`, Workbox): the app's own files are kept on the phone,
  so it opens without the server. Data always comes from the server; pages come from the network
  first, which also sets the CSRF cookie that protects forms. The service worker also shows push
  notifications (`public/push-sw.js`).
- **Logging care:** `POST /plants/{id}/care-events` and `POST /care-events/bulk` (all or none),
  through `useLogCare` and `useLogCareForPlants`. `performed_at` is optional and defaults to
  "now" on the server; it may be in the past (not before `EARLIEST_CARE_YEAR`), and a little in
  the future (`CLOCK_TOLERANCE`). When no fertilizer is given, the plant's last one is used.
- **Schedules are recalculated when read,** from all of a plant's care (`care/signals.py` marks
  them out of date). So **care that arrives late or out of order gives the same predictions** as
  care logged on time. Logging care ends a snooze, and calls the plugins' `on_care_event_logged`.
- **A soil answer keeps a sensor reading** only if the sensor's latest reading is from the hour
  before the care (`sensors/services.py`, `keep_soil_reading`). Sent hours later, the latest
  reading is newer, so none is kept.
- **No protection against the same care twice:** if a phone sends care, the response is lost, and
  it sends again, there are two waterings.
- **TanStack Query v5** for all server data. It can pause mutations while offline and resume
  them, and save its cache with a persister (`@tanstack/react-query-persist-client`, MIT), which
  Sunfleck doesn't use yet. It runs with its defaults (`new QueryClient()` in `main.tsx`): with
  `networkMode: "online"`, it already pauses requests while the phone says it has no network, and
  only then. Care logged from the app sends no `performed_at`.
- **Every page waits for the setup check** (`SetupGate`, `useSetupStatus`): until the server says
  whether Sunfleck is set up, a page shows a spinner; if it can't be reached, the whole app shows
  "Sunfleck can't be reached", with **Try again**.
- **Sign-in** is a session cookie (django-allauth); signing out goes through `allauth.signOut`.
  A few things are kept in the browser already (closed milestone notes, plugin cards' open state).

## Decisions

### 1. What works without a connection

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Logging care,** from Today and from a plant's page: **Done**, **Skip**, a soil answer, an amount, a note, a fertilizer, and **Do all** for a room. Today, Plants and the plant pages already opened show what was last loaded | The care mutations, a saved cache for a few lists, and a banner | People will try other things offline; those say plainly that they need the connection |
| B | **Everything,** an offline-first app with all edits queued | A sync engine for every model, and merging | Months of work and a new class of bugs (two phones editing one plant) |
| C | **Only a queue:** care is kept if the page was already open, and nothing is shown offline | Smallest | The app opened in the garden is empty, so there's nothing to tap **Done** on |

**Recommended: A.** Care is what's done away from the network, and it's only ever added, so two
phones can't conflict. A repot with a new pot is left out: it changes the plant too, so it says it
needs the connection.

### 2. Keeping data on the phone

To log care offline, the app needs the plants and what's due when it opens.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Save TanStack Query's cache** in the browser, for Today, Plants, places and each plant page opened, with a persister. Kept for 7 days, and only for the person signed in | Two small MIT packages from TanStack (the persister and its storage adapter), a list of what's saved, cleared at sign-out | The household's data stays on the phone: cleared at sign-out, but a phone left signed in keeps it |
| B | **Workbox caches the API's answers** in the service worker (network first) | No new package; a few lines in `vite.config.ts` | It knows nothing about who's signed in or how old the data is: stale data looks fresh, and clearing it at sign-out needs a message to the service worker |
| C | Nothing saved; offline only works on a page that's already open | None | See decision 1, C |

**Recommended: A.** It knows how old each list is, so the banner can say "Offline · last updated at
10:42", and what's saved is a list in one place. Both packages are from TanStack, MIT-licensed and
a few kilobytes, which keeps it light enough for the Pi (nothing changes on the server). The saved
cache is only for the person signed in: it's tied to their user id, and another person signing in
on the same phone starts empty.

### 3. Sending each care once

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **An id made on the phone:** each care logged gets a random id (a UUID), sent as an optional `client_id`. The server keeps it on the care event (unique), and sending the same id again returns the event already logged instead of adding one | An optional field on `CareEventIn` and `BulkCareIn` (one per plant), a field on `CareEvent`, a migration, export and import | One more field; a UUID can't collide in practice |
| B | **Guess duplicates:** the same plant, care type and minute is the same care | No API change | Two real waterings a minute apart (a plant that dried out fast, a correction) are merged |
| C | Nothing | None | Duplicate waterings after every unreliable send, which the predictions learn from |

**Recommended: A.** It's the usual way to make a create safe to repeat. Every care logged from the
app gets an id, online or not, so the same code runs in both cases. For the bulk endpoint, each
plant's care gets its own id, and "all or none" still holds: a repeated bulk returns the events
already there.

About `client_id`:

- **Optional,** so other API clients and older app versions work as before. In the stability
  baseline it's an added optional request field and an added response field.
- **Exported and imported,** so the export covers every field, as the rule says, and an import
  followed by a resend of old care doesn't duplicate it.
- **Unique per household,** with a constraint, and the isolation test checks that one household's
  id doesn't find another's care.

### 4. When it's sent

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **From the app itself:** when it opens, when the phone says it's back online, and every minute while anything is waiting, in the order it was logged. TanStack Query's paused mutations do most of this | Small | Nothing is sent until someone opens Sunfleck again |
| B | **Background Sync** in the service worker, so the phone sends it even with the app closed, with A as the fallback | A, plus a sync handler in the service worker | Only Chrome-based browsers have Background Sync; Safari and Firefox don't. Two ways to test |

**Recommended: A** for 2.8, B later if people ask. Sunfleck is opened again soon after care in
practice (Today is the starting page), and A works the same on every phone.

**"Offline" means the server can't be reached,** not only that the phone has no network. Behind
Tailscale or a VPN, the phone is online but the server isn't there. So the app treats a request
that fails without an answer (a network error or a timeout) as offline, not only
`navigator.onLine`. A 4xx or 5xx answer isn't offline: see decision 5.

### 5. When sending fails for good

Care can be refused when it's finally sent: the plant was deleted meanwhile, its care type removed,
the person's role changed to Viewer, or they were signed out.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Keep it in a "Not sent" list** with the server's reason, where it can be sent again or discarded. Never dropped silently. When the person was signed out, it waits until **they** sign in again; it's never sent as someone else | A small page from a banner, the reasons from the existing error codes | One more screen to explain |
| B | Drop what fails, with a message | Small | Care that really happened is lost because of a setting changed elsewhere |
| C | Retry for ever | Smallest | The queue never empties, and the reason is never shown |

**Recommended: A.** Each item waiting or not sent is tied to the user id that logged it. Signing out
asks first when anything is still waiting ("2 cares haven't been sent yet. Sign out anyway?"), and
signing out anyway keeps them on the phone for that person only.

### 6. What it looks like

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Quiet and honest:** a banner at the top while offline ("Offline · last updated at 10:42"); care logged offline shows as done, with a small "Waiting to send" mark on its row and in the plant's history; the banner says "2 cares waiting to send" until they're sent, and nothing when all is well | A banner, a mark, the "Not sent" list | People may not notice the mark, and think care was sent when it wasn't; that's what the banner's count is for |
| B | A dialog each time care is logged offline | Small | Interrupts every tap in the garden |
| C | Nothing shown | None | Care that's never sent, without anyone knowing |

**Recommended: A.** What's waiting isn't counted in the predictions on the phone: Today shows it as
done, and the next due date updates once it's sent and the server works it out.

### 7. The soil reading of care sent late

A soil answer sent hours later finds no reading from the hour before, so none is kept with it.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Accept it:** the answer is kept, the reading isn't, and the user guide says so | None | Care logged offline doesn't add to the sensor's calibration (Peony) |
| B | **Ask the sensor's plugin for its reading at the care's time** | Sunfleck keeps only each sensor's latest reading and a summary for each day; the full history stays with the plugin's source. So this needs a new, optional hook in the plugin interface, and the Home Assistant plugin to answer it | A plugin interface change for a small gain; other plugins wouldn't answer it |

**Recommended: A** for 2.8. B is worth a look if people with sensors log offline often.

## The words

| What | Text |
|---|---|
| The banner | "Offline · last updated at 10:42" · "Offline · 2 cares waiting to send" · when back: "Sending 2 cares…", then nothing |
| A row | "Waiting to send" |
| Not sent | **Not sent** · "Monstera was deleted, so this watering couldn't be added." · **Send again** · **Discard** |
| Something that needs the connection | "This needs a connection to Sunfleck. Care you log is kept until then." |
| Signing out | "2 cares haven't been sent yet. They'll stay on this phone until you sign in again." · **Sign out anyway** |

## The order of the PRs

Each with its tests, its part of the user guide and changelog, and its Spanish.

1. **Sending care once:** `client_id` on `CareEvent`, its migration and constraint, the optional
   field on both endpoints, export and import with a test that 2.7 exports still import, the
   isolation test, and the stability baseline (decision 3). The app starts sending an id with every
   care logged.
2. **Opening offline:** the saved cache, cleared at sign-out and tied to the user, and the banner
   (decisions 2 and 6).
3. **Logging care offline:** the paused mutations, sent in order on start, on reconnect and every
   minute; "Waiting to send" on Today and the plant's history (decisions 1, 4 and 6).
4. **Not sent, and signing out:** the list, sending again and discarding, and the question at
   sign-out (decision 5).
5. **A browser test** that goes offline (Playwright's `setOffline`), logs care, comes back, and
   checks it was sent once, with the time it was done; and a note in `docs/usability.md` on what
   it costs in taps (nothing more than online).

Then the release, 2.8.0 Yucca.

## What the app does today (checked on 2026-12-06)

Checked in Chromium on a phone-sized screen, with the demo household and a production build,
before any of the PRs above. Playwright's `setOffline` stood for a phone without a network, and
refused requests for a server that can't be reached while the phone is online.

| Situation | What happens |
|---|---|
| **The phone has no network,** and **Done** is tapped on Today | No message. **Done** keeps spinning: TanStack Query paused the request. When the network is back, the care is sent without `performed_at`, so the server records it **when the network came back**, not when it was tapped (a minute later, in the test) |
| **The server can't be reached, but the phone is online** (a VPN that didn't reconnect, the server down) | "Something went wrong. Please try again." for about four seconds; the care isn't kept |
| **The app is opened without a network** | A spinner for 3 to 10 seconds while the setup check is tried again, then "Sunfleck can't be reached". When the network is back, that screen stays until **Try again** is tapped |
| **Done** is tapped without a network, and the app is reloaded or closed before it's back | The care is lost, without a message |

### What this adds to the PRs, for the maintainer to decide

Each fits a PR already planned; none changes a decision above.

| | Addition | In PR | Why |
|---|---|---|---|
| **1** | **The setup check and the person signed in** (`useSetupStatus`, `useMe`) are part of the saved cache, so the app opened offline gets past `SetupGate` and shows the saved Today. Without them, "Sunfleck can't be reached" covers everything else that was saved | 2 | Every page waits for that check; decision 2's list of what's saved doesn't name it |
| **2** | **Requests and care use TanStack Query's `networkMode: "always"`**, with the app deciding what's offline as decision 4 says (a request that gets no answer). The default looks only at `navigator.onLine`, so the two cases in the table behave differently today, and a phone behind a VPN that can't reach the server would never be counted as offline | 3 | Decision 4 says what "offline" means; the default doesn't match it |
| **3** | **Care logged from the app always sends `performed_at`**, the moment it was tapped, online or not, as `client_id` will be. The server already accepts a time in the past | 3 (or 1, which already touches every care sent) | The goal says "with the time it was really done", and today a paused care gets the time it arrived |
| **4** | **"Sunfleck can't be reached" tries again by itself** when the phone says its network is back (the `online` event), as well as on **Try again** | 2 | Today it stays until it's tapped, even once the server is back |
| **5** | **A request that gets no answer says so** ("This needs a connection to Sunfleck…", from [the words](#the-words)), rather than "Something went wrong", for whatever isn't kept offline | 3 | The words are planned; this names where they're missing today |

**Recommended: all five,** each in the PR named. The browser test in PR 5 can cover the four
situations in the table, so each is checked after 2.8 as it was before.

## Decided

On 2026-12-05, the maintainer asked for 2.8 to go ahead with the recommendations, to be
reviewed in the PRs: **decisions 1 to 7 as recommended.**

- [1](#1-what-works-without-a-connection): **A,** logging care offline, from Today and a plant's
  page, with Today, Plants and the plant pages already opened shown as last loaded.
- [2](#2-keeping-data-on-the-phone): **A,** TanStack Query's cache saved in the browser for 7 days,
  only for the person signed in, and cleared at sign-out.
- [3](#3-sending-each-care-once): **A,** an optional `client_id` made on the phone, unique per
  household, in exports.
- [4](#4-when-its-sent): **A,** sent by the app itself (on start, on reconnect and every minute),
  with "offline" meaning the server can't be reached. Background Sync later, if people ask.
- [5](#5-when-sending-fails-for-good): **A,** a "Not sent" list with the reason, never dropped
  silently, and never sent as someone else.
- [6](#6-what-it-looks-like): **A,** a quiet banner, and "Waiting to send" on care not sent yet.
- [7](#7-the-soil-reading-of-care-sent-late): **A,** a soil answer sent late keeps no sensor
  reading, and the user guide says so.

The name stays *Yucca*. The two new packages (the persister and its storage adapter) are from
TanStack and MIT-licensed, as decision 2 says; the PR that adds them gives their size.

## Released

2.8 Yucca was released on 2026-12-06: the additions first (#426 to #429), then PRs 1 to 5 (#432
to #437; the fourth was split into the Not sent list and the sign-out question), and a fix found
by the browser tests (#438). What differs from the plan, for later releases:

- **The `client_id` is unique per plant, not per household** (decision 3): a database rule can't
  check a whole household, and the same care always goes to the same plant. Care for several
  plants sends one id, and each plant's care keeps an id made from it (#433).
- **Care isn't sent with `networkMode: "always"`** (addition 2): with it, nothing ever pauses.
  Care pauses ("online"), and TanStack's `onlineManager` follows whether Sunfleck answered, not
  the phone's network; every other request uses "always" (#434).
- **The time care was done is sent only when it's sent a minute or more late** (addition 3), not
  with every care: sent at once, the server's own time is the same (#427).
- **Kept care isn't in the saved cache,** but in a list of its own for each person, so it
  outlives app updates and sign-out and is only ever sent as them (#435). Signing out stops
  sending it first: the sign-out's own answer would otherwise send it (#436).
- **Signed out on the server** isn't a refusal: that care waits until the person signs in again,
  rather than going to Not sent (#435).
- **What the saved cache restores is asked for again** as each page opens: it's saved at most
  once a second, so a change just before the app was closed could be missing (#438).
- **A request that gets no answer** says "Sunfleck can't be reached. Check your connection, then
  try again.", rather than the line in [the words](#the-words): care is kept, so the line about
  it isn't needed there (#429).
- **The soil reading of care sent late** (decision 7): the user guide says so in its Sensors
  section from the release PR, as it hadn't been written with the PRs.
