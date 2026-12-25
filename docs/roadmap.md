# Roadmap

Where Sunfleck is going after its first release. The order and scope are a plan, not a
promise: they change as we learn what matters most. Ideas and feedback are welcome in the
[issues](https://github.com/mazelado/sunfleck/issues).

- [Versions and release names](#versions-and-release-names)
- [Release plan](#release-plan)
- [Phases](#phases)

## Versions and release names

**Version numbers** follow [Semantic Versioning](https://semver.org/): `MAJOR.MINOR.PATCH`.

- A release with **new features** raises the minor version (0.1 → 0.2).
- A release with **only fixes** raises the patch version (0.2.0 → 0.2.1).
- Before 1.0, a minor release may also change how things work. Anything you need to know or do
  is in the [changelog](../CHANGELOG.md) under that version.
- **1.0** is the first release with stable promises: a stable API and plugin interface, and
  upgrades that keep working.
- **2.0** marks the end of the next theme, [depth when you want it](#towards-20-depth-when-you-want-it),
  as 1.0 did for "mature and beautiful". Its parts ship in 1.x releases, and nothing planned
  for it breaks the API, the plugin interface or upgrades.
- **2.x** releases share a theme too, [confidence](#after-20-confidence). Like 1.x, they add
  to the API and the plugin interface without breaking them.

**Release names:** each minor version has a plant name, in alphabetical order, kept by its
patch releases (0.2.0 and 0.2.1 are both Bougainvillea). After Zinnia (2.9), the alphabet starts
again with a second plant for each letter, from Agave (2.10). The names after the next release are
proposals until each release starts.

| Version | Name |
|---|---|
| 0.1 | Azalea |
| 0.2 | Bougainvillea |
| 0.3 | Camellia |
| 0.4 | Dahlia |
| 0.5 | Echinacea |
| 0.6 | Fuchsia |
| 0.7 | Gardenia |
| 0.8 | Hibiscus |
| 0.9 | Iris |
| 1.0 | Jasmine |
| 1.1 | Kalanchoe |
| 1.2 | Lavender |
| 1.3 | Monstera |
| 1.4 | Nasturtium |
| 1.5 | Orchid |
| 1.6 | Peony |
| 2.0 | Quince |
| 2.1 | Rose |
| 2.2 | Sunflower |
| 2.3 | Tulip |
| 2.4 | Uvularia |
| 2.5 | Verbena |
| 2.6 | Wisteria |
| 2.7 | Xerochrysum |
| 2.8 | Yucca |
| 2.9 | Zinnia |
| 2.10 | Agave |
| 2.11 | Begonia |
| 2.12 | Calathea |

**Phases** group the work by what it's for ("Smarter care"), not by a version number. A phase
ships in one release or a few, and when plans change, only the release plan below changes.

## Release plan

| Release | Phase | Status |
|---|---|---|
| **0.1 Azalea** | The first release (the MVP): see the [changelog](../CHANGELOG.md) | Released 2026-10-28 |
| **0.2 Bougainvillea** | How much water to give (#43), and fixes from using 0.1 (#41, #42) | Released 2026-10-30 |
| **0.3 Camellia** | [Easier everyday use](#camellia-easier-everyday-use-released) | Released 2026-10-30 |
| **0.4 Dahlia** | [Smarter care](#dahlia-smarter-care-released) | Released 2026-10-30 |
| **0.5 Echinacea** | [AI providers and toxicity](#echinacea-ai-providers-and-toxicity-released) | Released 2026-10-31 |
| **0.6 Fuchsia** | [Integrations](#fuchsia-integrations-released) | Released 2026-11-01 |
| **0.7 Gardenia** | [Outdoor and edible gardening](#gardenia-outdoor-and-edible-gardening-released) | Released 2026-11-06 |
| **0.8 Hibiscus** | [Collector features](#hibiscus-collector-features-released) | Released 2026-11-06 |
| **0.9 Iris** | [AI assistant](#iris-ai-assistant-released) | Released 2026-11-06 |
| **1.0 Jasmine** | [Mature and beautiful](#jasmine-mature-and-beautiful-released) | Released 2026-11-14 |
| **1.1 Kalanchoe** | [Care details](#kalanchoe-care-details-released) | Released 2026-11-20 |
| **1.2 Lavender** | [Trust](#lavender-trust-released) | Released 2026-11-26 |
| **1.3 Monstera** | [Simple by default](#monstera-simple-by-default-released) | Released 2026-11-27 |
| **1.4 Nasturtium** | [Sensors, to look at](#nasturtium-sensors-to-look-at-released) | Released 2026-11-27 |
| **1.5 Orchid** | [Fertilizer](#orchid-fertilizer-released) | Released 2026-11-28 |
| **1.6 Peony** | [Sensors that inform](#peony-sensors-that-inform-released) | Released 2026-11-30 |
| **2.0 Quince** | [Depth when you want it, complete](#quince-depth-when-you-want-it-complete-released) | Released 2026-12-01 |
| **2.1 Rose** | [The right place and the right time](#rose-the-right-place-and-the-right-time-released) | Released 2026-12-01 |
| **2.2 Sunflower** | [Looking back](#sunflower-looking-back-released) | Released 2026-12-02 |
| **2.3 Tulip** | [The next step](#tulip-the-next-step-released) | Released 2026-12-02 |
| **2.4 Uvularia** | [When things go wrong](#uvularia-when-things-go-wrong-released) | Released 2026-12-02 |
| **2.5 Verbena** | [Easy to start](#verbena-easy-to-start-released) | Released 2026-12-03 |
| **2.6 Wisteria** | [Gentle milestones](#wisteria-gentle-milestones-released) | Released 2026-12-04 |
| **2.7 Xerochrysum** | [Flowers and first fruits](#xerochrysum-flowers-and-first-fruits-released) | Released 2026-12-05 |
| **2.8 Yucca** | [Care without a connection](#yucca-care-without-a-connection-released) | Released 2026-12-06 |
| **2.9 Zinnia** | [Feedback you can act on](#zinnia-feedback-you-can-act-on-released) | Released 2026-12-14 |
| **2.10 Agave** | [A calmer look](#agave-a-calmer-look-released) | Released 2026-12-23 |
| **2.11 Begonia** | [Clearer pages](#begonia-clearer-pages-released) | Released 2026-12-24 |
| **2.12 Calathea** | [Sensors for the air](#calathea-sensors-for-the-air-released) | Released 2026-12-25 |

Not yet scheduled: [more integrations](#more-integrations), split from Fuchsia,
[more gardening](#more-gardening), split from Gardenia, and
[more collector features](#more-collector-features), split from Hibiscus, and
[more platform](#more-platform), split from Jasmine, to keep each release smaller. Each goes into a release when there's room, or when someone needs it.

## Phases

### Bougainvillea: water amounts and first fixes (released)

- **How much water to give**, from the pot's size, with an optional pot height (#43).
- **iPhone zoom:** fields no longer make Safari zoom in (#41).
- **Plant identification:** it's clear that **Use** set the species (#42).

### Camellia: easier everyday use (released)

Getting around the app, and making it feel like yours.

- **Navigation:** the main pages one tap away (a bottom tab bar on phones), not in the account
  menu (#47).
- **Profile pictures** (#48).
- **Move plants into a location** from the location's page, not only add new ones (#45).
- **Plants without a care schedule:** mark them in the plant list, filter for them, and link
  straight to them from Today (#54).
- **End-to-end tests** in CI: a few browser tests of the main journeys at phone size (setup,
  adding a plant, logging care), so that changes to navigation can't break them unnoticed.

### Dahlia: smarter care (released)

Care that learns from you and shows what's going on.

- **Learning from your actual care**, not only from soil feedback. When you water less often,
  or give more water, than suggested, offer to adapt the schedule to you, or suggest an
  improvement, with the reasons. Always a suggestion you accept, never a silent change.
- **Care at a glance:** slim water, fertilizer and light bars on each plant that move as
  conditions change (#49).
- **Light tools:** "is this spot bright enough?" for a plant, and the light from each window
  and grow light through the year, on the plant and location pages.
- **Indoor humidity estimated** from the outdoor weather and the room's temperature, and used
  by the predictions (#44).
- **An About page:** which version is running, with its release notes, the licence and source
  code, and credits (#66).

### Echinacea: AI providers and toxicity (released)

Optional plugins: off until an Admin turns them on, and each says exactly what it sends.

- **An AI provider plugin** for OpenAI-compatible APIs, which also covers local models through
  Ollama or LM Studio. (Anthropic's own API moved to the AI assistant.)
- **AI care profile suggestions** for unusual plants that match no built-in profile: the AI
  picks the closest built-in profile, and you choose whether to use it.
- **Toxicity to pets** in the dataset, from the ASPCA's toxic plant list, for the common
  houseplant genera first. Each flag cites its source, and only ever says "known to be toxic"
  or "unknown", never "safe". (Toxicity to children moved to outdoor and edible gardening.)
- **When was it last cared for?** Adding a plant asks when it was last watered and
  fertilized, so its first due dates and care bars are right from the start (#76).

### Fuchsia: integrations (released)

- **Weather-adaptive outdoor watering** from Open-Meteo's evapotranspiration (ET₀) and rainfall,
  with a documented formula.
- **Web Push** notifications, and an **iCal** feed of care.
- **A Test button for each plugin** on the Plugins page, to check its settings work before
  saving them (#93).
- **New README screenshots**, with plant photos, made by a script so they can be made again
  after visual changes (#101).
- **Collapsible plugin cards**, so the Plugins page stays tidy: collapsed, a card still shows
  its name, whether it's on, any error, and that it sends data (#95).

### More integrations

Split from Fuchsia (0.6), not yet scheduled.

- Sensor readings from Home Assistant are now planned: see
  [Nasturtium](#nasturtium-sensors-to-look-at-released) and
  [Peony](#peony-sensors-that-inform-released). Reading MQTT directly, without Home
  Assistant, stays here.
- **OIDC single sign-on** (Authentik, Keycloak, Authelia, Pocket ID and others).
- **Import from HortusFox and Plant-it.**
- **Public API documentation** and personal API tokens.
- **A care data provider plugin: Open Plantbook** (moved from Echinacea, then from Fuchsia).
  Care data for plants the dataset doesn't cover, fetched with the person's own free account. Its data has no formal licence, so it stays a plugin and isn't copied into
  Sunfleck's CC BY-SA dataset. Perenual and Trefle could follow if there's a need: Perenual's
  free tier is non-commercial and limited to 100 requests a day, and Trefle is in beta.

### Gardenia: outdoor and edible gardening (released)

Growing food outside, and fewer clicks for everyday tasks.

- **Add a window or grow light from the plant form**, without leaving it (#98).
- **Measuring how easy Sunfleck is to use:** click counts for the core tasks, with budgets that
  the browser tests check, and a list of dead ends to fix (#97).
- **Garden beds:** an outdoor place with a size, for the plants grown in it.
- **Frost dates** from the location; a sowing, transplanting and harvest calendar.
- A harvest log, and a seed inventory.
- **Follow-ups from Fuchsia:** water amounts for plants in the ground from the soil water
  balance, not the weekly rule; Dracaena marginata and the avocado (Persea americana) in the
  dataset.
- **Fix:** the water and fertilizer bars update as soon as care is logged (#136).

### More gardening

Split from Gardenia (0.7), not yet scheduled.

- A simple **garden map** of the beds and what grows in them.
- Companion planting hints (as a plugin with its own data).
- Toxicity to people moved to [Monstera](#monstera-simple-by-default-released) (1.3).

### Hibiscus: collector features (released)

Growing more plants from the ones you have, and finding each one's page quickly.

- **The dead ends found by the click counts** (#97), first:
  - add a place and a room from the plant form, without losing it (#120);
  - add a care type where care is logged or scheduled, not only in Settings (#121);
  - Today shows a new household how to get started (#122).
- **Propagation and lineage:** a cutting, division, offset or seedling is a new plant with its
  parent and how it was made ("a cutting of Monty"). The parent's page lists its offspring.
- **QR and NFC labels** that open the plant's page: a printable sheet of QR labels for the
  plants chosen, and writing an NFC tag where the browser can (Chrome on Android).
- **A wishlist** of plants wanted.
- **Grow lights by distance:** the light a plant gets from a grow light depends on how far
  below it the plant is, as for windows (#144).

### More collector features

Split from Hibiscus (0.8), not yet scheduled.

- A supplies inventory for soil and pots, with optional reminders to restock. (Fertilizers
  are in [Orchid](#orchid-fertilizer-released), and how long a bottle lasts is in
  [Sunflower](#sunflower-looking-back-released).)
- Statistics for the whole household, and a growth time-lapse from photos, moved to
  [Sunflower](#sunflower-looking-back-released) (2.2).

### Iris: AI assistant (released)

Help from an AI model, only when it's asked for and only with an AI plugin an Admin turns on.

- **An AI provider plugin for Anthropic's API**, next to the OpenAI-compatible one, first, so
  the rest can be tried against it. Claude Sonnet by default; the model is a setting.
- **Photo diagnosis:** "what's wrong with my plant?" from a photo taken or picked for it (a
  close-up of the problem), with a few words if you like. Only that photo and the plant's
  details are sent, and only when asked. The answer gives likely causes and next steps,
  clearly labelled as suggestions, and the photo can be kept on the plant.
- **Ask about this plant:** a chat with the plant's history and conditions as context.
  Conversations are kept on the plant, for the household to read and continue.

### Jasmine: mature and beautiful (released)

Making what Sunfleck already does solid and beautiful, rather than adding more.

- **A design pass across the whole app:** typography, spacing, colour, illustrations for empty
  pages, and gentle motion, in light and dark themes. One of Sunfleck's goals is to be
  beautiful as well as useful. It starts from a few directions mocked up on the Today and
  plant pages; the one chosen is then applied everywhere.
- **Cropping photos:** choose the crop and zoom of a profile picture or a plant photo before
  saving it (#67). The README screenshots are made again after the design pass (#101).
- **A usability test:** a few people from real households do the core tasks cold and fill in
  the System Usability Scale, and a heuristic review rates the problems, to compare with 0.7's
  click counts (#97). The test script, forms and heuristic review come with the release; the
  sessions are run by the maintainer, and what they find is fixed before 1.0.
- **A security review and a deep code quality review**, together, once the features for 1.0
  are in, so they look at the code that ships. Their findings are rated and fixed before the
  release:
  - security: access between households and roles, authentication and sessions, uploads,
    secrets, what plugins can reach, and dependencies;
  - code quality: correctness, dead and duplicated code, complexity, consistency with the
    style guide, error handling, and gaps in the tests, across the backend, the frontend and
    the built-in plugins.
- **Stability:** the API and the plugin interface are declared stable, with how they may
  change from 1.0 on, and upgrades are guaranteed from any 0.x release with a backup.

### Kalanchoe: care details (released)

Small additions from using 1.0, to the care that's logged and the profile.

- **How much water was given**, recorded when logging a watering, in the person's units and
  pre-filled with the amount Sunfleck suggests (#222).
- **Re-framing a profile picture** after it's saved, as plant photos can be (#221).

### Towards 2.0: depth when you want it

The theme of the releases from 1.2 to 2.0. Sunfleck stays simple for someone who only wants to
know what to water today, and lets someone who wants more go deeper at their own pace, and
learn as they go: from "needs more light" to how much light, in which unit, and why.

How it's built, so that more depth doesn't make the app harder:

- **No basic and advanced modes.** Everyone in a household sees the same app and the same
  data. A mode would hide things people need, and give every page two versions to keep working.
- **Whole areas are turned on per household.** Two switches, **Garden** (beds, seeds, sowing,
  harvest) and **Collection** (propagation, wishlist, labels). AI, weather and identification
  are plugins already.
- **Depth is on each card,** one tap away, as **Why?** is today. The advice is clear on its
  own: *what to do*, then *why*, then *the numbers*, then *your own measurements*.
- **Things appear when there's data for them.** No sensor, no sensor pages. A chart shows
  once there's care to chart.
- **Every explanation is true,** and says "estimated" where a value comes from a model
  rather than a measurement.
- **Sunfleck doesn't switch pumps or lights.** It tells Home Assistant what a plant needs,
  and automation is set up there.
- **English and Spanish.** Other languages are welcome, as contributions.

### Lavender: trust (released)

Checking that what Sunfleck already says is right, before it says more.

- **A second usability test, on phones,** with the 1.0 [test plan](usability-test.md). The
  fixes from the first round are in 1.0, but no one has checked that they work.
  [Round 2](usability-test.md#round-2-12) checks each of them, and adds tasks for the care
  history. Three people took part ([results](usability-test-results-1.2-round-2.md)); the
  problems it found that were rated major are fixed in 1.2, with most of the minor ones.
- **Care profiles checked against sources.** The eight used by the maintainer's own plants
  were checked first and shipped in 1.1 ([review](care-review-2026-11.md)); the other 22, and
  a new profile for busy Lizzies, are checked in [part 2](care-review-2026-11-part-2.md). Each
  value is checked against at least two sources, written in our own words, and cited; the
  maintainer approves the citations before a profile is marked `reviewed`. The sources are
  ones that can be read and cited (university extension services, botanical gardens, the RHS,
  books and papers) or copied under an open licence; never other apps' data, or data with a
  non-commercial or unclear licence (see [care data sources](care-data-sources.md)).
- **Toxicity to pets, for every plant.** 0.5 flagged the common houseplants first; the rest,
  including every outdoor and edible plant, were checked against the ASPCA's lists in the
  [toxicity review](toxicity-review-2026-11.md), with NC State and Pet Poison Helpline where the
  ASPCA has no entry: 63 flags, up from 29. The same rules: "known to be toxic" with its
  source, or "unknown", never "safe".
- **How well does Sunfleck predict?** For each plant, how often the soil was "just right"
  when it was watered, over time. It uses the answers already collected.
- **A plant's watering history:** when it was watered and how much (#222), next to what was
  predicted.

### Monstera: simple by default (released)

Sunfleck stays simple for someone with a few houseplants, and speaks Spanish.

- **Garden and Collection switches** for the household, set by an Admin under **Settings →
  Household → Parts of the app**. An area that's off leaves the navigation, the pages and the
  forms; its data is kept, and comes back with it. Households from before 1.3 keep both on.
- **"What do you grow?"** first in the step-by-step setup of a new household: outdoor and
  edible plants turn on Garden, a collection turns on Collection, and houseplants need neither.
- **Spanish,** for the whole app, its numbers ("3,6"), and the emails and notifications, with a
  glossary in [translating](translating.md#spanish) and a native speaker's review of gender
  agreement. In the care dataset, Spanish common names from Wikidata (CC0) for 109 plants
  ([proposal](spanish-care-data-2026-11.md)); a plant without one shows its scientific name, not
  its English one. Plant search ignores accents. The care profiles' and notes' Spanish is
  drafted, and goes in after a native speaker has read it.
- **Toxicity to people,** with the same rules as for pets: "known to be harmful" with its source,
  or "unknown", never "safe". It says how serious it is if eaten, and whether touching it is a
  problem. Checked against NC State's Plant Toolbox and the RHS's list in a
  [review](toxicity-people-review-2026-11.md): 101 plants. Food crops count only a part people
  might eat (a potato's green tubers, raw beans). Poison control centres, which the plan also
  named, are left for a later review.
- **Round 2 of the usability test, finished:** its last three problems were decided
  ([results](usability-test-results-1.2-round-2.md)): two left as they are, and one not
  reproduced on a real iPhone. That check found the tab bar and **Save** floating above the
  keyboard while typing, which is fixed.

### Nasturtium: sensors, to look at (released)

A plant's sensors, read through Home Assistant, on its page. How it's built is in
[the plan](sensors-plan-2026-11.md), as decided.

- **A Home Assistant plugin** that reads a plant's soil moisture, and light, temperature and
  humidity where there's a sensor, from the entities chosen for it. Any sensor Home Assistant
  knows works.
- **The reading on the plant's page,** and a summary kept for each day. Home Assistant keeps
  the full history, so Sunfleck stays light on a Raspberry Pi.
- **Not used by the predictions yet.** A soil sensor reads differently in every pot and soil,
  so its readings are collected next to the "How was the soil?" answers first.
- **Plugins can offer sensors** with two new hooks, `sensor_choices` and `read_sensors`, so a
  later source (MQTT, for example) fits the same card.
- **Soil moisture was tested against a fake Home Assistant server only,** not a real plant
  sensor; temperature and humidity entities can be tried with any Home Assistant.

### Orchid: fertilizer (released)

The fertilizers you use, and how strong and how often to feed. How it's built is in
[the plan](fertilizer-plan-2026-11.md), as decided.

- **Your fertilizers:** each product with its N-P-K and how you dilute it, and which one was
  used when fertilizing is logged.
- **Why?** for fertilizing, as for watering: the season, whether it's growing, and its profile.
- **Strength, not ratios:** the advice is about how strong and how often ("half strength,
  monthly while growing"), which matters more for potted plants than the N-P-K ratio. Sunfleck
  records the ratio and explains it, but doesn't recommend one per plant.
- **How strong, from the sources:** 9 care profiles say how strong, after a
  [review](care-review-2026-11-fertilizer-strength.md) of their sources. For the others, Sunfleck
  gives general advice from extension services instead.
- **Slow-release fertilizers** push back the next feeding until they run out.

### Peony: sensors that inform (released)

Sensors that change what Sunfleck says, not only show readings. How it's built is in
[the plan](peony-plan-2026-11.md), as decided.

- **Readings calibrated by your own answers:** what a plant's sensor reads when its soil was
  too dry, just right or still wet.
- **A factor in Why?:** "the soil is still moist: wait", or "drier than usual: water sooner".
  As with every factor, it's shown, and reminders follow the new date.
- **"Needs water" for Home Assistant,** for each plant, to use in dashboards and automations
  there.
- **Measured light,** where there's a light sensor, next to the estimate from windows and
  grow lights.
- **Tested with made-up readings and a fake Home Assistant server only,** not a real plant or
  light sensor.

### Quince: depth when you want it, complete (released)

What's added to 2.0, and the releases after it, are in
[the plan after Peony](next-releases-plan-2026-11.md), as decided. How Quince is built is in
[its own plan](quince-plan-2026-11.md), as decided.

- **The same four steps on every card,** for water, light and fertilizer: what to do, why,
  the numbers, your measurements. Each step says what the next one adds.
- **A glossary behind every term:** DLI, "top half dry", N-P-K, dormancy and the rest, each
  a tap away where it's used, with a source. It's what makes "the numbers" step
  understandable. Examples from the plant itself, in each entry, are still to come.
- **Why a schedule changed:** when a plant's interval moves by 2 days or more, its card says
  why, once: "shorter days, so Monty needs water less often (every 10 days, was 7)".
- **Care profiles as readable guides:** a page for each profile, with its light, watering,
  feeding, toxicity, sources, and your plants that use it.
- **A link for a plant sitter:** what to do each day while you're away, without an account.
  It can only log care, it expires, and an Admin can end it early.
- **A short usability check** of what's new: someone who has never seen Sunfleck does a day's
  care from a sitter link, and a household member finds out why watering changed and what DLI
  means. Not a full third round: most of what the first two tested doesn't change.
  **Postponed** by the maintainer on 2026-12-01, to after the release: its plan is ready
  ([round 3](usability-test.md#round-3-20-a-short-check)), and what it finds will be fixed
  in a 2.0.x release.

### After 2.0: confidence

The theme of the 2.x releases. Caring for plants can be intimidating at first, with all the
variety and the variables. Sunfleck helps people get better at it, not only tells them what to
do: where a plant will do well, when to start seeds, what happened when something went wrong.
The rules of [depth when you want it](#towards-20-depth-when-you-want-it) still apply, and
teaching content is sourced like the care profiles.

### Rose: the right place and the right time (released)

Where each plant will do well, and when to start seeds, in time for the 2027 sowing season.
The values for starting seeds were checked against sources in
[a review](care-review-2026-11-seed-starting.md), as decided. How Rose is built is in
[its plan](rose-plan-2026-12.md), as decided.

- **Finding the best spot:** the household's spots that suit a plant, by estimated light
  through the year ("Bedroom, south window: about 4.5 times the light it gets now"), and for a
  wish, where it would do well before buying it.
- **Every room in the app:** when there are too few rooms to compare, Sunfleck asks for the
  others where a plant could go, with a form to add several at once (a name and which way
  the windows face). Rooms without a light estimate are marked on the Places page. Not a new
  step in the setup.
- **What to start, and when, before you have the seeds:** sowing dates on each crop in the
  Care guide, wishes on the sowing calendar, "What can I start now?", and what's left when
  it's too late to start indoors. The Wishlist page itself doesn't show dates yet: a wish's
  are on the calendar and its species' page.
- **Reminders to sow and plant out,** in the digest and push notifications. The planting-out
  reminder gives the typical date; the forecast is checked on Today and the plant's page.
- **A bright enough spot for seedlings:** the light where they were sown, in the months
  they'll be there, and a grow light suggested when it's too weak.
- **Hardening off:** a step before planting out, 14 days with a short daily guide, one rule
  for every crop sown indoors.
- **Planting out with the forecast:** waiting for a forecast frost to pass, and for warm
  nights for warm crops, with the weather plugin; then **Planted out**, which can move the
  plant to a bed outdoors.
- **How long seeds take to come up,** for each crop sown indoors, and "Nothing yet?" when
  it's been longer. Marking seedlings that never came up as died is done on the plant's edit
  page, not in one tap.
- **What Sunfleck remembers about a sowing:** when and where seeds were sown, and each step
  since, in exports. Seedlings sown before 2.1 can be given their sowing by hand.
- **Not checked with people yet:** no usability check was planned for 2.1, and the new
  screens weren't tried on phones before the release.
- **Alongside:** part 2 of the review, for crops sown outdoors and more crops, added as it's
  approved. A compass to fill in a window's direction is tried on real
  phones afterwards.

### Sunflower: looking back (released)

Graphs and reports, which appear once there's care to show. How Sunflower is built is in
[its plan](sunflower-plan-2026-12.md), as decided.

- **A shared chart,** grown from the sensor chart: no chart library, a summary in words, and a
  table for screen readers. The sensor chart, a plant's year and Looking back use it.
- **A plant's year:** how often it was watered month by month (the typical days between
  waterings), next to what was predicted, with the soil answers, and what it was given.
- **A household report, Looking back:** care on time, late or skipped, by month; which
  plants Sunfleck predicts best and worst; plants that keep getting "too dry" or "still wet";
  plants added, given away and lost by year, from the day a plant's status changed, which
  Sunfleck now remembers. Plain facts, no streaks or badges, and nothing per person.
- **What you use:** water and fertilizer per month, measured when logged (fertilizing can now
  say how much water it was mixed with) and estimated otherwise; and how long a fertilizer
  bottle lasts, with **New bottle**.
- **The care log as a spreadsheet** (CSV), for any member, in their language and units.
- **A growth time-lapse** from a plant's photos, played in the browser (no video file).
- **Not checked with people yet:** no usability check was planned for 2.2. A short one on
  Looking back would be worth doing, as the plan suggested.

### Tulip: the next step (released)

How Tulip is built is in [its plan](tulip-plan-2026-12.md), as decided, and its tips are checked
against sources in [its content review](care-review-2026-12-tulip.md).

- **Going away:** a page for the days you're away, from the account menu, Today and Plant
  sitters: which plants will be fine (watering them when you're back is still on time, as on
  Looking back), which to water well before you go, and which need someone, with three sourced
  tips. Admins can make a plant sitter link for those days from there. Nothing is stored.
- **The first weeks with a new plant:** a card on a plant just added, one tip a week for four
  weeks: settling in, when to water (from its care profile), a look for pests, and what its
  soil answers have taught Sunfleck. Closed for good per plant; in exports.
- **Help with repotting:** when to repot (the signs, next to the pot, with when it was last
  repotted), and logging a repot asks for the new pot, updating the plant and, if it has one,
  its soil sensor's learning.
- **Not done: a pause in fertilizing after a repot.** The sources don't agree on how long, so
  it waits until two reliable ones do (see
  [the plan](tulip-plan-2026-12.md#5-a-pause-in-fertilizing-after-a-repot-c5)).
- **Not checked with people yet:** a short usability check of the going-away page would be
  worth doing before 2.4, as the plan suggests. It's planned with the symptom guide's, as
  [round 4](usability-test.md#round-4-24-a-short-check) of the usability test.

### Uvularia: when things go wrong (released)

How Uvularia is built is in [its plan](uvularia-plan-2026-12.md), as decided, and its content is
checked against sources in [its content review](care-review-2026-12-uvularia.md).

- **A symptom guide, without AI:** **What's wrong?** on every plant that's looked after, for
  everyone. Pick one of 12 symptoms, and see its likely causes ranked by the plant's own data
  (soil answers, watering next to what was suggested, light, air, temperature, a new arrival,
  feeding, the season), each with the facts behind it and what to do. "Most likely" only when
  one cause clearly leads. The structure is open data in the care dataset (`symptoms.yaml`).
  Diagnosing from a photo with AI moved underneath it.
- **A gentle look back when a plant dies:** offered on a plant marked Died, never shown unasked:
  how long it was with you, its watering next to what was suggested, soil answers, light, pot and
  last care, with no verdict, and an optional cause noted for yourself (in exports).
- **Early warnings:** on Today for Gardeners and Admins, a plant whose last 3 soil answers were
  too dry, and "Is Fern still with you?" after three watering intervals with nothing logged; each
  can be put aside for 30 days. With the weather plugin on, days in the next three too cold for
  plants outside, or too hot for those in pots, each against its own care profile's temperatures,
  on Today and in the digest.
- **Not checked with people yet:** a short usability check of the symptom guide (can people find
  the cause the data points to, and trust it the right amount?) would be worth doing, with the
  one still open for the going-away page. Both are planned as
  [round 4](usability-test.md#round-4-24-a-short-check) of the usability test.

### Verbena: easy to start (released)

Built as [its plan](verbena-plan-2026-12.md) decided (#382 to #386). Installing is now: download
one file, write your address once, `docker compose up -d`.

- **No keys to make:** the secret key is made on first start when it isn't set, and kept in the
  data volume. The install guide says what that means for backups, and how to keep it apart.
- **One address:** `SUNFLECK_PUBLIC_URL` alone, instead of the same address in three settings.
- **No server time zone to choose:** where there's no place, Sunfleck uses the household's own.
- **HTTPS included:** a second Compose file with Caddy, which gets certificates for your domain
  automatically, and a short way with Tailscale for people without a domain.
- **Every setting in the example settings,** grouped and explained, with only the address in use,
  and a test that keeps the example, the install guide and the code in step.
- **Not in Verbena:** apps in the App Store or Google Play (the web app stays the app),
  self-hosting app stores (later, one at a time, when someone asks), a Home Assistant add-on
  (Sunfleck can't run under a sub-path yet), and sample plants to try it with.

### Wisteria: gentle milestones (released)

Built as [its plan](wisteria-plan-2026-12.md) decided (#389 to #392). Rewards that celebrate
time and skill, never activity: a year with a plant, a cutting that took, soil answers that now
agree with the predictions. No streaks, points or leaderboards, because good care is often to
wait, and a streak would reward watering a plant that doesn't need it.

- **Milestones on a plant's page:** a year with it (and each year after), a cutting that took,
  and its watering learned together (5 "just right" soil answers in a row after a miss).
- **The day a cutting took,** remembered when it leaves Propagating.
- **On Today for a week,** quietly, and **in Looking back.** Never a notification.
- **A preference to turn them off,** for each member, on the Profile form.
- **Not in Wisteria:** milestones that count care, first flowers and first harvest (Sunfleck
  doesn't record flowering yet: see [Xerochrysum](#xerochrysum-flowers-and-first-fruits-released)),
  and sharing a milestone.

### Xerochrysum: flowers and first fruits (released)

Built as [its plan](xerochrysum-plan-2026-12.md) decided (#402 to #406). Sunfleck learns when a plant flowers, so
that first flowers, flowering again and a first harvest can be milestones too, still about the
plant and never about how often care is logged.

- **Flowering, recorded:** **In flower** and **Finished flowering** on a plant's page, as a
  period with a start and an end, in exports. After 12 weeks the page asks "Still in flower?";
  it's never closed for you.
- **Three more milestones,** once per plant: first flowers, flowered again (at least 6 months
  after the first flowering), and the first harvest, while Garden is on.
- **Flowering in a plant's year,** as a row under the chart of its watering schedule's year.
- **Usability round 5,** a short one, written up and ready to run: sowing, Looking back,
  milestones and flowering, and the compass.
- **Alongside:** part 2 of the seed-starting review (#397 to #400), and the compass (#394).
- **Not in Xerochrysum:** reminders about flowering (it isn't a plant's need), closing a
  flowering automatically, and a household view of what's in flower.

### Yucca: care without a connection (released)

Built as [its plan](yucca-plan-2026-12.md) decided (#426 to #429, #432 to #438). Care logged
where the home network doesn't reach (the garden, the allotment, a holiday home) or while the
server is down is kept on the phone and sent when the server can be reached, once, with the time
it was really done.

- **Logging care offline,** from Today and a plant's page: **Done**, **Skip**, a soil answer,
  an amount, a note, a fertilizer, and **Do all** for a room. What was last loaded stays on the
  phone for 7 days, only for the person signed in, and is cleared at sign-out.
- **Sent once:** each care gets an id made on the phone, so sending it again never adds a second
  watering. An optional field in the API and in exports.
- **Quiet and honest:** a banner while offline, "Waiting to send" on care not sent yet, and a
  **Not sent** list, with the reason, for care the server refuses. Nothing is dropped silently.
  Signing out with care not sent yet asks first, and keeps it for that person.
- **Alongside:** pages that open faster and fade into each other, photos that upload faster, and
  forms and page changes that work better with screen readers (#409 to #425, #430, #431).
- **Not in Yucca:** editing plants, places, schedules or photos offline, plant sitter links
  offline, sending in the background with the app closed (later, if people ask), and a native
  app.

### Zinnia: feedback you can act on (released)

Built as [its plan](zinnia-plan-2026-12.md) decided (#449 to #455). Sunfleck is plant care that shows its work: for
each plant, it says what its data shows, what to try, and later whether it helped. About the
plants, never the people, and with the evidence one tap away.

- **What its data shows,** on a plant's page: what Sunfleck already works out (soil answers,
  watering timing, light, feeding, the routine, a soil sensor's watering point), each with its
  evidence and one thing to try. New: when Sunfleck has moved the watering as far as it will and
  the soil still says the same, and when early waterings keep finding the soil still wet.
- **Worth a look,** at the top of Looking back: the plants with a finding.
- **Show how Sunfleck learns:** a plant's "just right" answers by month, how many answers it has
  learned from, and why its watering interval changed.
- **I tried this:** remembered with its date, in exports, so the card later shows the soil
  answers before and after, for 60 days. A repotting counts as trying the findings about the
  pot. **Put aside** hides a finding for 30 days.
- **Worth a look in the digest:** once a month, how many plants are worth a look, with a link.
- **Alongside:** the fixes from [the review after 2.9](review-2.9.md) (#457 to #462).
- **Not in Zinnia:** feedback about people, scores or grades, AI-written reports, reports by
  email or PDF, and changes to the prediction engine.

### Agave: a calmer look (released)

A smaller release, without a plan of its own: what a design review and a review of the whole
code found.

- **A calmer look, with a sunfleck** on Today, as [the design review](design-review-2026-12.md)
  decided (#469). Not changed: the buttons on Today's rows, left for a usability round, and the
  typeface.
- **Faster care for outdoor plants:** a place's forecast is read once for all its plants, and
  plugins can do the same with `remembered` (#477). A plant's page no longer slows down as its
  care log grows (#478, #479).
- **Fixes:** eleven bugs from the code review (#475), pages opened just before the app closes
  (#470), and plants tapped right after a search (#474).

### Begonia: clearer pages (released)

Like Agave, without a plan of its own: a review of each main page, and what it found.

- **Today and a plant's page** put care first, with shorter notes and warnings, and Undo in more
  places (#482 to #500).
- **The Care guide** has drawings, starts with your own plants, and shows water and light at a
  glance (#501 to #505).
- **Places** shows the plants in each room and how much light it has, and finds a spot for a plant
  (#506 to #509, #512).
- **Everything else,** from the first steps and forms to seeds, plant sitters and settings, says what
  went wrong and what changed (#510 to #524).
- **Fixes:** eight bugs from a review of that work (#526 to #531).

### Calathea: sensors for the air (released)

Peony's sensors measured the soil and the light. Now the air counts too. How it's built is in two
plans: [measured air](measured-air-plan-2026-12.md) and [room sensors](room-sensors-plan-2026-12.md).

- **Measured temperature and humidity** predict watering for indoor plants, instead of the room's
  typical values (#533).
- **One air sensor for a whole room,** used by every plant in it (#533).
- **Quicker pages** after Begonia: scrolling, Places, the Care guide and logging care (#534), and
  Today when the weather plugin is on (#535).

### More platform

Split from Jasmine (1.0), not yet scheduled.

- **Frontend plugin slots**, so plugins can add to the interface (widgets, plant page tabs).
- A plugin catalog page and a plugin development guide.
- **Offline care logging**, synced when the connection is back: done in
  [Yucca](#yucca-care-without-a-connection-released) (2.8).
- One shared header for Plants, Seeds and Wishlist (#213) was done in
  [Kalanchoe](#kalanchoe-care-details-released) (1.1).

## Done in the first release

Seasonal care (resting seasons, less water in winter, pauses in fertilizing, dormancy) was
once planned for later; it's part of 0.1 Azalea.
