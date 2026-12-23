# Product

<!-- impeccable:product-schema 1 -->

What Sunfleck is, for whom, and what design work must keep. The rules for how it looks and how
the code is written are in the [style guide](docs/STYLE_GUIDE.md).

## Platform

web

One responsive web app that people can install on their home screen (a PWA). There are no native
apps.

## Users

**First: the person who looks after most of a home's plants.** They're on their phone, often
standing next to the plants, and want to know what needs care today, do it, and log it in a tap.
When people's needs conflict, theirs win.

Also:

- **Others in the household**, as Admin, Gardener or Viewer. Some know little about plants.
- **Plant sitters:** someone without an account, who logs care from a private link while the
  household is away.
- **Keen collectors**, with dozens of plants, who want the data and the reasons. Depth is there
  for them, one step away from the daily tasks.
- **Whoever installs it**, often the same person as the first. Self-hosting takes some technical
  knowledge; using the app mustn't.

Not for organizations or commercial growers.

## Product Purpose

Sunfleck tells people when each plant needs care, and why. It works when:

- **Plants are healthier:** fewer are over- or underwatered, and more soil answers are "just
  right".
- **It takes less time and worry:** daily care takes a minute or two, and nobody has to remember
  what's due.
- **People learn:** they understand why a plant needs something, and get better at plant care.

How many people use it isn't a measure of success. It's a household project, shared as-is.

## Positioning

**It shows its work.** Sunfleck predicts each plant's care from its care profile, light, pot,
season and weather, learns from how people find the soil, and explains each suggestion with the
numbers behind it.

Being self-hosted and private supports that, but it doesn't come first.

## Operating Context

- **Daily:** open Today on a phone, see what's due, do it, tap, and answer "How was the soil?".
  Snooze or skip what can wait.
- **Reminders** bring people back: a morning digest and an evening reminder, from the app itself or
  through a service they choose.
- **Now and then:** add a plant or a place, check why a schedule changed, look into a symptom, get
  ready to go away, or read the care guide.
- **At home, on their own server,** which can be as small as a Raspberry Pi. Care can be logged
  with a poor connection, or none.
- **Indoors and outdoors**, in either hemisphere, in metric or imperial units.

## Capabilities and Constraints

- **Plugins are optional** and off until an Admin turns them on: weather, plant identification,
  AI and sensors. The app stays useful without them, so no main task may depend on one.
- **AI output is a suggestion**, never the authority, above all about toxicity.
- **Toxicity is only ever "toxic", never "safe".** When it isn't known, say so.
- **Advice is about the plants, never the people.** No scores, streaks or blame. When a plant
  dies, the look back gives facts, not a verdict.
- **An estimate is shown as an estimate**, and Sunfleck says when it can't tell.
- **People own their data:** everything can be exported and imported. No tracking, and no
  plant or household data goes to a service the household hasn't set up. (The map for picking a
  home's position loads from OpenStreetMap, which sees the area shown.)
- **Light to run:** pages, images and background work must suit a Raspberry Pi.
- **Everything is translatable.** English and Spanish today, so text must have room to grow.

**Words to keep the same:** *home*, with its *rooms* and *spots* (all under *Places*), *care
profile* (what a kind of plant needs), *schedule* and *routine*, *snooze*, *skip*, *plant sitter*,
*household*. Terms such as DLI are explained in the app's glossary.

## Brand Commitments

- **Name:** Sunfleck, a brief patch of sunlight that reaches the forest floor through the canopy.
  Each minor release has a plant's name.
- **Voice:** plain, friendly English, because many readers aren't native speakers. Calm and
  specific: say what happened, what to do and why. No alarm, no jargon, no guilt.
- **Icon:** `frontend/public/favicon.svg` and `docs/images/icon/`.
- **Look:** set by "Look and feel" in the [style guide](docs/STYLE_GUIDE.md). Improve it; don't
  replace it unless the maintainer asks for a redesign.

## Evidence on Hand

- **Care dataset:** `data/care/`, over 300 genera and species, with sources (CC BY-SA 4.0).
- **Screenshots:** `docs/images/`, made with `make screenshots`. The plant photos are the
  maintainer's, in `docs/screenshots/photos/` (CC BY-SA 4.0).
- **Usability tests:** [round 1](docs/usability-test-results-1.0-round-1.md) (two people, desktop)
  and [round 2](docs/usability-test-results-1.2-round-2.md) (three people, iPhones). The forms for
  rounds 3 and 4 aren't filled in.
- **Design reviews:** [the first](docs/design-review-2026-12.md) and
  [part 2](docs/design-review-2026-12-part-2.md), which still has findings to decide.

There are no testimonials, user numbers, press or measured results for plant health. Don't invent
any.

## Product Principles

1. **Today's care comes first.** What's due is easy to see and quick to do; everything else waits
   its turn.
2. **Always give the why.** A suggestion comes with its reason, and its numbers for those who
   want them.
3. **Simple first, depth on request.** The daily tasks need no plant knowledge and no settings.
4. **The person knows their plant.** Advice is easy to change, snooze or ignore, and Sunfleck
   learns from what they find.
5. **Be honest about doubt.** Say when it's an estimate or unknown, rather than sound sure.

## Accessibility & Inclusion

- **WCAG 2.2 AA**, in light and dark, with reduced motion respected (not yet in menus, dialogs and
  folding sections).
- **Phone first:** designed at 375px wide, with touch targets of at least 44×44px.
- **For people who aren't comfortable with technology.** One usability test participant said: "It's
  technology, I'm never comfortable with technology."
