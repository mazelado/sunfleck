# Care profile review: fertilizer strength, November 2026

Part of 1.5 Orchid ([plan](fertilizer-plan-2026-11.md), decision 4). The roadmap's advice is
"half strength, monthly while growing". The dataset already has how often and when to stop, but
not how strong. This review checks what the sources say about strength for all 31 profiles. It was
**for the maintainer to decide on**: the decisions are [at the end](#decided-2026-11-28), and
were applied in dataset 2026.11.10.

- **Field proposed:** an optional `fertilizing.strength`, one of `full`, `half` or `quarter`,
  for liquid and soluble feeds. When it's missing, **Why?** says nothing about strength for
  that plant (but see [decision 4](#decisions-for-the-maintainer)).
- **Checked:** 2026-11-28. Every source cited by the two earlier reviews
  ([part 1](care-review-2026-11.md), [part 2](care-review-2026-11-part-2.md)) was read again,
  only for what it says about strength, plus five general extension pages. Written in our own
  words. Only a few short phrases are quoted, to show the wording a value rests on.

## How strength was read

- **A number** ("half strength", "half the recommended rate", "one quarter strength") gives that
  strength.
- **"Follow the label"** ("the dose rate recommended on the packaging", "the dilution rates on
  the product") is read as `full`: the label's dose *is* full strength. See decision 1.
- **Words without a number** ("dilute", "sparingly", "lightly", "light feeding", "weak") say
  "less than the label" but not how much. They count as agreeing with a source that gives
  `half` or `quarter`, never on their own. See decision 2.
- **A value is proposed** only when at least two sources agree and at least one gives a number
  or the label. That's the rule the earlier reviews used: at least two sources for each value.
- **Granules and rates per square metre** (e.g. 70 g/m² for roses in borders) aren't
  strengths. They're left out.
- **Strength is about the interval the profile already has.** A source that gives a weaker mix
  for feeding at *every* watering (AOS, ILL-CONT) is read at the interval nearest the profile's.

## Summary

| Result | Profiles |
|---|---|
| **Proposed** (two or more sources agree) | `succulent` half, `bromeliad` half, `forest_cactus` half, `semi_succulent_epiphyte` half, `easy_foliage` full, `spring_bulb` full, `temperate_shrub` full |
| **For the maintainer to decide** (sources disagree, or no number at the profile's interval) | `epiphytic_orchid`, `begonia_gesneriad`, `humid_tropical_foliage`, `bedding_annual`, `leafy_herb` |
| **One source only** (decision 3) | `citrus` half, `desert_cactus` half, `tropical_fern` half, `indoor_tree` full, `shade_bedding` full |
| **Not sourced:** no source says anything about strength | `tropical_aroid`, `dracaena`, `indoor_palm`, `low_light_tough`, `air_plant`, `mediterranean_herb`, `rosemary`, `fruiting_vegetable`, `leafy_vegetable`, `root_vegetable` |
| **Not fertilized** (`fertilizing: null`), so no strength | `bog_carnivore`, `tropical_pitcher_plant`, `shade_perennial`, `sun_perennial` |

Most sources say how often to feed, and nothing about how strong. That's why ten profiles have
no source, and why a general note (decision 4) matters more than any single value.

## Proposed

| Profile | Sources | Proposed |
|---|---|---|
| `succulent` | Cacti and succulents in pots, half the recommended rate (UMN). Aloe vera at half strength, sparingly (RHS-U) | `half` |
| `bromeliad` | Half strength, monthly in spring and summer, for bromeliads with a central cup (RHS-B, and the aechmea in RHS-U). A third to half strength (UF1, as read for [part 1](care-review-2026-11.md#bromeliad-guzmania); it couldn't be read again this time) | `half` |
| `forest_cactus` | Christmas cactus at half strength, monthly in summer (UMN-HOL). Epiphyllum fed sparingly (RHS-EPI) | `half` |
| `semi_succulent_epiphyte` | Peperomia at half strength, every two weeks from April to October (RHS-PEP). Hoya needs only light feeding (RHS-HOY) | `half` |
| `easy_foliage` | Pilea and indoor ivy: follow the dilution on the product (RHS-PIL, RHS-IVY). Spider plant, tradescantia: nothing on strength (RHS-SPI, NCSU-CHL, NCSU-TRA) | `full` |
| `spring_bulb` | Daffodils, bulbs in general and tulips: follow the dose on the packaging (RHS-DAF, RHS-BUL, RHS-TUL) | `full` |
| `temperate_shrub` | Camellias and box in containers: follow the dose on the packet (RHS-CAM, RHS-BOX). Rhododendrons: don't go over the maker's amount (RHS-RHO) | `full` |

## For the maintainer to decide

| Profile | Sources | Options |
|---|---|---|
| `epiphytic_orchid` | One quarter strength *at every watering*, or "weak" twice a month (AOS). Lightly but regularly (RHS-O) | **A.** Leave it unset: at the profile's 14 days, AOS says "weak" without a number. B. `quarter`, reading "weak" as AOS's own quarter strength |
| `begonia_gesneriad` | Streptocarpus at half strength (RHS-STR). African violets: a dilute feed (RHS-AFV). Begonias: the dose on the packaging (RHS-BEG) | **A.** `half`: two of three, and they're the gesneriads, which the profile is mostly for. B. Leave it unset, as the sources disagree |
| `humid_tropical_foliage` | Fittonia at half strength (RHS-FIT). Alocasia: the dose on the packaging (RHS-ALO). Calathea, maranta: nothing (RHS-CAL, NCSU-MAR) | **A.** Leave it unset: one says half, one full. B. `half` |
| `bedding_annual` | Hanging baskets every two weeks at half strength (CLEM-HB). Containers every two weeks at the label's dose, or at half strength *at every watering* (ILL-CONT). Pelargoniums every 10–14 days as the packet says (RHS-PEL). Geraniums in outdoor containers at half strength at every watering (UMN-GER) | **A.** Leave it unset: at the profile's 14 days, two say full and one says half. B. `full`, the two that match the interval. C. `half` |
| `leafy_herb` | Herbs in containers at half strength, every six weeks indoors (UMN-HERB, where the profile's 42 days came from). Herbs indoors every two weeks as the label says (ILL-H) | **A.** `half`: it goes with the 42-day interval, which comes from the same source. B. Leave it unset |

## One source only

| Profile | Source | Proposed |
|---|---|---|
| `citrus` | Citrus indoors at half the recommended strength (UMN-CIT). RHS-CIT and NCSU-CIT say nothing on strength | see decision 3 |
| `desert_cactus` | Cacti at half the recommended rate (UMN). RHS-CAC and NCSU-MAM say nothing | see decision 3 |
| `tropical_fern` | Ferns at half strength, sparingly, only while growing (UMN-FERN). RHS-FERN and NCSU-NEP say nothing | see decision 3 |
| `indoor_tree` | Avocado: the dose on the packet (RHS-A). *Dracaena* (NCSU-D) says nothing, and UF3 couldn't be read | see decision 3 |
| `shade_bedding` | Busy Lizzies: as the label says (RHS-IMP). UMN-IMP says nothing | see decision 3 |

## Not sourced

None of these profiles' sources says anything about strength, only how often (or nothing about
feeding at all): `tropical_aroid` (NCSU, PSU; UF2 couldn't be read), `dracaena` (NCSU-D; UF3
couldn't be read), `indoor_palm` (NCSU-CHA, NCSU-HOW, NCSU-RHA, RHS-CHA, RHS-PALM),
`low_light_tough` (NCSU-ZZ, NCSU-SAN, RHS-SAN, RHS-ASP), `mediterranean_herb` (RHS-L, NCSU-R,
ILL-R), `rosemary` (RHS-R, NCSU-R, ILL-R), `fruiting_vegetable` (RHS-TOM, RHS-PEPR),
`leafy_vegetable` (RHS-LET, RHS-SPN, UMN-COOL) and `root_vegetable` (RHS-CAR, RHS-RAD,
RHS-BEE).

`air_plant`: RHS-AIR gives one quarter strength, but only for seedlings grown from seed, not for
the air plants people buy. NCSU-T says nothing.

## Decisions for the maintainer

1. **"Follow the label" counts as `full`.**
   **A (recommended):** yes, since the label's dose is what full strength means. Scope: three
   proposals rest on it (`easy_foliage`, `spring_bulb`, `temperate_shrub`), and two
   one-source profiles would too (`indoor_tree`, `shade_bedding`) if decision 3 is B. Risk: a houseplant feed's label is
   already meant for houseplants, so "full" can sound stronger than it is. Sunfleck says
   "full strength (as on the label)" to make that clear.
   B: no, the label only counts as "not stated". Those profiles stay unset.
2. **Words without a number count only as agreeing with a number** (see How strength was read).
   **A (recommended):** as described. Scope: `forest_cactus` and `semi_succulent_epiphyte` rest
   on it. Risk: small, as the words all point the same way as the number.
   B: words never count, so those two profiles need a second source with a number.
3. **One source only.**

   | | Option | Scope | Risk |
   |---|---|---|---|
   | **A** | **Leave them unset;** **Why?** shows the general note instead (decision 4) | Five profiles unset | None. It keeps the rule of two sources |
   | B | Set them from the one source | Five more values | A value with one source, against the rule the reviews have followed |
   | C | Count the general pages (decision 4) as the second source | Three more values (`citrus`, `desert_cactus`, `tropical_fern`, all `half`) | The general pages aren't about these plants, and they'd disagree with the one source for `indoor_tree` and `shade_bedding` (full), which stay unset |

   **Recommended: A.**
4. **A general note where a profile has no strength.** Five extension pages say that pot
   plants are often fed at half the label's strength: houseplants in spring (UMN-SPRING),
   geraniums indoors (UMN-GER), tropical houseplants (ILL-TROP), hanging baskets (CLEM-HB) and
   container plants fed at every watering (ILL-CONT). The plan's option B (one rule for every
   plant) was turned down, so this would be a note, clearly not advice for this plant:

   > Many extension services suggest liquid feeds at half the label's strength for plants in
   > pots. Follow the label if it says otherwise.

   **A (recommended):** show it under **Why?** for fertilizing when the profile has no strength,
   with the sources in the user guide. Scope: two translated strings. Risk: none, as long as it
   reads as general.
   B: no note. Unset profiles say nothing.
5. **The five profiles above**, each with its options (`epiphytic_orchid`, `begonia_gesneriad`,
   `humid_tropical_foliage`, `bedding_annual`, `leafy_herb`).

If decisions 1–4 are A and decision 5 goes as recommended, 9 profiles get a strength
(7 proposed, plus `begonia_gesneriad` and `leafy_herb` at `half`), 18 show the general note,
and the 4 that aren't fertilized have neither.

## Noted for later

- **The UF/IFAS publications (UF1, UF2, UF3) now redirect in a loop** for automated readers,
  so they couldn't be read again for this review. They were read for part 1. A person can still
  open them.
- **Several sources say how much to give in the ground** (e.g. roses at 70 g/m² twice a year,
  RHS-ROS; hellebores at 50–70 g/m² in spring, RHS-HEL). That's a different idea from strength,
  and could be useful for garden beds later.
- **Feeding at every watering at a weaker mix** comes up in AOS, ILL-CONT and UMN-GER. Sunfleck
  records one feeding per log, so it doesn't fit yet.

## Sources

All accessed on 2026-11-28. Copyrighted pages were read and cited, and written about in our own
words. Keys are the same as in [part 1](care-review-2026-11.md#sources) and
[part 2](care-review-2026-11-part-2.md#sources). Only the sources that say something about
strength are listed here. The others were read again and said nothing about it, as noted above.

| Key | Source |
|---|---|
| UMN | *Cacti and succulents*. University of Minnesota Extension. <https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/cacti-and-succulents> |
| UMN-CIT | *Growing citrus indoors*. University of Minnesota Extension. <https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-citrus-indoors> |
| UMN-HOL | *Holiday cacti*. University of Minnesota Extension. <https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/holiday-cacti> |
| UMN-FERN | *Growing tropical ferns indoors*. University of Minnesota Extension. <https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/tropical-ferns> |
| UMN-HERB | *Growing herbs in home gardens*. University of Minnesota Extension. <https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-herbs> |
| UMN-GER | Weisenhorn, J. *Growing geraniums as annual flowers in Minnesota* (reviewed 2026). University of Minnesota Extension. <https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-geraniums-in-minnesota> |
| UMN-SPRING | Trott, R. *Spring into houseplant care* (2 March 2026). University of Minnesota Extension. <https://extension.umn.edu/yard-and-garden-news/spring-houseplant-care> |
| ILL-CONT | *Fertilizing*. Successful Container Gardens, Illinois Extension. <https://extension.illinois.edu/container-gardens/fertilizing> |
| ILL-TROP | *Tips on caring for tropical houseplants* (2 January 2014). Illinois Extension. <https://extension.illinois.edu/blogs/flowers-fruits-and-frass/2014-01-02-tips-caring-tropical-houseplants> |
| ILL-H | *Herbs all winter: grow them indoors* (2021). Illinois Extension. <https://extension.illinois.edu/blogs/flowers-fruits-and-frass/2021-01-08-herbs-all-winter-grow-them-indoors> |
| CLEM-HB | Russ, K. and R.F. Polomski. *Hanging Baskets and Window Boxes* (HGIC 1154, 1999). Clemson Cooperative Extension. <https://hgic.clemson.edu/factsheet/hanging-baskets-window-boxes/> |
| UF1 | Park Brown, S. *Bromeliads at a Glance* (ENH1071/EP337). UF/IFAS Extension. <https://ask.ifas.ufl.edu/publication/EP337> (read 2026-11-15) |
| AOS | *Phalaenopsis Culture Sheet*. American Orchid Society. <https://www.aos.org/orchid-care/care-sheets/phalaenopsis-culture-sheet> |
| RHS-U | *Houseplants for sunlight* (RHS Urban Show 2024). Royal Horticultural Society. <https://www.rhs.org.uk/shows-events/rhs-urban-show/houseplant-profiles/houseplants-for-sunlight> |
| RHS-AIR | *Air plants*. Royal Horticultural Society. <https://www.rhs.org.uk/plants/types/houseplants/air-plants> |
| RHS-A | *How to grow avocados*. Royal Horticultural Society. <https://www.rhs.org.uk/plants/avocado/growing-guide> |
| RHS-AFV | *How to grow African violets*. Royal Horticultural Society. <https://www.rhs.org.uk/plants/african-violets/growing-guide> |
| RHS-ALO | *How to grow alocasias*. Royal Horticultural Society. <https://www.rhs.org.uk/plants/alocasia/growing-guide> |
| RHS-B | *How to grow bromeliads*. Royal Horticultural Society. <https://www.rhs.org.uk/plants/bromeliads/growing-guide> |
| RHS-BEG | *Begonias as houseplants*. Royal Horticultural Society. <https://www.rhs.org.uk/plants/begonias/houseplants> |
| RHS-BOX | *How to grow box*. Royal Horticultural Society. <https://www.rhs.org.uk/plants/box/growing-guide> |
| RHS-BUL | *How to grow bulbs*. Royal Horticultural Society. <https://www.rhs.org.uk/plants/types/bulbs/growing-guide> |
| RHS-CAM | *How to grow camellias*. Royal Horticultural Society. <https://www.rhs.org.uk/plants/camellia/growing-guide> |
| RHS-DAF | *How to grow daffodils*. Royal Horticultural Society. <https://www.rhs.org.uk/plants/daffodils/growing-guide> |
| RHS-EPI | *How to grow epiphyllum cacti*. Royal Horticultural Society. <https://www.rhs.org.uk/plants/epiphyllum/growing-guide> |
| RHS-FIT | *How to grow fittonia*. Royal Horticultural Society. <https://www.rhs.org.uk/plants/fittonia/how-to-grow-fittonia> |
| RHS-HOY | *How to grow hoya*. Royal Horticultural Society. <https://www.rhs.org.uk/plants/hoya/growing-guide> |
| RHS-IMP | *How to grow Impatiens*. Royal Horticultural Society. <https://www.rhs.org.uk/plants/impatiens/growing-guide> |
| RHS-IVY | *How to grow ivy indoors*. Royal Horticultural Society. <https://www.rhs.org.uk/plants/ivy/ivy-as-a-houseplant> |
| RHS-O | *How to grow Phalaenopsis (moth orchids)*. Royal Horticultural Society. <https://www.rhs.org.uk/plants/phalaenopsis/growing-guide> |
| RHS-PEL | *How to grow pelargoniums*. Royal Horticultural Society. <https://www.rhs.org.uk/plants/pelargonium/growing-guide> |
| RHS-PEP | *How to grow peperomia*. Royal Horticultural Society. <https://www.rhs.org.uk/plants/peperomia/how-to-grow-peperomia> |
| RHS-PIL | *How to grow pilea*. Royal Horticultural Society. <https://www.rhs.org.uk/plants/pilea/how-to-grow-pilea> |
| RHS-RHO | *How to grow rhododendrons*. Royal Horticultural Society. <https://www.rhs.org.uk/plants/rhododendron/growing-guide> |
| RHS-STR | *Streptocarpus*. Royal Horticultural Society. <https://www.rhs.org.uk/plants/streptocarpus/growing-guide> |
| RHS-TUL | *How to grow tulips*. Royal Horticultural Society. <https://www.rhs.org.uk/plants/tulip/growing-guide> |

**Couldn't be read this time:** UF1, UF2 and UF3 (UF/IFAS, a redirect loop), a University of
Minnesota *Ask Extension* page on fertilizers (refused), and the University of Wisconsin's Boston
fern page (its host couldn't be reached from this session). None of the proposals depend on
them, except that UF1 was read for part 1.

### Decided (2026-11-28)

1. **Decisions 1 to 4: A, as recommended.** "Follow the label" counts as `full`; words without a
   number only agree with a number; profiles with one source stay unset; and **Why?** shows
   the general note where a profile has no strength.
2. **Decision 5, as recommended:** `begonia_gesneriad` and `leafy_herb` at `half`;
   `epiphytic_orchid`, `humid_tropical_foliage` and `bedding_annual` left unset.
3. **Applied** in dataset 2026.11.10: `succulent`, `bromeliad`, `forest_cactus`,
   `semi_succulent_epiphyte`, `begonia_gesneriad` and `leafy_herb` at `half`, and
   `easy_foliage`, `spring_bulb` and `temperate_shrub` at `full`, each with its sources.
