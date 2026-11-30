# Care data review: starting seeds indoors, November 2026

Part of 2.1 Rose ([the plan after Peony](next-releases-plan-2026-11.md#starting-seeds-indoors)).
Rose shows sowing dates up front, sends reminders from them, checks a seedling's light, adds
hardening off, and waits for warm nights before planting out. Each of these needs values that
come from sources. This review is **for the maintainer to decide on**. The decisions will be
recorded [at the end](#decided), then applied to `data/care/` in a follow-up PR.

What it covers:

1. **The timing of the 15 crops sown indoors** (`crop:` in `genera.yaml`). Every timing in the
   dataset is still a draft: the dataset's README says they were written from general
   gardening knowledge, and never checked against sources. Rose makes them much more visible,
   so they're checked first.
2. **How much light seedlings need,** for the seedling light check (D3).
3. **Hardening off:** how long, and the steps (D4).
4. **Warm enough to plant out:** the night temperature for warm crops (D5).
5. **How long seeds take to come up** (D6), as far as the sources go.

Crops sown outdoors (beans, peas, carrots and the rest) and new crops are left for a part 2.

- **Checked:** 2026-11-30. Pages were read and written about in our own words. Only short
  phrases are quoted, to show the wording a value rests on.
- **Not all sources could be read.** From the environment this review was made in, many
  extension sites couldn't be reached (see [what couldn't be read](#what-couldnt-be-read)).
  The values below rest on the sources that could: Minnesota, Clemson, Illinois, Penn State,
  Purdue and the RHS.

## How the weeks were read

The dataset times indoor sowing in **weeks before the last frost** (`sow_indoors`), and planting
out in weeks after it (`plant_out`). The sources use three different bases:

- **Weeks before the last frost:** CLEM-FAQ ("Week to seed before last frost") and PSU-ANN.
  Read as they are.
- **A calendar for a known frost date:** ILL-WHEN gives months for central Illinois, where "the
  last frost is usually around early May". Read as weeks before 5 May: early to mid March is
  about 9 to 7 weeks, mid to late March about 7 to 5, mid to late April about 3 to 1. These are
  marked "≈" below, because the conversion is ours.
- **Weeks from sowing to planting out:** CLEM-1259 ("Time from Seeding to Transplanting") and
  UMN-SEED ("How long to keep indoors"). These are compared with the draft's **weeks indoors**:
  from the end of its sowing window to the start of its planting-out window, up to the other
  way round. For example, tomatoes sown 8 to 6 weeks before the frost and planted out 1 to 3
  weeks after it spend 7 to 11 weeks indoors.

**A value is proposed** when at least two sources agree, as in the earlier reviews. A draft is
**confirmed** when it falls within what two sources say. Where the bases disagree with each
other, it goes to the maintainer.

The sources are for the eastern and central United States (Minnesota, Illinois, South Carolina)
and the UK. Their weeks are relative to each place's own frost date, which is what Sunfleck uses
too, so they carry over; Clemson's pages add that they're written for South Carolina.

## Summary

| Result | Crops |
|---|---|
| **Changed** (the draft is too early, and two or more sources agree on later) | tomato, pepper, aubergine, petunia, French marigold, zinnia |
| **Confirmed** (the draft agrees with two or more sources) | cucumber, melon, courgette, cabbage family, basil |
| **For the maintainer to decide** (the sources disagree) | cosmos, busy Lizzie |
| **One source only** | lobelia |
| **Not sourced** | chives |

| Rule for Rose | Result |
|---|---|
| Seedling light (D3) | **One source** for a number (12 mol/m²/day); four agree that a windowsill isn't enough, and on hours and distance for grow lights. [Decision 3](#3-seedling-light) |
| Hardening off (D4) | **Proposed:** 14 days, five sources. The plan's "7 to 14 days" is too short. Fertilizing while hardening off: [decision 4](#4-feeding-while-hardening-off) |
| Warm nights (D5) | **Proposed:** nights at 10°C (50°F) or above, two sources. [Decision 5](#5-which-crops-wait-for-warm-nights) for which crops |
| Days to come up (D6) | **Not sourced per crop.** A general "1 to 2 weeks" has two sources. [Decision 6](#6-how-long-seeds-take-to-come-up) |

## Crop timing

### Changed

| Crop | Draft now | Before the last frost | Weeks indoors | Proposed `sow_indoors` |
|---|---|---|---|---|
| Tomato (*Solanum lycopersicum*) | sow 8–6 weeks before, plant out 1–3 after (7–11 weeks indoors) | 6 (CLEM-FAQ); ≈7–5 (ILL-WHEN) | 6–8 (CLEM-1259); 5–6 (UMN-SEED) | **7 to 5 weeks before** (6–10 weeks indoors) |
| Pepper (*Capsicum annuum*) | 10–8 before, 2–4 after (10–14 indoors) | 8 (CLEM-FAQ); ≈7–5 (ILL-WHEN) | 8–10 (CLEM-1259); 9 (UMN-SEED); "about eight weeks before planting outside" (UMN-PEP) | **8 to 6 weeks before** (8–12 indoors; 7–11 with [decision 2](#2-planting-out-weeks-for-warm-crops)) |
| Aubergine (*Solanum melongena*) | 10–8 before, 2–4 after (10–14 indoors) | 8 (CLEM-FAQ); ≈9–7 (ILL-WHEN) | 6–8 (CLEM-1259); 9 (UMN-SEED) | **9 to 7 weeks before** (9–13 indoors; 8–12 with [decision 2](#2-planting-out-weeks-for-warm-crops)) |
| Petunia | 12–10 before, 1–2 after (11–14 indoors) | ≈9–7 (ILL-WHEN); most annuals 6–8 (PSU-ANN) | 10–11 (UMN-SEED) | **10 to 8 weeks before** (9–12 indoors) |
| French marigold (*Tagetes patula*) | 8–6 before, 1–2 after (7–10 indoors) | ≈7–5 (ILL-WHEN); most annuals 6–8 (PSU-ANN) | 5–6 (UMN-SEED) | **6 to 4 weeks before** (5–8 indoors) |
| Zinnia | 6–4 before, 1–3 after (5–9 indoors) | ≈3–1 (ILL-WHEN) | 3–4 (UMN-SEED) | **3 to 1 weeks before** (2–6 indoors) |

The pepper and tomato drafts were what the plan after Peony quoted ("peppers 10 to 8 weeks
before the last frost"). With these changes, a pepper is started about two weeks later.

### Confirmed

| Crop | Draft now | What the sources say |
|---|---|---|
| Cucumber (*Cucumis sativus*) | 4–3 before, 2–3 after | "4 or less" (CLEM-FAQ); ≈3–1 (ILL-WHEN); "no earlier than four weeks before the last frost date" (UMN-CUC); 3–5 weeks indoors (CLEM-1259) |
| Melon (*Cucumis melo*) | 4–3 before, 2–4 after | "4 or less" (CLEM-FAQ); ≈3–1 (ILL-WHEN); 3–5 weeks indoors (CLEM-1259) |
| Courgette (*Cucurbita pepo*) | 4–3 before, 1–3 after | "4 or less" for squash (CLEM-FAQ); ≈3–1 (ILL-WHEN); 3–5 weeks indoors (CLEM-1259) |
| Cabbage family (*Brassica oleracea*) | 8–6 before, 3–0 before (3–8 weeks indoors) | ≈9–7 (ILL-WHEN); 5–7 weeks indoors (CLEM-1259). UMN-SEED keeps them indoors longer (10–11 weeks), and ILL-WHEN's own example from a seed packet says 4–6 weeks before the frost: noted, not followed |
| Basil (*Ocimum basilicum*) | 6–4 before, 1–3 after (5–9 indoors) | ≈7–5 (ILL-WHEN); 5–6 weeks indoors for ornamental basil (UMN-SEED); herbs in general about 10 weeks (ILL-HERB) |

### For the maintainer to decide

| Crop | Draft now | What the sources say | Options |
|---|---|---|---|
| Cosmos | 6–4 before, 1–2 after (5–8 indoors) | ≈7–5 (ILL-WHEN); 3–4 weeks indoors (UMN-SEED) | **A.** Keep the draft: it fits ILL-WHEN, and is close to UMN-SEED. B. 4 to 2 weeks before, following UMN-SEED |
| Busy Lizzie (*Impatiens walleriana*) | 12–10 before, 2–3 after (12–15 indoors) | ≈9–7 (ILL-WHEN); 12–13 weeks indoors (UMN-SEED) | **A.** Keep the draft: it fits UMN-SEED, which gives weeks for this plant on its own line. B. 10 to 8 weeks before, between the two |

### One source only

| Crop | Draft now | Source |
|---|---|---|
| Lobelia | 12–10 before, 1–2 after (11–14 indoors) | 12–13 weeks indoors (UMN-SEED), which the draft fits. ILL-WHEN doesn't list it |

### Not sourced

| Crop | Draft now | Why |
|---|---|---|
| Chives (*Allium schoenoprasum*) | 8–6 before, 2 before to 2 after | Only herbs in general: "started in March and be ready for transplanting into the garden in May" (ILL-HERB). Stays a draft |

### Planting out

No source gives planting out in weeks. They say **after the last frost** for warm crops
(UMN-TOM, ILL-HARD, RHS-HARD), and **when nights are warm enough** (below). The draft's
planting-out weeks stay as they are, and stay marked as a draft, except for
[decision 2](#2-planting-out-weeks-for-warm-crops). With the weather plugin, Rose's forecast
check (D5) decides the day; without it, the typical date is shown as typical.

## Seedling light (D3)

What the sources agree on, four of them:

- **A windowsill usually isn't enough.** "A windowsill is not a good location for starting
  seeds", except for a few plants on a roomy south-facing sill (UMN-SEED); window light is
  "typically… not sufficient" (CLEM-FAQ). Too little light makes "elongated, skinny stems"
  (UMN-SEED), "leggy" seedlings (CLEM-FAQ, ILL-LIGHT). ILL-LIGHT adds that lettuce can manage
  on a bright windowsill.
- **Grow lights:** 12 to 16 hours a day (UMN-SEED, CLEM-FAQ), or 16 to 18 (CLEM-1266,
  ILL-LIGHT, which calls 18 the maximum). Not on all the time: plants need some dark (UMN-SEED).
- **Close to the seedlings:** 2 to 4 inches, about 5 to 10 cm (UMN-SEED, CLEM-FAQ); at least
  2 inches (CLEM-1266); raised as they grow.

**How much light, as a number:** only PURDUE gives one for seedlings. It reports that seedlings
of impatiens, marigold and others were better at transplanting time as their light rose to
12 mol/m²/day, and recommends 10 to 12 for many sun-loving greenhouse crops. Its crop table
(from the *Ball RedBook*) is for finished plants, not seedlings: minimum acceptable quality at
about 10–12 for tomato, pepper and zinnia, and 8–10 for petunia, marigold and cosmos. See
[decision 3](#3-seedling-light).

## Hardening off (D4)

**Proposed: 14 days before planting out.** "About 2 weeks" (ILL-HARD), "two weeks before
planting outdoors" (UMN-SEED), "two weeks before planting the garden" (CLEM-FAQ), "two to three
weeks" (CLEM-1259, RHS-HARD). RHS-HARD adds that plants raised warmer need longer, and hardy
plants less. The plan's "7 to 14 days" was too short and is corrected when this is applied.

**The steps,** for the daily guide, from the sources:

1. **The first days:** 2 to 3 hours outside, in the warmest part of the day (ILL-HARD), in shade
   and out of the wind (UMN-SEED, CLEM-FAQ).
2. **Each day:** a little longer outside, and a little more direct sun (UMN-SEED, CLEM-1259).
3. **Nights:** bring them in each evening until nights stay at 10°C (50°F) or above (CLEM-FAQ),
   before it gets cold (UMN-SEED). Never out below 7°C (45°F) (CLEM-FAQ).
4. **The last days:** 10 to 12 hours out, then a whole day and night (ILL-HARD); they can stay
   out unless frost is forecast (UMN-SEED).
5. **Water** a little less often, but don't let them wilt (ILL-HARD; one source, worded as
   advice).
6. **Setbacks:** cut off growth damaged by cold, and carry on (RHS-HARD).

**Cool-season crops** (the cabbage family, lettuce) can go out sooner (ILL-HARD); hardy plants
adjust faster (RHS-HARD). So the cabbage family's earlier planting out stays.

A cold frame or fleece is another way (RHS-HARD, UMN-SEED); the guide can mention it, without
its own steps.

## Warm enough to plant out (D5)

**Proposed: nights at 10°C (50°F) or above.** Peppers go out "after nighttime low temperatures
are above 50°F" (UMN-PEP); transplants in general come in at night until "the nighttime
temperature stays at or above 50°F" (CLEM-FAQ). UMN-PEP adds that nights below 16°C (60°F) slow
peppers down, and UMN-CUC that cucumbers set into cold soil don't grow well.

Soil temperatures for planting out couldn't be sourced: the pages that give them couldn't be
read (see below). Rose uses the night air temperature from the forecast, which the weather
plugin already has.

## Days to come up (D6)

No source that could be read gives days to germinate per crop. In general: "most annual seeds
take 1 or 2 weeks to germinate" (PSU-ANN), and herb seeds "germinate in 10 to 14 days"
(ILL-HERB). See [decision 6](#6-how-long-seeds-take-to-come-up).

## Decisions

### 1. Changing released timings

The six changes above move dates that households already see in the sowing calendar (since
0.7). Crop timings aren't profile `key`s, so changing them isn't against the dataset's rules.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Apply the changes and confirmations,** with sources on each crop, and mark them reviewed | The crops in `genera.yaml`, a `sources` list on `crop:`, the README's "draft" note updated, a dataset version bump | A household that already sowed by the old dates sees the dates move; the changelog says why |
| B | Keep the drafts until part 2 covers every crop | None now | Rose's reminders would send people to sow peppers two weeks too early |

**Recommended: A.**

### 2. Planting-out weeks for warm crops

Pepper and aubergine are planted out 2 to 4 weeks after the last frost in the draft; tomato 1 to
3. No source gives weeks, and with the 2-to-4 draft, their weeks indoors come out longer than the
sources say.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **1 to 3 weeks after, like tomatoes,** and the warm-night check (D5) holds them back when nights are cold | Two crops | Without the weather plugin, a cold year isn't noticed; the date is shown as typical |
| B | Keep 2 to 4 weeks | None | Seedlings wait longer indoors than the sources say |

**Recommended: A.**

### 3. Seedling light

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **12 mol/m²/day for every seedling,** from PURDUE, shown as "about" and "estimated", with the grow-light advice (hours and distance) that four sources agree on | One value | One source for the number |
| B | **No number:** say that a windowsill usually isn't enough and suggest a grow light, without checking the spot's light | None | Ignores Sunfleck's light estimates, which are what makes D3 useful; a bright south window would be told the same as a dark north one |
| C | **Per crop,** from PURDUE's table for finished plants (10 for tomato and pepper, 8 for petunia and marigold) | Per-crop values | The table isn't for seedlings |

**Recommended: A.** The number only decides whether to suggest a grow light, and the advice
that follows has four sources.

### 4. Feeding while hardening off

ILL-HARD says not to fertilize before or during hardening off. CLEM-1259 feeds seedlings at every
other watering until they're planted out.

| | Option | Risk |
|---|---|---|
| **A** | **Say nothing about feeding** in the hardening-off guide | Nothing wrong is said |
| B | "Don't feed while hardening off", from ILL-HARD | One source, which another contradicts |

**Recommended: A.**

### 5. Which crops wait for warm nights

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Every crop planted out after the last frost** (`plant_out` starting after it): tomato, pepper, aubergine, cucumber, melon, courgette, basil, and the flowers sown indoors | No new data | Flowers like marigold get the same rule as tomatoes; the sources only name vegetables |
| B | A new `warm_night: true` on each crop that needs it | A field, per-crop sources | Only pepper has a crop-specific source |

**Recommended: A.**

### 6. How long seeds take to come up

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **A general line** for every crop: "Most seeds come up in 1 to 2 weeks", from PSU-ANN and ILL-HERB. Per-crop days later, in part 2, if sources can be read | App text | Peppers can be slower; the line says "most" |
| B | Nothing until there are per-crop values | None | Loses the "Nothing yet? Seeds this old may not come up" help |

**Recommended: A.**

## Noted for later

- **Onions and leeks from seed:** UMN-SEED and ILL-WHEN both start them indoors early (14–15
  weeks; February). The dataset only plants onions out as sets. For part 2.
- **Part 2:** the crops sown outdoors, more crops sown indoors, and per-crop days to come up,
  from the sources that couldn't be read here.

## What couldn't be read

From this environment, these extension sites didn't answer, or refused automated reading:
Utah State, Mississippi State, Georgia, Rutgers, Cornell, Maryland, Missouri, Colorado State,
Nebraska, Ohio State's vegetable crops site, UC Master Gardeners (Santa Clara, Monterey Bay,
Sonoma), and Michigan State. Two research papers on seedling light (Pramuk and Runkle 2005,
in *HortScience*; and a 2021 study of tomato seedlings on PubMed Central) couldn't be reached
either. A part 2 from an environment that can reach them could add second sources, especially
for seedling light.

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
| PSU-ANN | Sellmer, J.C. and P. Lamont. *Sowing Annual Seeds* (updated 8 September 2017). Penn State Extension. <https://extension.psu.edu/sowing-annual-seeds>. Only partly readable; used for its general rules only |
| PURDUE | Torres, A.P. and R.G. Lopez. *Measuring Daily Light Integral in a Greenhouse* (HO-238-W). Purdue Extension. <https://www.extension.purdue.edu/extmedia/ho/ho-238-w.pdf>. Already cited by the care profiles |
| RHS-HARD | *Hardening off tender plants*. Royal Horticultural Society. <https://www.rhs.org.uk/prevention-protection/hardening-off-tender-plants> |

## Decided

Not yet: for the maintainer to decide.
