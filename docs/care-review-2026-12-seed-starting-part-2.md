# Care data review: starting seeds, part 2, December 2026

The second part of the [seed-starting review](care-review-2026-11-seed-starting.md). Part 1
checked the crops sown indoors for 2.1 Rose. This part checks what it left, in time for the 2027
sowing season. It's **for the maintainer to decide on**: the decisions go
[at the end](#decided), and are applied to `data/care/` in a follow-up PR, as dataset patches
(no release of its own is needed).

What it covers:

1. **The timing of the 18 crops that have no sources yet:** the ones sown outdoors (beans, peas,
   carrots and the rest), potatoes, onion sets, garlic, the herbs, and the two flowers sown
   outdoors. The dataset's README calls these drafts, "written from general gardening knowledge".
2. **Days to harvest** (`harvest_days`) for every crop. Part 1 didn't check them.
3. **Days to come up** for crops sown outdoors, and a second source for the crops sown indoors,
   which part 1 could only give from one (MO-SEED).
4. **A second source for seedling light,** which part 1 had only from Purdue.
5. **New crops** the sources cover and the dataset doesn't.
6. What part 1 noted for later: **sowing flowers straight in the garden,** and **onions and leeks
   from seed.**

- **Checked:** 2026-12-04, with the sources this environment could reach (see
  [what couldn't be read](#what-couldnt-be-read)). Updated the same day with more sources: see
  [what changed](#what-changed-in-the-update).
- Pages were read and written about in our own words. Only short phrases are quoted.

## How the weeks were read

As in part 1, the dataset counts weeks from the site's typical **last frost** (and, for garlic,
the **first frost**). The sources give timing in three ways:

- **Weeks from the last frost, by crop group.** CSU-VPG and USU-DATES sort vegetables into the
  same four groups, and give each group a time:

  | Group | CSU-VPG | USU-DATES |
  |---|---|---|
  | **Hardy** (peas, spinach, radish, onions, turnips, lettuce at CSU) | "as early as 2-4 weeks before" the last frost | "as soon as the soil dries out"; in its city table, 5 to 7 weeks before (for example Salt Lake City: 15 March, frost 26 April) |
  | **Semi-hardy** (beets, carrots, parsley, potatoes, parsnips, lettuce at USU) | "as early as 0-2 weeks before" | "about 2 weeks before" |
  | **Tender** (beans, sweet corn, cucumbers, summer squash) | from seed, "around the date of the average last spring frost" | "on the average date of the last spring frost" |
  | **Very tender** (melons, winter squash, pumpkins, tomatoes, peppers) | "typically 2+ weeks after" | "about 2 weeks after" the tender group |

  ILL-COOL gives weeks for each cool-season crop, which agree with these groups.
- **A calendar for a known frost date.** UMD-WHEN is for central Maryland and says it's "based on a
  last frost date of April 15". UMN-VEG is for Minnesota, where it says the last frost is
  "mid-to-late May", read here as 20 May. Their months are turned into weeks from those dates and
  marked "≈", because the conversion is ours. For example, "mid-March" in Maryland is about 4 weeks
  before, and "early June" in Minnesota about 2 weeks after.
- **Days.** Days to harvest and days to come up are read as they are.

**A value is proposed** when at least two sources agree, and a draft is **confirmed** when it
falls within what two sources say, as in part 1. Where they disagree, it goes to the maintainer.

**Where sowing starts and where it ends.** Almost every source says when sowing can *start*. Only
the two calendars say when it *ends*, and they also list a second sowing in late summer for an
autumn crop. The dataset has one window per crop, so the end of a window is a decision of its own
([decision 1](#1-the-end-of-a-sowing-window)).

## Summary

| Result | Crops |
|---|---|
| **Changed** (the draft doesn't fit, and two or more sources agree on something else) | carrot, lettuce and radish (the end of the window, with [decision 1](#1-the-end-of-a-sowing-window)); garlic ([decision 2](#2-garlic-before-or-after-the-first-frost)); onion's days to harvest |
| **Confirmed** (the draft agrees with two or more sources) | parsley, coriander, dill, potato, French bean, pea, spinach, beetroot, onion sets, nasturtium, sunflower |
| **One source only** (stays a draft) | runner bean (RHS-RUN), rocket (UMD-WHEN for weeks; RHS-ROC agrees in months), chives (RHS-CHIV, in months) |

| Rule | Result |
|---|---|
| Days to harvest | **Confirmed** for 12 crops by MO-CAL, CSU-VPG and UW-1989; onion's end is shortened; melon has one source that counts from planting out; cucumber and courgette still aren't comparable ([below](#days-to-harvest)) |
| Days to come up | **A second source** (CSU-VPG, UMN) for 9 of the crops sown indoors, and values for 11 crops sown outdoors. [Decision 3](#3-days-to-come-up) |
| Seedling light | **Now two sources** for 12 mol/m²/day for most seedlings (PURDUE, VCH-DLI), and **two for 15 or more** for tomatoes and peppers (VCH-DLI, PUR-327). [Decision 4](#4-seedling-light-for-tomatoes-peppers-and-aubergines) |
| New crops | **Five proposed** with sourced timings and days to harvest: sweet corn, winter squash and pumpkin, watermelon, turnip and parsnip; leek later. [Decision 5](#5-new-crops) |

## Crop timing

### Changed

| Crop | Draft now | What the sources say | Proposed |
|---|---|---|---|
| Carrot (*Daucus carota*) | sow outdoors 3 weeks before to 8 after | Start: 0 to 2 before (CSU-VPG), about 2 before (USU-DATES), ≈5 before (UMN-VEG), ≈0 (UMD-WHEN). Spring end: ≈6 after (UMD-WHEN, "through May"), ≈2 after (UMN-VEG, "early June") | **2 weeks before to 6 after.** The start follows the two sources that give weeks; the end, both calendars |
| Lettuce (*Lactuca sativa*) | sow outdoors 4 before to 12 after | Start: "as early as 2-4 weeks before" (CSU-VPG), 3 to 4 before (ILL-COOL), ≈4 before for leaf lettuce (UMD-WHEN), ≈5 before (UMN-VEG). Spring end: ≈6 after (UMD-WHEN), ≈4 after (UMN-VEG); both sow again from mid-July or August for autumn | **4 weeks before to 6 after.** The start is confirmed. Cool-season crops "lose quality in hot weather" (CSU-VPG), and 12 weeks after the frost is midsummer in both calendars |
| Radish (*Raphanus sativus*) | sow outdoors 4 before to 8 after | Start: 2 to 4 before (CSU-VPG, ILL-COOL), ≈4 before (UMD-WHEN), ≈5 before (UMN-VEG). Spring end: ≈3 after (UMD-WHEN, "early May"), ≈1 before (UMN-VEG), "April through early May, and again in August" (UMN-RAD) | **4 weeks before to 3 after.** The start is confirmed; the end follows the later calendar |
| Garlic (*Allium sativum*) | plant out 6 to 2 weeks **before** the first frost | "one or two weeks after the first killing frost" (UMN-GAR); "within one to two weeks after the first killing frost" (ILL-GARLIC); "within two weeks of a killing frost" (ILL-GAR); ≈1 before to 3 after (UMD-WHEN, mid-October to mid-November, first frost 25 October) | **1 to 2 weeks after** the first frost. [Decision 2](#2-garlic-before-or-after-the-first-frost) |

### Confirmed

| Crop | Draft now | What the sources say |
|---|---|---|
| Parsley (*Petroselinum crispum*) | sow outdoors 2 before to 6 after | Start: 0 to 2 before (CSU-VPG), about 2 before (USU-DATES), ≈2 before to 2 after (UMD-WHEN, "In April"), ≈5 before (UMN-VEG). The end is given only by UMD-WHEN (≈2 after) and stays as drafted |
| Coriander (*Coriandrum sativum*) | sow outdoors 0 to 8 after | "after danger of frost has passed" (USU-CIL); "after danger of frost is past" (ILL-CIL); sow "every 2-3 weeks" for a steady supply (UMD-CIL). No source gives an end |
| Dill (*Anethum graveolens*) | sow outdoors 0 to 6 after | "after the danger of spring frost has passed", then every 2 to 3 weeks "through midsummer" (UMN-DILL); "after all danger of frost has passed" (UMD-DILL). ILL-DILL says 1 to 2 weeks before, and PSU-DILL "early spring when the night temperature is above 45°F": noted |
| Potato (*Solanum tuberosum*) | plant out 4 to 1 before | ≈5 to 1 before (UMN-VEG, mid-April to mid-May); ≈4 before to 4 after (UMD-WHEN); 0 to 2 before (CSU-VPG); about 2 before (USU-DATES) |
| French bean (*Phaseolus vulgaris*) | sow outdoors 1 to 8 after | Start: around the frost date (CSU-VPG, USU-DATES), ≈1 before (UMN-VEG), ≈2 after (UMD-WHEN); "once the soil has warmed" (UMN-BEAN). End: ≈7 after (UMN-VEG), ≈16 after (UMD-WHEN) |
| Pea (*Pisum sativum*) | sow outdoors 6 before to 2 after | "as soon as the ground has thawed and the soil is workable" (UMN-PEA); "As soon as the soil thaws" (ILL-COOL); 5 to 7 before (USU-DATES); ≈5 to 2 before (UMN-VEG); ≈4 before to 2 after (UMD-WHEN). CSU-VPG's "as early as 2-4 weeks before" is later: noted |
| Spinach (*Spinacia oleracea*) | sow outdoors 6 to 2 before | 3 to 6 before (ILL-COOL); 5 to 7 before (USU-DATES); ≈5 before to 1 after (UMD-WHEN); 2 to 4 before (CSU-VPG) |
| Beetroot (*Beta vulgaris*) | sow outdoors 2 before to 8 after | Start: 0 to 2 before (CSU-VPG), about 2 before (USU-DATES), ≈2 before (UMD-WHEN). End: ≈4 after (UMN-VEG), ≈15 after (UMD-WHEN, "April through July") |
| Onion (*Allium cepa*), from sets | plant out 4 to 1 before | 2 to 4 before (CSU-VPG); 5 to 7 before (USU-DATES); ≈5 before (UMN-VEG, "onion (seeds, transplants and sets)"); ≈2 before to 2 after for transplants (UMD-WHEN) |
| Nasturtium (*Tropaeolum majus*) | sow outdoors 1 to 4 after | "after the danger of frost has passed and the soil has had a chance to warm up" (UMD-NAS); "after danger of frost is past" (ILL-NAS). CSU-ANN's two weeks *before* the frost-free date is noted (see [decision 6](#6-flowers-sown-straight-in-the-garden)) |
| Sunflower (*Helianthus annuus*) | sow outdoors 0 to 4 after | "after all danger of frost has passed" (UMN-SUN); "after the last expected frost" (MO-SUN). USU-SUN, for cut-flower growers, starts 1 to 2 weeks before: noted |

### One source only, or none

| Crop | Draft now | Why it stays a draft |
|---|---|---|
| Runner bean (*Phaseolus coccineus*) | sow outdoors 1 to 5 after | Only RHS-RUN: sow outdoors once "all risk of frost has passed" and the soil is at 12°C, "from late spring to mid-summer". It agrees with the draft. American sources don't cover runner beans |
| Rocket (*Eruca vesicaria*) | sow outdoors 4 before to 8 after | In weeks, only UMD-WHEN: "Mid-March through May" (≈4 before to 6 after), and again in August. RHS-ROC agrees in months: outdoors "from April to early September", and indoors in February and March for an early crop. It gives no frost date, so it can't confirm the weeks |
| Chives (*Allium schoenoprasum*) | sow indoors 8 to 6 before, plant out 2 before to 2 after | RHS-CHIV, for chives themselves: sow indoors in early spring, and plant out "in late spring or early summer", once the plants are about 10 cm tall. That fits the draft, but in months. Otherwise only herbs in general: start seeds indoors "about 6 to 8 weeks before transplanting outdoors" (UMN-HERB), as ILL-HERB said in part 1. ILL-CHIV and UMD-CHIV say chives are most often grown by dividing a clump |

## Days to harvest

Sunfleck counts `harvest_days` from a crop's last step: from sowing for crops sown outdoors, and
from planting out for the others. MO-CAL gives "days from planting to harvest" and CSU-VPG "typical
days to harvest", both counting from transplanting for crops "normally… planted in the garden as
started plants" (CSU-VPG marks these "T"). UW-1989 gives "days to first harvest", from seeding for
crops sown in the garden, and from transplanting where its table says "(plants)" (marked T here).
It's older (1996, reprinted 2004), but its numbers are in line with the other two. A range is
**confirmed** when two sources fall within it or overlap it.

| Crop | Draft | MO-CAL | CSU-VPG | UW-1989 | Result |
|---|---|---|---|---|---|
| Tomato | 60–85 | 65–75 staked, 70–80 ground | 65 T | 65–80 T | Confirmed |
| Pepper | 60–90 | 70–80 | 70 T | 60–70 T | Confirmed |
| Aubergine | 70–90 | 80–90 | 60 T | 70–80 T | **Now confirmed** by MO-CAL and UW-1989; CSU-VPG is earlier |
| Cabbage family | 60–90 | 70–80 | 85 T | 60–70 T (early cabbage, broccoli) | Confirmed |
| Potato | 90–120 | 100–120 | 125 | 80–100 early, 100–130 midseason, 130–140 late | **Now confirmed** by MO-CAL and UW-1989's midseason; CSU-VPG is later |
| French bean | 55–70 | 50–60 bush, 60–70 pole | 60 | 50–60 bush, 60–65 pole | Confirmed |
| Pea | 60–80 | 65–75 | 65 | 60–70 | Confirmed; "about 60 days" (UMN-PEA) |
| Lettuce | 45–65 | 35–50 leaf, 55–80 head | 60 | 40–50 leaf | Confirmed |
| Spinach | 40–50 | 40–50 | 40 | 40–50 | Confirmed |
| Carrot | 70–80 | 70–85 | 70 | 60–70 | Confirmed |
| Radish | 25–30 | 25–35 | 30 | 25–30 | Confirmed; "three to five weeks" (UMN-RAD) |
| Beetroot | 55–70 | 55–65 | 60 | 50–60 | Confirmed |
| Onion, sets | 100–140 | 100–120 | 110 | 110–120 T (from plants) | **Changed to 100–120:** every source ends at 120 or before. UW-1989's 40–50 for sets is for green onions, as its variety list says, so it isn't used |
| Garlic | 240–270 | — | — | — | ≈ Confirmed by one source: planted in October, harvested "between late June and late July" (UMN-GAR), about 240 to 280 days |
| Melon | 70–90 | 80–90 | 85 | 80–90 T | **One source that counts from planting out** (UW-1989) agrees. MO-CAL and CSU-VPG count from sowing outdoors. Kept |
| Cucumber, courgette | 45–60, 45–60 | 65–70, 80–90 | 55, 50 | 45–55, 50–60 (from seed) | **Not comparable:** the dataset counts from planting out, and every source counts from sowing outdoors (CSU-VPG says they "perform best when grown by direct seeding"). Kept as drafts |
| Rocket | 30–40 | — | — | — | Agrees with one source: "about four to six weeks after sowing" (RHS-ROC) |
| Basil, parsley, coriander, dill, chives, runner bean | — | — | — | — | No source gives days for these. The herbs are picked as they grow, so the number matters less |

## Days to come up

Since 2.1, "Nothing yet?" appears on any sowing, indoors or outdoors, once its crop's
`germination_days` have passed. A crop without its own value uses the general "1 to 2 weeks" from
`seedlings.yaml`. That's too early for some crops sown outdoors: carrots take 10 to 17 days and
parsnips 15 to 25 (CSU-VPG).

**Crops sown indoors, with a second source.** Each proposal spans both sources, so "Nothing yet?"
never appears before either source would expect seedlings.

| Crop | Now (MO-SEED) | Second source | Proposed |
|---|---|---|---|
| Tomato | 7–14 | 6–14 (CSU-VPG) | 6–14 |
| Pepper | 7–14 | 10–20 (CSU-VPG) | **7–20** |
| Aubergine | 7–14 | 7–14 (CSU-VPG) | 7–14 (confirmed) |
| Cucumber | 7 | 6–10 (CSU-VPG) | 6–10 |
| Melon | 7 | 3–12 (CSU-VPG, cantaloupe) | 3–12 |
| Courgette | 7 | 3–12 (CSU-VPG, summer squash) | 3–12 |
| Cabbage family | 5–10 | 3–10 (CSU-VPG) | 3–10 |
| French marigold | 5–7 | 5–8 (UMN-MARI) | 5–8 |
| Busy Lizzie | 15–18 | 5–15 (UMN-IMP, *walleriana*) | 5–18 |

Petunia, lobelia, zinnia and cosmos still have MO-SEED only.

**Crops sown outdoors.** CSU-VPG's table gives days to germination for most of them, as MO-SEED
did for the crops sown indoors. Where another source gives a value, it's next to it.

| Crop | CSU-VPG | Other sources | Proposed |
|---|---|---|---|
| Beetroot | 7–10 | | 7–10 |
| Carrot | 10–17 | | 10–17 |
| Lettuce | 4–10 | | 4–10 |
| Pea | 6–15 | | 6–15 |
| Radish | 3–10 | "within ten days" (UMN-RAD) | 3–10 |
| Spinach | 6–14 | | 6–14 |
| French bean | 6–14 | | 6–14 |
| Dill | | 10–14 (PSU-DILL) | 10–14 |
| Coriander | | "about 21 days" (USU-CIL) | 7–21 (the general line's first day, and USU-CIL's 21) |
| Sunflower | | 7–10 (UMN-SUN, MO-SUN) | 7–10 |
| Parsnip | 15–25 | 14 to 30 days (RHS-PARS) | 14–30, with [decision 5](#5-new-crops) |
| Turnip, sweet corn, winter squash, watermelon | 3–10, 5–10, 6–10, 3–12 | | With [decision 5](#5-new-crops) |

See [decision 3](#3-days-to-come-up).

## Seedling light

Part 1 took 12 mol/m²/day for every seedling from one source (PURDUE). VCH-DLI, from Purdue's
Vegetable Crops Hotline, gives a second: "optimal DLI levels (10 to 15 mol·m–2·d–1) for vegetable
transplant production", with lettuce, cucumber, squash and cabbage at 10 to 15, and **eggplant,
pepper and tomato at 15 to 20.** So 12 is now within two sources for most crops, but below VCH-DLI
for the three fruiting crops. VCH-DLI cites no literature: its numbers are its authors' guideline,
from their own trials.

PUR-327, a Purdue factsheet on greenhouse temperature, gives a second source for the fruiting
crops: a greenhouse should keep "a daily light integral of 10 to 12 moles per square meter" for
normal growth, and "the light requirement can be higher (15 to 18 moles per square meter) for
vegetable crops, such as tomatoes and peppers". It's about growing in a greenhouse in general, not
seedlings in particular, though greenhouses are where most transplants are raised. So, for
tomatoes and peppers, two sources now say 15 or more, and they overlap from 15 to 18. Aubergine is
only in VCH-DLI, grouped with the other two. See
[decision 4](#4-seedling-light-for-tomatoes-peppers-and-aubergines).

## New crops

The calendars and tables above cover common crops the dataset doesn't have. These five have at least
two sources for their timing and their days to harvest, and leek is noted for later. Adding one
means a whole dataset entry: a genus or species, its family and archetype, its names in English and
Spanish, and a toxicity check with sources, which isn't part of this review.

| Crop | Group | What the sources say | Proposed timing | Days to harvest |
|---|---|---|---|---|
| Sweet corn (*Zea mays*) | Tender | Around the frost date (CSU-VPG, USU-DATES); ≈1 before to 4 after (UMN-VEG); ≈2 to 12 after (UMD-WHEN) | Sow outdoors **0 to 4 weeks after** | 70–85 (MO-CAL); 60–90 (CSU-VPG); 65–90 (UW-1989). **70–85** |
| Winter squash and pumpkin (*Cucurbita maxima*) | Very tender | 2 or more after (CSU-VPG); about 2 after (USU-DATES); ≈4 to 9 after (UMD-WHEN) | Sow outdoors **2 to 6 weeks after** (≈ UMD-WHEN's four weeks, from the start the other two give) | 100 winter squash, 110 pumpkin (MO-CAL); 100 (CSU-VPG); 90–110 pumpkin from seed (UW-1989). **100–110** |
| Watermelon (*Citrullus lanatus*) | Very tender | 2 or more after (CSU-VPG); about 2 after (USU-DATES); ≈4 to 9 after (UMD-WHEN). UGA-WAT: sow once the soil is 65–70°F (18–21°C), or start indoors 4 to 5 weeks before the last frost | Sow outdoors **2 to 6 weeks after** | 85 (CSU-VPG); 75–90 from seed (UW-1989); "between 70 and 90 days depending on the variety" (UGA-WAT). **75–90** |
| Turnip (*Brassica rapa*) | Hardy | 2 to 4 before (CSU-VPG, ILL-COOL); 5 to 7 before (USU-DATES); ≈4 before to 2 after (UMD-WHEN) | Sow outdoors **4 to 2 weeks before** | 50–60 roots (MO-CAL); 50 (CSU-VPG); 60–70 (UW-1989). **50–60** |
| Parsnip (*Pastinaca sativa*) | Semi-hardy | 0 to 2 before (CSU-VPG); about 2 before (USU-DATES); ≈2 before (UMN-VEG); ≈2 before to 2 after (UMD-WHEN). RHS-PARS: sow outdoors, not indoors, from March to early May, once the soil is about 12°C | Sow outdoors **2 weeks before to 2 after** | 150 (MO-CAL); 100–120 (UW-1989); RHS-PARS: lifted "when the leaves start to die down in late summer or autumn", ≈120 days or more from a spring sowing. CSU-VPG's 70 is the odd one out. **100–150** |
| Leek (*Allium porrum*) | | Sown directly in April (UMD-WHEN); 120 days (CSU-VPG). Usually started indoors, which part 1 found in three sources | With onions from seed, later | |

Kale, broccoli and cauliflower are the same species as cabbage, and chard the same as beetroot, so
they keep those entries' timing. See [decision 5](#5-new-crops).

## Decisions

### 1. The end of a sowing window

Lettuce, radish and carrot have drafts that run into midsummer. Both calendars stop sowing them
in late spring, and start again in late summer for an autumn crop.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **End each spring window where the calendars do,** for the three crops where both agree the draft is too late (proposed above). Autumn sowing later, as a second window, if people ask | Three crops | People who sow lettuce in July for autumn don't get a reminder; the sowing calendar doesn't suggest it either |
| B | **Add autumn sowing now:** a second window, counted back from the first frost, for the crops both calendars sow again (lettuce, radish, carrot, beetroot, spinach, peas, turnip) | A schema change (`after: first_frost` already exists, but only one sequence of steps), app work in the calendar and reminders, and a second review of the autumn dates | More work before the 2027 season, which the spring windows don't need |
| C | **Keep the wide windows** | None | "What can I start now?" suggests lettuce and radishes in the hottest weeks, when the sources don't sow them |

**Recommended: A.** It fixes the spring, which is what the 2027 season needs. Autumn sowing is a good
idea for later, with its own review.

### 2. Garlic: before or after the first frost

The draft plants garlic 6 to 2 weeks *before* the first frost. Three sources from two extension
services say 1 to 2 weeks *after* the first **killing** frost, and Maryland's calendar fits that.
The search that found these also turned up a Colorado county newsletter saying 6 to 8 weeks before
the first frost, which wasn't read and isn't used.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **1 to 2 weeks after the first frost** | One crop | Sunfleck's first frost is the typical first frost, not a killing frost (about −2°C), which usually comes a little later. Planting a week or two after the typical date is close, and errs early |
| B | Keep 6 to 2 weeks before | None | Against every source that could be read; garlic planted early can sprout before winter, which UMN-GAR warns about |

**Recommended: A.**

### 3. Days to come up

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Both tables above:** the indoor crops widened to span both sources, and `germination_days` added to 10 crops sown outdoors, mostly from CSU-VPG alone | Values on 19 crops; no app change, as "Nothing yet?" already reads them | One source for most crops sown outdoors, as MO-SEED was for part 1 |
| B | Only where two sources agree (radish, sunflower, and the indoor crops) | Fewer values | Carrots and coriander keep getting "Nothing yet?" a week too early |

**Recommended: A,** for the same reason as part 1's decision 6: a value from one extension table
is better than the general line, which is wrong for slow crops.

### 4. Seedling light for tomatoes, peppers and aubergines

| | Option | Scope | Risk |
|---|---|---|---|
| A | **Keep 12 for every seedling,** now within two sources for most crops | None, apart from the second source in `seedlings.yaml` | Below both sources for tomatoes and peppers: a spot at 12 to 15 is called bright enough for them when the sources say it isn't |
| **B** | **15 for tomato, pepper and aubergine,** where VCH-DLI (15 to 20) and PUR-327 (15 to 18) overlap; 12 for the rest | A per-crop value: today the light rule is one value for every crop (`seedlings.yaml`, read through the taxonomy's seedling rules), so this needs a field on the crop's timing, its loading and the light check. App work, so its own PR, not a dataset patch | PUR-327 is about greenhouses in general, not seedlings; aubergine is only in VCH-DLI. A grow light is suggested a little more often for these three |

**Recommended: B,** now that two sources agree, which is the rule this review follows. The
difference is small in practice: a windowsill in late winter is usually far below both numbers.
If the maintainer would rather not add a per-crop value yet, A is safe to keep for 2027, and B can
wait for a third source that's about seedlings.

### 5. New crops

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **All five:** sweet corn, winter squash and pumpkin, watermelon, turnip and parsnip, whose timing and days to harvest each now have two sources or more | Five dataset entries, with a toxicity check each | Parsnip's 100–150 days is wide, and CSU-VPG's 70 is left out |
| B | **Three:** sweet corn, winter squash and pumpkin, and turnip; watermelon and parsnip later | Three entries | Watermelon and parsnip wait, although their sources now agree |
| C | None now | None | People growing these crops get no sowing dates |

**Recommended: A.** Leeks wait for [onions and leeks from seed](#noted-for-later).

### 6. Flowers sown straight in the garden

CSU-ANN says cosmos, zinnia, marigold and nasturtium are "best suited for direct seeding in garden
two weeks prior to the average frost-free date". UMN-MARI says marigolds can be sown outdoors once
the soil is at 65°F (18°C). The dataset sows the first three indoors, and a crop can only have one
sequence of steps.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **Keep sowing them indoors** in the dataset, and say in the Care guide's words that they can also be sown outdoors after the last frost | App text | People who sow outdoors get reminders to sow indoors |
| B | A choice of sequences per crop (indoors, or outdoors) | A schema change and app work, as for autumn sowing | More work, which autumn sowing would share |

**Recommended: A** for now, and B together with autumn sowing, if it's done. Nasturtium stays
sown outdoors, after the frost, as the two other sources say.

## Noted for later

- **Autumn sowing** ([decision 1](#1-the-end-of-a-sowing-window)): both calendars give dates, and
  USU-DATES has a list of crops for a fall harvest.
- **Onions and leeks from seed:** started indoors 10 to 12 weeks before planting out (UMN-ONI), in
  February in Maryland (UMD-WHEN), and 8 to 15 weeks in part 1's sources. A crop can only have one
  sequence of steps, so this needs [decision 6](#6-flowers-sown-straight-in-the-garden)'s option B,
  or a separate entry.
- **A second source in weeks** for runner bean, rocket and chives: the RHS gives months without a
  frost date.
- **Days to harvest for cucumbers and courgettes from planting out,** and a second source for
  melons: every source found counts these from sowing outdoors, except UW-1989 for melons.

## What couldn't be read

Clemson's pages now refuse automated reading (HTTP 403), as do Michigan State's. The University of
Georgia's publication page for C1035 now sends readers to another site, which isn't reachable from
this environment (UGA-WAT was read from a county office's copy instead). Oregon State, New Hampshire
and the Old Farmer's Almanac aren't reachable either. Minnesota's older per-crop pages (lettuce,
spinach, carrots, beets) have moved, and their new addresses weren't found.

A search suggested Purdue's HO-303-W was about light for transplants. It's *Seasonal Daily Light
Integrals Across Indiana* (Maynard, 2019): how much sunlight there is through the year, not how
much seedlings need. So it isn't a source for
[decision 4](#4-seedling-light-for-tomatoes-peppers-and-aubergines), and wasn't read further (it's a
free download, but only after placing an order).

## Sources

All accessed on 2026-12-04. Keys used in part 1 (MO-SEED, PURDUE, CSU-ANN, ILL-HERB) are as listed
there.

| Key | Source |
|---|---|
| CSU-VPG | *Vegetable Planting Guide* (2024, updated 2026). Colorado State University Extension. <https://extension.colostate.edu/resource/vegetable-planting-guide/> |
| USU-DATES | *Suggested Vegetable Planting Dates for Utah* (January 2018, revised May 2025). Utah State University Extension. <https://extension.usu.edu/yardandgarden/research/suggested-vegetable-planting-dates-for-utah> |
| ILL-COOL | Enroth, C. *Starting a Garden: Cool-Season Vegetables* (26 March 2020). Illinois Extension. <https://extension.illinois.edu/blogs/good-growing/2020-03-26-starting-garden-cool-season-vegetables-and-my-top-5-cool-season-crops> |
| UMN-VEG | Weisenhorn, J., V.A. Fritz and R. Trott. *Planting the vegetable garden* (reviewed 2026). University of Minnesota Extension. <https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/planting-the-vegetable-garden> |
| UMD-WHEN | *When to Plant Vegetables* (updated 1 December 2026), with the *Vegetable Planting Calendar for Central Maryland* by C. Carlson. University of Maryland Extension. <https://extension.umd.edu/resource/when-plant-vegetables> |
| MO-CAL | Trinklein, D.H. *Vegetable Planting Calendar* (G6201, reviewed 2016 and 2017). University of Missouri Extension. <https://extension.missouri.edu/publications/g6201> |
| UMN-BEAN | *Growing beans in home gardens* (reviewed 2024). University of Minnesota Extension. <https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-beans> |
| UMN-PEA | *Growing peas in home gardens* (reviewed 2024). University of Minnesota Extension. <https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-peas> |
| UMN-RAD | *Growing radishes* (reviewed 2024). University of Minnesota Extension. <https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-radishes> |
| UMN-ONI | *Growing onions* (reviewed 2024). University of Minnesota Extension. <https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-onions> |
| UMN-GAR | *Growing garlic in home gardens* (reviewed 2026). University of Minnesota Extension. <https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-garlic> |
| UMN-DILL | *Growing dill* (reviewed 2026). University of Minnesota Extension. <https://extension.umn.edu/vegetables/growing-dill> |
| UMN-HERB | *Growing herbs* (reviewed 2026). University of Minnesota Extension. <https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-herbs> |
| UMN-SUN | *Sunflowers* (reviewed 2026). University of Minnesota Extension. <https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/sunflowers> |
| UMN-MARI | *Marigolds* (reviewed 2026). University of Minnesota Extension. <https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/marigolds> |
| UMN-IMP | *Impatiens* (reviewed 2026). University of Minnesota Extension. <https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/impatiens> |
| ILL-GAR | Swihart, E. *Ready, Set, Garlic!* (9 October 2026). Illinois Extension. <https://extension.illinois.edu/blogs/good-growing/2026-10-09-ready-set-garlic> |
| ILL-GARLIC | *Garlic*. Illinois Extension, Herb Gardening. <https://extension.illinois.edu/herbs/garlic> |
| ILL-CIL | *Cilantro*. Illinois Extension, Herb Gardening. <https://extension.illinois.edu/herbs/cilantro> |
| ILL-DILL | *Dill*. Illinois Extension, Herb Gardening. <https://extension.illinois.edu/herbs/dill> |
| ILL-NAS | *Nasturtium*. Illinois Extension, Herb Gardening. <https://extension.illinois.edu/herbs/nasturtium> |
| ILL-CHIV | *Chives*. Illinois Extension, Herb Gardening. <https://extension.illinois.edu/herbs/chives> |
| USU-CIL | *Cilantro/Coriander in the Garden* (August 2018, peer-reviewed fact sheet). Utah State University Extension. <https://extension.usu.edu/yardandgarden/research/cilantro-coriander-in-the-garden> |
| USU-SUN | *Sunflower Cut Flower Production in Utah*. Utah State University Extension. <https://extension.usu.edu/productionhort/research/sunflower-cut-flower-production-in-utah> |
| UMD-CIL | *Cilantro/Coriander* (updated 20 February 2023). University of Maryland Extension. <https://extension.umd.edu/resource/cilantrocoriander> |
| UMD-DILL | *Dill* (updated 20 February 2023). University of Maryland Extension. <https://extension.umd.edu/resource/dill> |
| UMD-NAS | *Nasturtium* (updated 20 February 2023). University of Maryland Extension. <https://extension.umd.edu/resource/nasturtium> |
| UMD-CHIV | *Chives* (updated 29 April 2024). University of Maryland Extension. <https://extension.umd.edu/resource/chives> |
| PSU-DILL | *Herb Garden Plants: Dill*. Penn State Extension. <https://extension.psu.edu/herb-garden-plants-dill> |
| MO-SUN | *Growing Sunflowers* (YM102). University of Missouri Extension. <https://extension.missouri.edu/publications/ym102> |
| RHS-RUN | *How to grow runner beans* (2026). Royal Horticultural Society. <https://www.rhs.org.uk/vegetables/runner-beans/grow-your-own> |
| UW-1989 | Harrison, H.C. *The Vegetable Garden* (A1989, 1996, reprinted 2004). University of Wisconsin–Extension. <https://hort.extension.wisc.edu/files/2023/12/A1989.pdf> |
| UGA-WAT | Florkowska, M. and R.R. Westerfield. *Home Garden Watermelon* (Circular 1035, reviewed July 2022). University of Georgia Extension. <https://site.extension.uga.edu/colquittag/files/2023/10/watermelon.pdf> |
| PUR-327 | Nemali, K. *Temperature Control in Greenhouses* (HO-327-W, February 2021). Purdue Extension. <https://www.extension.purdue.edu/extmedia/HO/HO-327-W.pdf> |
| RHS-ROC | *How to grow rocket* (2026). Royal Horticultural Society. <https://www.rhs.org.uk/vegetables/rocket/grow-your-own> |
| RHS-CHIV | *How to grow chives* (2026). Royal Horticultural Society. <https://www.rhs.org.uk/herbs/chives/grow-your-own> |
| RHS-PARS | *How to grow parsnips* (2026). Royal Horticultural Society. <https://www.rhs.org.uk/vegetables/parsnips/grow-your-own> |
| VCH-DLI | Wuetcher, L.T. and W.G. Owen. *Managing Daily Light Integral to Improve Vegetable Transplant Quality* (11 March 2025, Vegetable Crops Hotline issue 749). Purdue University. <https://vegcropshotline.org/article/managing-daily-light-integral-to-improve-vegetable-transplant-quality/> |

## What changed in the update

Read after the first version of this review was merged: three sites newly reachable here
(Wisconsin, Georgia and Purdue's factsheets) and three more RHS pages.

- **Watermelon's days to harvest** now have three sources (UW-1989, UGA-WAT, CSU-VPG): 75–90.
- **Parsnip's days to harvest** have four, three of them at 100 days or more: 100–150. Its days to
  come up have a second source (RHS-PARS): 14–30.
- So [decision 5](#5-new-crops) now recommends all five new crops.
- **Seedling light:** a second source (PUR-327) for 15 or more for tomatoes and peppers, so
  [decision 4](#4-seedling-light-for-tomatoes-peppers-and-aubergines) now recommends B.
- **Days to harvest:** UW-1989 is a third column; aubergine and potato are now confirmed, and melon
  has one source that counts from planting out.
- **Rocket and chives:** the RHS agrees with both drafts, in months. Chives now have a source of
  their own, and rocket's days to harvest one.

## Decided

On 2026-12-04, by the maintainer: **every decision as recommended.**

| Decision | Chosen | Applied |
|---|---|---|
| 1. The end of a sowing window | **A:** end the spring windows where the calendars do | In this dataset patch: carrot 2 weeks before to 6 after, lettuce 4 before to 6 after, radish 4 before to 3 after |
| 2. Garlic | **A:** 1 to 2 weeks after the first frost | In this dataset patch |
| 3. Days to come up | **A:** both tables | In this dataset patch: `germination_days` on 19 crops |
| 4. Seedling light | **B:** 15 mol/m²/day for tomato, pepper and aubergine, 12 for the rest | VCH-DLI added to `seedlings.yaml`'s sources in the dataset patch. The per-crop value, `seedling_dli` on a crop's timing, in its own PR (dataset 2026.12.6) |
| 5. New crops | **A:** sweet corn, winter squash and pumpkin, watermelon, turnip and parsnip | In their own PR, as whole dataset entries with a toxicity check: [below](#the-new-crops-entries-decision-5) |
| 6. Flowers sown straight in the garden | **A:** keep sowing them indoors, and say in the Care guide that they can also be sown outdoors after the last frost | In its own PR: `also_sow_outdoors` on cosmos, zinnia and French marigold (dataset 2026.12.7), and a sentence in the Care guide, in English and Spanish |

### The new crops' entries (decision 5)

Added in dataset 2026.12.5, with the timings and days to harvest above, and days to come up from
CSU-VPG (parsnip's from CSU-VPG and RHS-PARS). Each was checked as the
[README](../data/care/README.md#toxicity-to-pets) asks, on 2026-12-04:

| Crop | Care profile | Pets | People | Spanish name (Wikidata) |
|---|---|---|---|---|
| Sweet corn (*Zea mays*, new genus) | Fruiting vegetable | Not in the ASPCA's lists; NC State says nothing about pets. Unknown | Nothing at NC State or the RHS | *maíz* |
| Winter squash and pumpkin (*Cucurbita maxima*) | Fruiting vegetable (the genus's) | The ASPCA lists its squashes as non-toxic, which isn't recorded (only "toxic" is). Unknown | Nothing | *calabaza*, *zapallo* |
| Watermelon (*Citrullus lanatus*, new genus) | Fruiting vegetable | Not in the ASPCA's lists; nothing at NC State. Unknown | Nothing | *sandía* |
| Turnip (*Brassica rapa*) | Root vegetable (the genus is leafy) | Not in the ASPCA's lists; NC State (Rapifera Group) names horses only. Unknown | Nothing | *nabo* |
| Parsnip (*Pastinaca sativa*, new genus) | Root vegetable | Not in the ASPCA's lists. NC State tags it "problem for cats" and "for dogs", but its text says nothing about pets, so, as for *Rhaphidophora*, it stays unknown | **Skin:** NC State, "Causes skin to become light sensitive, leading to severe burns and blisters" (furanocoumarin); the RHS, "skin irritant". The RHS also says "harmful if eaten", but NC State lists every part except the root, which is what's eaten, so `if_eaten` isn't recorded, as the README's rule for food crops says | *chirivía* (Wikidata: "Chirivia") |

Wikidata gives *maíz* for *Zea mays*, but not *maíz dulce*, so only *maíz* is used.

Also in this dataset patch: onion's days to harvest (100–120), and `sources` on every crop
confirmed above. Chives, rocket and runner bean stay drafts without sources, and a comment marks
the drafts left in checked timings (the herbs' days to harvest, and cucumber's, melon's and
courgette's).
