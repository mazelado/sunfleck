# Care data review: starting seeds indoors, November 2026

Part of 2.1 Rose ([the plan after Peony](next-releases-plan-2026-11.md#starting-seeds-indoors)).
Rose shows sowing dates up front, sends reminders from them, checks a seedling's light, adds
hardening off, and waits for warm nights before planting out. Each of these needs values that
come from sources. This review was **for the maintainer to decide on**. The decisions are
[at the end](#decided), and are applied to `data/care/` in a follow-up PR.

What it covers:

1. **The timing of the 15 crops sown indoors** (`crop:` in `genera.yaml`). Every timing in the
   dataset is still a draft: the dataset's README says they were written from general
   gardening knowledge, and never checked against sources. Rose makes them much more visible,
   so they're checked first.
2. **How much light seedlings need,** for the seedling light check (D3).
3. **Hardening off:** how long, and the steps (D4).
4. **Warm enough to plant out:** the night temperature for warm crops (D5).
5. **How long seeds take to come up** (D6).

Crops sown outdoors (beans, peas, carrots and the rest) and new crops are left for a part 2.

- **Checked:** 2026-11-30, in two rounds. The first used the sources this environment could
  reach. The maintainer then allowed more extension sites, and a second round added Maryland,
  Utah State, Missouri, Colorado State, Mississippi State and Georgia.
- Pages were read and written about in our own words. Only short phrases are quoted, to show
  the wording a value rests on. A few sources still couldn't be read (see
  [what couldn't be read](#what-couldnt-be-read)).

## How the weeks were read

The dataset times indoor sowing in **weeks before the last frost** (`sow_indoors`), and planting
out in weeks after it (`plant_out`). The sources use three different bases:

- **Weeks before the last frost:** CLEM-FAQ ("Week to seed before last frost"), CSU-ANN
  ("weeks to start seed before average frost-free date", the "Indoors" column) and PSU-ANN.
  Read as they are.
- **A calendar for a known frost date:** ILL-WHEN gives months for central Illinois, where "the
  last frost is usually around early May". Read as weeks before 5 May: early to mid March is
  about 9 to 7 weeks, mid to late March about 7 to 5, mid to late April about 3 to 1. These are
  marked "≈" below, because the conversion is ours. MO-SEED also gives sowing dates, but not the
  frost date they assume, so only its weeks are used.
- **Weeks from sowing to planting out:** CLEM-1259, UMN-SEED ("How long to keep indoors"),
  UMD-SEED, MO-SEED ("Crop time"), USU-TP and MSU-TR. These are compared with the draft's
  **weeks indoors**: from the end of its sowing window to the start of its planting-out window,
  up to the other way round. For example, tomatoes sown 8 to 6 weeks before the frost and
  planted out 1 to 3 weeks after it spend 7 to 11 weeks indoors.

**A value is proposed** when at least two sources agree, as in the earlier reviews. A draft is
**confirmed** when it falls within what two sources say. Where the sources disagree, it goes to
the maintainer.

The sources are from across the United States (Minnesota, Illinois, Maryland, Missouri, Utah,
Colorado, Mississippi, Georgia, South Carolina, Pennsylvania) and the UK. Their weeks are
relative to each place's own frost date, which is what Sunfleck uses too, so they carry over.

## Summary

| Result | Crops |
|---|---|
| **Changed** (the draft doesn't fit, and two or more sources agree on something else) | tomato, pepper, aubergine, petunia, French marigold, zinnia, cosmos, busy Lizzie |
| **Confirmed** (the draft agrees with two or more sources) | cucumber, melon, courgette, basil, lobelia |
| **For the maintainer to decide** (the sources disagree) | cabbage family |
| **Not sourced** | chives |

| Rule for Rose | Result |
|---|---|
| Seedling light (D3) | **One source** for a number (12 mol/m²/day); six agree that a windowsill usually isn't enough, and on hours and distance for grow lights. [Decision 3](#3-seedling-light) |
| Hardening off (D4) | **Proposed:** 14 days, from six sources; three others say one to two weeks. The plan's "7 to 14 days" is changed |
| Warm nights (D5) | **Proposed:** nights at 10°C (50°F) or above, four sources |
| Days to come up (D6) | **One source per crop** (MO-SEED) for 13 of the 15; two sources for a general "1 to 2 weeks". [Decision 6](#6-how-long-seeds-take-to-come-up) |

## Crop timing

### Changed

| Crop | Draft now | Before the last frost | Weeks indoors | Proposed `sow_indoors` |
|---|---|---|---|---|
| Tomato (*Solanum lycopersicum*) | sow 8–6 weeks before, plant out 1–3 after (7–11 weeks indoors) | 6 (CLEM-FAQ, CSU-ANN); ≈7–5 (ILL-WHEN) | 5–6 (UMN-SEED, UMD-SEED); 6–8 (CLEM-1259, USU-TP, MO-SEED in packs) | **7 to 5 weeks before** (6–10 weeks indoors) |
| Pepper (*Capsicum annuum*) | 10–8 before, 2–4 after (10–14 indoors) | 8 (CLEM-FAQ); 6 (CSU-ANN); ≈7–5 (ILL-WHEN) | 8–10 (CLEM-1259, UMD-SEED, USU-TP, MSU-TR); 9 (UMN-SEED); about 8 (UMN-PEP) | **8 to 6 weeks before** (7–11 indoors with [decision 2](#2-planting-out-weeks-for-warm-crops)) |
| Aubergine (*Solanum melongena*) | 10–8 before, 2–4 after (10–14 indoors) | 8 (CLEM-FAQ); ≈9–7 (ILL-WHEN) | 8–10 (UMD-SEED, USU-TP, MSU-TR); 9 (UMN-SEED); 6–8 (CLEM-1259, MO-SEED) | **9 to 7 weeks before** (8–12 indoors with [decision 2](#2-planting-out-weeks-for-warm-crops)) |
| Petunia | 12–10 before, 1–2 after (11–14 indoors) | 8 (CSU-ANN); ≈9–7 (ILL-WHEN); most annuals 6–8 (PSU-ANN) | 10–11 (UMN-SEED); 12–13 (MO-SEED) | **10 to 8 weeks before** (9–12 indoors) |
| French marigold (*Tagetes patula*) | 8–6 before, 1–2 after (7–10 indoors) | 4 (CSU-ANN); ≈7–5 (ILL-WHEN) | 5–6 (UMN-SEED); 8–12, "tall types require more time" (MO-SEED) | **6 to 4 weeks before** (5–8 indoors) |
| Zinnia | 6–4 before, 1–3 after (5–9 indoors) | 4 (CSU-ANN); ≈3–1 (ILL-WHEN) | 3–4 (UMN-SEED); 8–9 (MO-SEED) | **4 to 2 weeks before** (3–7 indoors) |
| Cosmos | 6–4 before, 1–2 after (5–8 indoors) | 4 (CSU-ANN); ≈7–5 (ILL-WHEN) | 3–4 (UMN-SEED); 4–6 (MO-SEED) | **4 to 2 weeks before** (3–6 indoors) |
| Busy Lizzie (*Impatiens walleriana*) | 12–10 before, 2–3 after (12–15 indoors) | ≈9–7 (ILL-WHEN) | 12–13 (UMN-SEED); 10–11 (MO-SEED) | **10 to 8 weeks before** (10–13 indoors) |

With these changes, peppers are started about two weeks later than the draft said. The plan
after Peony quoted the draft ("peppers 10 to 8 weeks before the last frost").

CSU-ANN and the asterisk in its table also say zinnia, cosmos, marigold and nasturtium do well
sown straight in the garden, two weeks before the frost-free date. That's noted for part 2
(an outdoor sowing step next to the indoor one).

### Confirmed

| Crop | Draft now | What the sources say |
|---|---|---|
| Cucumber (*Cucumis sativus*) | 4–3 before, 2–3 after | "4 or less" (CLEM-FAQ); ≈3–1 (ILL-WHEN); "no earlier than four weeks before the last frost date" (UMN-CUC); 3–5 weeks indoors (CLEM-1259, UMD-SEED, MO-SEED); about 3 weeks (MSU-TR) |
| Melon (*Cucumis melo*) | 4–3 before, 2–4 after | "4 or less" (CLEM-FAQ); ≈3–1 (ILL-WHEN); 3–5 weeks indoors (CLEM-1259, UMD-SEED, MO-SEED) |
| Courgette (*Cucurbita pepo*) | 4–3 before, 1–3 after | "4 or less" for squash (CLEM-FAQ); ≈3–1 (ILL-WHEN); 3–5 weeks indoors (CLEM-1259, UMD-SEED, MO-SEED) |
| Basil (*Ocimum basilicum*) | 6–4 before, 1–3 after (5–9 indoors) | ≈7–5 (ILL-WHEN); 5–6 weeks indoors for ornamental basil (UMN-SEED); herbs in general about 10 weeks (ILL-HERB) |
| Lobelia | 12–10 before, 1–2 after (11–14 indoors) | 12–13 weeks indoors (UMN-SEED); 11–12 (MO-SEED). CSU-ANN says 8 weeks before the frost: noted, not followed, as two sources agree on the longer time |

### For the maintainer to decide

The cabbage family is planted out *before* the last frost, so its sowing is earlier than its
weeks indoors suggest.

| Crop | Draft now | What the sources say | Options |
|---|---|---|---|
| Cabbage family (*Brassica oleracea*) | 8–6 before, 3–0 before (3–8 weeks indoors) | Before the frost: ≈9–7 (ILL-WHEN); 4 (CSU-ANN); ILL-WHEN's own example from a seed packet, 4–6. Weeks indoors: 4–6 (UMD-SEED); 5–7 (CLEM-1259, MSU-TR); 6–8 (MO-SEED); 10–11 (UMN-SEED) | **A.** Keep the draft: its 3 to 8 weeks indoors fit four of the five sources, and ILL-WHEN's calendar. B. 6 to 4 weeks before, following CSU-ANN and the packet example; with planting out 3 to 0 weeks before, that's only 1 to 6 weeks indoors, shorter than every source |

### Not sourced

| Crop | Draft now | Why |
|---|---|---|
| Chives (*Allium schoenoprasum*) | 8–6 before, 2 before to 2 after | Only herbs in general: "started in March and be ready for transplanting into the garden in May" (ILL-HERB). Stays a draft |

### Planting out

No source gives planting out in weeks. They say **after the last frost** for warm crops
(UMN-TOM, ILL-HARD, RHS-HARD, UGA-SOIL), and **when nights are warm enough** (below). The
draft's planting-out weeks stay as they are, and stay marked as a draft, except for
[decision 2](#2-planting-out-weeks-for-warm-crops). With the weather plugin, Rose's forecast
check (D5) decides the day; without it, the typical date is shown as typical.

## Seedling light (D3)

What the sources agree on:

- **A windowsill usually isn't enough** (six sources). "A windowsill is not a good location for
  starting seeds", except for a few plants on a roomy south-facing sill (UMN-SEED); window light
  is "typically… not sufficient" (CLEM-FAQ), "seldom enough", except in south-facing bay windows
  or sun rooms (UMD-SEED), and "insufficient" in most situations (USU-SEED). CSU-ANN: even in a
  sunny window, extra light may be needed. Too little light makes "elongated, skinny stems"
  (UMN-SEED), "leggy" seedlings (CLEM-FAQ, ILL-LIGHT), "tall, skinny plants" (USU-SEED).
  ILL-LIGHT adds that lettuce can manage on a bright windowsill.
- **Grow lights:** 14 to 16 hours a day (UMD-SEED, USU-TP), 12 to 16 (UMN-SEED, CLEM-FAQ),
  12 to 14 or more (USU-SEED), 16 to 18 (CLEM-1266, ILL-LIGHT, which calls 18 the maximum).
  Not on all the time: plants need some dark (UMN-SEED). So **14 to 16 hours** is where they
  overlap.
- **Close to the seedlings:** 2 to 4 inches (UMN-SEED, CLEM-FAQ), 2 to 3 (USU-SEED, USU-TP),
  2 to 6 (UMD-SEED), at least 2 (CLEM-1266): **about 5 to 10 cm**, raised as they grow.

**How much light, as a number:** still only PURDUE gives one for seedlings. It reports that
seedlings of impatiens, marigold and others were better at transplanting time as their light
rose to 12 mol/m²/day, and recommends 10 to 12 for many sun-loving greenhouse crops. Its crop
table (from the *Ball RedBook*) is for finished plants, not seedlings: minimum acceptable quality
at about 10–12 for tomato, pepper and zinnia, and 8–10 for petunia, marigold and cosmos. The two
other sources that give numbers (Ohio State's vegetable crops site, and Pramuk and Runkle 2005
in *HortScience*) still couldn't be read. See [decision 3](#3-seedling-light).

## Hardening off (D4)

**Proposed: 14 days before planting out.** Six sources say about two weeks or more: "About 2
weeks" (ILL-HARD), "two weeks before planting outdoors" (UMN-SEED), "two weeks before planting
the garden" (CLEM-FAQ), "should minimally begin about two weeks before" (USU-SEED), "two to
three weeks" (CLEM-1259, RHS-HARD). Three say less: "About one week" (CSU-ANN), "starting one
week before transplanting" (USU-TP), 1 to 2 weeks in a cold frame (MSU-TR). RHS-HARD adds that
plants raised warmer need longer, and hardy plants less. Fourteen days is what most say, and
starting early does no harm (USU-SEED: it "can begin soon after seedling emergence"). The plan's
"7 to 14 days" is corrected when this is applied.

**The steps,** for the daily guide:

1. **The first days:** 2 to 3 hours outside, in the warmest part of the day (ILL-HARD), in shade
   and out of the wind (UMN-SEED, CLEM-FAQ, USU-SEED).
2. **Each day:** a little longer outside, and a little more direct sun, until they take full sun
   all day (UMN-SEED, CLEM-1259, USU-SEED).
3. **Nights:** bring them in until nights stay at 10°C (50°F) or above (CLEM-FAQ, CSU-ANN); for
   warm crops, never below 7 to 10°C (45 to 50°F) (CLEM-FAQ, USU-SEED).
4. **The last days:** 10 to 12 hours out, then a whole day and night (ILL-HARD); they can stay
   out unless frost is forecast (UMN-SEED).
5. **Water** a little less often, but don't let them wilt (ILL-HARD, CSU-ANN).
6. **Setbacks:** some yellowed or browned leaves are normal (USU-SEED); cut off growth damaged by
   cold, and carry on (RHS-HARD).

**Cool-season crops** (the cabbage family, lettuce) can go out sooner (ILL-HARD); hardy plants
adjust faster (RHS-HARD); and the cabbage family "tolerates light frost after hardening"
(MO-SEED). So its earlier planting out stays.

A cold frame or fleece is another way (RHS-HARD, UMN-SEED, MSU-TR, CSU-ANN); the guide can
mention it, without its own steps.

## Warm enough to plant out (D5)

**Proposed: nights at 10°C (50°F) or above.** Peppers go out "after nighttime low temperatures
are above 50°F" (UMN-PEP); transplants come in at night until "the nighttime temperature stays
at or above 50°F" (CLEM-FAQ); seedlings go out "unless temperatures are below 50F" (CSU-ANN);
warm crops are kept from "temperatures below 45 °F to 50 °F" (USU-SEED). UMN-PEP adds that
nights below 16°C (60°F) slow peppers down.

**Soil:** UGA-SOIL gives soil of at least 16°C (60°F) for tomatoes, cucumbers and beans, and
closer to 21°C (70°F) for peppers, squash and watermelons; UMN-CUC says cucumbers set into cold soil
don't grow well. Sunfleck doesn't know the soil temperature (the weather plugin gives the air),
so this goes into the guide's words, not into a check.

## Days to come up (D6)

MO-SEED gives germination times for each crop in its tables. No other source that could be read
gives them per crop:

| Crop | Days to come up (MO-SEED) |
|---|---|
| Tomato, pepper, aubergine | 7 to 14 |
| Cucumber, melon, courgette (squash) | 7 |
| Cabbage family | 5 to 10 |
| Petunia | 6 to 12; needs light to germinate |
| Busy Lizzie | 15 to 18 |
| Lobelia | 15 to 20; needs light to germinate |
| French marigold (marigold) | 5 to 7 |
| Zinnia | 5 to 7 |
| Cosmos | 5 |
| Basil, chives | not given |

In general: "most annual seeds take 1 or 2 weeks to germinate" (PSU-ANN), herb seeds in 10 to 14
days (ILL-HERB), and warmth speeds it up (UMD-SEED, MSU-TR, USU-TP). See
[decision 6](#6-how-long-seeds-take-to-come-up).

## Decisions

### 1. Changing released timings

The eight changes above move dates that households already see in the sowing calendar (since
0.7). Crop timings aren't profile `key`s, so changing them isn't against the dataset's rules.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Apply the changes and confirmations,** with sources on each crop, and mark them reviewed | The crops in `genera.yaml`, a `sources` list on `crop:`, the README's "draft" note updated, a dataset version bump | A household that already sowed by the old dates sees the dates move; the changelog says why |
| B | Keep the drafts until part 2 covers every crop | None now | Rose's reminders would send people to sow peppers two weeks too early |

**Recommended: A.**

### 2. Planting-out weeks for warm crops

Pepper and aubergine are planted out 2 to 4 weeks after the last frost in the draft; tomato 1 to
3. No source gives weeks, and with the 2-to-4 draft, their weeks indoors come out longer than
most sources say.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **1 to 3 weeks after, like tomatoes,** and the warm-night check (D5) holds them back when nights are cold | Two crops | Without the weather plugin, a cold year isn't noticed; the date is shown as typical |
| B | Keep 2 to 4 weeks | None | Seedlings wait longer indoors than the sources say |

**Recommended: A.**

### 3. Seedling light

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **12 mol/m²/day for every seedling,** from PURDUE, shown as "about" and "estimated", with the grow-light advice (14–16 hours, 5–10 cm) that the other sources agree on | One value | One source for the number |
| B | **No number:** say that a windowsill usually isn't enough and suggest a grow light, without checking the spot's light | None | Ignores Sunfleck's light estimates, which are what makes D3 useful; a bright south window would be told the same as a dark north one |
| C | **Per crop,** from PURDUE's table for finished plants (10 for tomato and pepper, 8 for petunia and marigold) | Per-crop values | The table isn't for seedlings |

**Recommended: A.** The number only decides whether to suggest a grow light, and the advice
that follows has six sources.

### 4. Feeding while hardening off

ILL-HARD says not to fertilize before or during hardening off. CLEM-1259 and USU-TP feed seedlings
until they're planted out.

| | Option | Risk |
|---|---|---|
| **A** | **Say nothing about feeding** in the hardening-off guide | Nothing wrong is said |
| B | "Don't feed while hardening off", from ILL-HARD | One source, which two others contradict |

**Recommended: A.**

### 5. Which crops wait for warm nights

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Every crop planted out after the last frost** (`plant_out` starting after it): tomato, pepper, aubergine, cucumber, melon, courgette, basil, and the flowers sown indoors | No new data | Flowers like marigold get the same rule as tomatoes; the sources mostly name vegetables |
| B | A new `warm_night: true` on each crop that needs it | A field, per-crop sources | Few crops have a crop-specific source |

**Recommended: A.**

### 6. How long seeds take to come up

The first round found no per-crop values and recommended a general line. MO-SEED, read in the
second round, gives them.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Per crop from MO-SEED** (one source, an extension table), as an optional `germination_days` on `crop:`, shown as "usually"; the general "1 to 2 weeks" (PSU-ANN, ILL-HERB) for crops without one | A field on 13 crops, app text | One source per crop; a slow pepper gets "Nothing yet?" a few days early |
| B | **The general line only:** "Most seeds come up in 1 to 2 weeks" | App text | Busy Lizzie and lobelia (15 to 20 days) would worry people for nothing |

**Recommended: A.** Being a few days off only moves when "Nothing yet?" appears, and the
general line would be wrong for the slow ones.

## Noted for later

- **Onions and leeks from seed:** UMN-SEED, ILL-WHEN and UMD-SEED start them indoors early (8 to
  15 weeks). The dataset only plants onions out as sets. For part 2.
- **Sowing straight in the garden** for zinnia, cosmos, marigold and nasturtium, two weeks before
  the frost-free date (CSU-ANN). For part 2.
- **Part 2:** the crops sown outdoors, more crops sown indoors, and second sources for days to
  come up and seedling light.

## What couldn't be read

Even after the maintainer allowed more sites, these couldn't be read: Ohio State's vegetable
crops site (blocked by a security filter), *HortScience* (refuses automated reading), Rutgers
(no answer), Cornell's factsheet and Nebraska's flower PDF (moved: 404), UC Master Gardeners
(Santa Clara, Monterey Bay, Sonoma: refuse automated reading), and Michigan State (a bot
check). Penn State's page was only partly readable and is used for its general rules only.

## Sources

All accessed on 2026-11-30.

| Key | Source |
|---|---|
| UMN-SEED | *Starting seeds indoors* (reviewed 2026). University of Minnesota Extension. <https://extension.umn.edu/planting-and-growing-guides/starting-seeds-indoors> |
| UMN-TOM | Tong, C., M. Schuh and J. MacKenzie. *Growing tomatoes in home gardens* (reviewed 2024). University of Minnesota Extension. <https://extension.umn.edu/vegetables/growing-tomatoes> |
| UMN-PEP | Schuh, M. and C. Tong. *Growing peppers in home gardens* (reviewed 2026). University of Minnesota Extension. <https://extension.umn.edu/vegetables/growing-peppers> |
| UMN-CUC | Schuh, M., V.J. Fritz and C.J. Rosen. *Growing cucumbers in home gardens* (reviewed 2026). University of Minnesota Extension. <https://extension.umn.edu/vegetables/growing-cucumbers> |
| CLEM-FAQ | Davenport, M. *FAQs about Starting Vegetable Seeds Indoors* (18 March 2019). Clemson Cooperative Extension, Home & Garden Information Center. <https://hgic.clemson.edu/faqs-about-starting-vegetable-seeds-indoors/> |
| CLEM-1259 | Polomski, R.F. and D. Shaughnessy, revised by Z. Snipes. *Starting Seeds Indoors* (HGIC 1259, revised 17 April 2020). Clemson Cooperative Extension. <https://hgic.clemson.edu/factsheet/starting-seeds-indoors/> |
| CLEM-1266 | Snipes, Z. *How to Build a Grow Light Setup to Grow Plants from Seeds* (HGIC 1266, 15 February 2021). Clemson Cooperative Extension. <https://hgic.clemson.edu/factsheet/how-to-build-a-grow-light-setup-to-grow-plants-from-seeds/> |
| ILL-WHEN | Johnson, K. *When should I start my seeds?* (10 February 2023). Illinois Extension. <https://extension.illinois.edu/blogs/good-growing/2023-02-10-when-should-i-start-my-seeds> |
| ILL-HERB | Kreith, N. *Start herb seeds indoors* (5 May 2020). Illinois Extension. <https://extension.illinois.edu/news-releases/start-herb-seeds-indoors> |
| ILL-HARD | *Starting a Garden: Hardening Off Indoor Seedlings* (6 April 2020). Illinois Extension. <https://extension.illinois.edu/blogs/good-growing/2020-04-06-starting-garden-hardening-indoor-seedlings> |
| ILL-LIGHT | Enroth, C. *Starting a Garden: Supplemental Lighting for Indoor Seed Starting* (25 March 2020). Illinois Extension. <https://extension.illinois.edu/blogs/good-growing/2020-03-25-starting-garden-supplemental-lighting-indoor-seed-starting> |
| UMD-SEED | Traunfeld, J. *Starting Vegetable Seeds Indoors* (May 2026, updated 14 August 2026). University of Maryland Extension. <https://extension.umd.edu/resource/started-seed-indoors> |
| USU-SEED | Crump, W., T. Beddes, M. Caron and M. Oliveira. *Starting Vegetable Seeds Indoors: IV. Seedling Culture and Transplanting* (18 February 2025, peer-reviewed fact sheet). Utah State University Extension. <https://extension.usu.edu/yardandgarden/research/starting-vegetable-seeds-indoors-seeding-culture-and-transplanting> |
| USU-TP | *Transplant Production* (tomato, pepper, eggplant). Utah State University Extension, Vegetable Guide. <https://extension.usu.edu/vegetableguide/tomato-pepper-eggplant/transplant-production> |
| MO-SEED | Trinklein, D. *Starting Plants Indoors From Seeds* (G6570, revised June 2022). University of Missouri Extension. <https://extension.missouri.edu/g6570> |
| CSU-ANN | *Growing Annual Plants from Seed* (Fact Sheet 7.409, 2025). Colorado State University Extension. <https://extension.colostate.edu/?p=2994> |
| MSU-TR | *Transplanting*. Mississippi State University Extension Service. <https://extension.msstate.edu/lawn-and-garden/vegetable-gardens/transplanting> |
| UGA-SOIL | Greene, W.R. *Warm Air Doesn't Mean Warm Soil* (4 March 2026). UGA Cooperative Extension, Candler-Evans Ag Updates. <https://site.extension.uga.edu/evansag/2026/03/warm-air-doesnt-mean-warm-soil/> |
| PSU-ANN | Sellmer, J.C. and P. Lamont. *Sowing Annual Seeds* (updated 8 September 2017). Penn State Extension. <https://extension.psu.edu/sowing-annual-seeds>. Only partly readable; used for its general rules only |
| PURDUE | Torres, A.P. and R.G. Lopez. *Measuring Daily Light Integral in a Greenhouse* (HO-238-W). Purdue Extension. <https://www.extension.purdue.edu/extmedia/ho/ho-238-w.pdf>. Already cited by the care profiles |
| RHS-HARD | *Hardening off tender plants*. Royal Horticultural Society. <https://www.rhs.org.uk/prevention-protection/hardening-off-tender-plants> |

## Decided

On 2026-11-30, by the maintainer, on the first round of this review: decisions 1 to 5 as
recommended. The maintainer asked for more sources before merging, and the second round
changed a few things after that:

- **Cosmos and busy Lizzie,** which were for the maintainer to decide, now have two or more
  sources and are proposed as changes (4 to 2 and 10 to 8 weeks before the frost).
- **Zinnia:** 4 to 2 weeks before, not 3 to 1, with CSU-ANN.
- **Lobelia:** confirmed by a second source.
- **Cabbage family:** was confirmed; with CSU-ANN it's now for the maintainer to decide (A,
  keep the draft, is recommended).
- **Decision 6:** the recommendation changes from the general line to per-crop days from
  MO-SEED.

Then, by the maintainer, on the second round:

- **Cabbage family: A,** keep the draft (8 to 6 weeks before the frost), now confirmed.
- **Decision 6: A,** days to come up per crop from MO-SEED, as an optional `germination_days`
  on `crop:`, with the general "1 to 2 weeks" for basil and chives.

Everything is decided; the follow-up PR applies it to `data/care/`.
