# Content review: the tips for 2.3 Tulip

The words 2.3 Tulip teaches with, proposed for the maintainer to approve before the code that
shows them, as the [plan](tulip-plan-2026-12.md) says. Like the
[seed-starting review](care-review-2026-11-seed-starting.md), each tip is checked against at
least two sources that can be cited and written in our own words. Tips with only one source are
left out or written so they don't depend on it, and marked.

1. [The first weeks with a new plant](#the-first-weeks-with-a-new-plant) (B3)
2. [Going away](#going-away) (C2)
3. [When to repot](#when-to-repot) (C5)
4. [Fertilizing after a repot](#fertilizing-after-a-repot) (C5): **not proposed**, the sources
   don't agree

None of these is a value the prediction engine uses, so nothing goes into `data/care/`: the
wording is app text in `en.json`, translated with the app, and this document keeps the sources.

- **Checked:** 2026-12-02, in two rounds, with the extension sites this environment could reach.
  Several others couldn't be read (see [what couldn't be read](#what-couldnt-be-read)).
- Pages were read and written about in our own words. Only short phrases are quoted, to show
  the wording a tip rests on.

## Sources

| Key | Source |
|---|---|
| ILL-START | University of Illinois Extension, [Get started (houseplants)](https://extension.illinois.edu/houseplants/get-started) |
| ILL-REPOT | University of Illinois Extension, [Repotting](https://extension.illinois.edu/houseplants/repotting) |
| MO-G6510 | University of Missouri Extension, [Caring for Houseplants (G6510)](https://extension.missouri.edu/publications/g6510) |
| MO-AWAY | University of Missouri Extension, [Vacation planning includes plant care](https://extension.missouri.edu/news/vacation-planning-includes-plant-care) (2023) |
| CSU-PESTS | Colorado State University Extension, [Managing houseplant pests](https://extension.colostate.edu/resource/managing-houseplant-pests/) |
| CLEM-PESTS | Clemson HGIC, [Common houseplant insects and related pests](https://hgic.clemson.edu/factsheet/common-houseplant-insects-related-pests/) |
| CLEM-JADE | Clemson HGIC, [Jade plant](https://hgic.clemson.edu/factsheet/jade-plant/) |
| UMN-PESTS | University of Minnesota Extension, [Managing insects on indoor plants](https://extension.umn.edu/product-and-houseplant-pests/insects-indoor-plants) |
| UMN-SPRING | University of Minnesota Extension, [Spring houseplant care](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/houseplants/spring-houseplant-care) |
| UMN-CONT | University of Minnesota Extension, [Fertilizing and watering container plants](https://extension.umn.edu/managing-soil-and-nutrients/fertilizing-and-watering-container-plants) |
| PSU-REPOT | Penn State Extension, [Repotting houseplants](https://extension.psu.edu/repotting-houseplants) (read only in part, see below) |
| RHS-AWAY | Royal Horticultural Society, [Houseplants: holiday care](https://www.rhs.org.uk/plants/types/houseplants/holiday-care) |

## The first weeks with a new plant

One tip at a time, by the plant's week since it arrived (decision 3 of the plan). Proposed
wording, then what it rests on.

### Week 1: settling in

> **Settling in.** A new home has less light and drier air than a greenhouse, so a few yellow or
> dropped leaves in the first weeks are normal. Keep {{plant}} away from your other plants for 2
> to 3 weeks, in case it brought pests, and hold off fertilizing for now: it was fed well before
> you got it.

- **Leaves dropping or yellowing is normal at first:** ILL-START ("plants drop some leaves or
  some leaves may yellow, when first brought into a new environment", and it "should not last
  more than a few weeks"); MO-G6510 (lower leaves yellowing and dropping "when a new plant is
  moved from a greenhouse to a low-light, low-humidity environment"). **Two sources.**
- **Keep it apart, 2 to 3 weeks:** ILL-START ("2-3 weeks"); CSU-PESTS ("at least three weeks");
  UMN-PESTS ("one to two weeks"); CLEM-PESTS ("six weeks"). They range from 1 to 6 weeks; 2 to 3
  is where most of them meet, and it's ILL-START's own wording. **Four sources,** with the range
  chosen.
- **No fertilizer yet:** ILL-START ("do not fertilize at this time, since the plant is adjusting
  to lower light and humidity"); MO-G6510 (new plants "have been well fertilized in the
  greenhouse" and "seldom need additional fertilizer for a few weeks"). **Two sources.**
- **Left out: "don't repot yet".** The roadmap's example. MO-G6510 says so ("repotting
  immediately puts added strain on the plant"; new plants "seldom need immediate repotting"),
  but no second source we could read does. It can be added if the maintainer has one.

### Week 2: checking the soil

> **When to water.** Before watering, push a finger into the soil. {{plant}}'s care profile says
> to {{let_dry}}, so water when it's that dry, and answer "How was the soil?": Sunfleck learns
> from it.

- `{{let_dry}}` is the profile's existing `let_dry` in words, as the plant page already says it
  ("let the top 2–3 cm dry"). The values were sourced in the care reviews; this tip only says to
  check before watering, which every care profile's sources do. **No new claim.**

### Week 3: looking for pests

> **A look for pests.** Look closely at the stems and under the leaves, where most pests hide:
> for tiny insects, webbing, sticky spots or eggs. Doing it now catches anything that came with
> {{plant}} before it spreads. [Log a check for pests]

- **Check new plants, under the leaves:** CLEM-PESTS ("Pay particular attention to the
  undersides of leaves, where pests are most often found", about once a week); UMN-PESTS
  ("Inspect tops and undersides of leaves for insects, webbing, holes and eggs"); CSU-PESTS (a
  careful inspection at the end of the time apart). **Three sources.**
- "Sticky spots": CLEM-PESTS and UMN-PESTS both name honeydew from aphids, mealybugs and scale.

### Week 4: what Sunfleck has learned

> **What Sunfleck has learned.** {{count}} answers to "How was the soil?" so far:
> {{just_right}} just right, {{too_dry}} too dry, {{still_wet}} still wet. Each answer moves
> {{plant}}'s next watering a little.

Or, with no answers yet: "No answers to "How was the soil?" yet. They're how Sunfleck learns
{{plant}}'s watering." **No new claim:** it describes Sunfleck's own data.

## Going away

Under the three groups on the going-away page (decisions 1 and 2 of the plan):

> - **Water well the day before you go,** until water runs out of the bottom of the pot.
> - **Move plants out of direct sun,** or to a cooler room, so they dry out more slowly.
> - **Most plants manage a few days on their own.** For longer than a week or two, ask someone
>   to water: a plant sitter link shows them what's due.

- **Water well before leaving:** RHS-AWAY ("a thorough watering before going away may be
  sufficient" for short absences); MO-AWAY ("give your plants a deep, thorough watering").
  **Two sources.**
- **Out of direct sun, or a cooler room:** RHS-AWAY ("Moving them to a cooler room or away from
  a bright window will help prevent them drying out"); MO-AWAY ("Place indoor plants out of
  direct sunlight"). **Two sources.** RHS-AWAY also says that in winter, a window can get too
  cold; "a cooler room" is not said for winter, so the wording keeps to "out of direct sun".
- **A few days, then someone to water:** RHS-AWAY ("Most houseplants will tolerate a few days'
  absence", and for "longer than a couple of weeks" a neighbour, friend or relative to water);
  MO-AWAY (arrange "a reliable neighbor or plant sitter"). **Two sources.** "A week or two"
  follows RHS-AWAY's two thresholds (a week for "creative measures", a couple of weeks for a
  person).
- **Left out:** grouping plants together (MO-AWAY says so, but so a sitter can reach them, and no
  second source says it), and not fertilizing before leaving (no source).

## When to repot

Behind **When to repot?** next to the plant's pot (decision 6 of the plan):

> **Signs it's time:**
> - Roots coming out of the drainage holes, or showing on top of the soil.
> - Roots circling tightly inside the pot, with little soil left.
> - The soil dries out much faster than it used to, or the plant wilts between waterings.
> - New leaves come out smaller than before.
>
> **No signs, no need:** some plants need a new pot every year, others not for many years.
> **Best in spring,** as the plant starts growing. **Choose a pot only a little bigger:**
> about 2.5 to 5 cm (1 to 2 inches) wider.

- **Roots through the drainage holes:** ILL-REPOT ("Roots begin to grow through the drainage
  holes"); UMN-SPRING ("Roots growing through drainage holes"); ILL-START (roots "seen at the
  soil surface"). **Three sources.**
- **Roots filling the pot, circling:** ILL-REPOT ("The soil mass is filled with roots");
  UMN-SPRING ("Roots circling tightly inside the pot"). **Two sources.**
- **Dries fast, wilts between waterings:** UMN-SPRING ("Soil that dries out unusually fast");
  ILL-REPOT ("The plant wilts between normal waterings"). Two sources, for two related signs;
  PSU-REPOT also asks whether the mix "dries out very quickly", but only in a summary we couldn't
  check against the page. **Two sources** for the line as a whole.
- **Smaller new leaves:** ILL-REPOT ("New leaves are smaller than normal"). **One source,** and
  PSU-REPOT's slowed growth only in the summary. Proposed to keep, as the fourth sign of a set
  that is otherwise sourced twice; easy to drop.
- **Only when needed, no fixed years:** ILL-REPOT ("Some plants may need re-potting each year
  while others may not need it for many years"); UMN-SPRING ("only when a plant truly needs
  it"). **Two sources.** No source gives a number of years, so Sunfleck shows when it was last
  repotted, as a fact, and suggests no interval.
- **Spring, as growth starts:** ILL-REPOT ("when the plant is actively growing", "spring or
  early summer"); UMN-SPRING ("Spring is the best time to repot"); CLEM-JADE ("do it as new
  growth starts"). **Three sources.**
- **A pot only a little bigger:** ILL-START ("1-2 inches larger in diameter"); UMN-SPRING ("just
  one size larger"). **Two sources;** the centimetres are our conversion.

## Fertilizing after a repot

**Not proposed.** The roadmap's pause in fertilizing after a repot was planned "if the sources
agree on how long". They don't:

- CLEM-JADE: "Wait four months before feeding repotted plants", for jade plants, which are fed
  only every three to four months anyway.
- UMN-CONT: start fertilizing "between two to six weeks after planting a container", about new
  outdoor containers, and notes that potting mix with fertilizer in it leaches over time.
- UMN-SPRING: fresh potting mix "provides better drainage, oxygen, and nutrients", with no wait.
- A Colorado State Extension blog post: one gardener waits "a couple weeks". Not guidance.
- Shops and blogs (not cited): three weeks, a month, four to six weeks, six to eight weeks.

No two say the same thing for houseplants in general. So the plan's decision 5 is **wait for
sources**: a houseplant book or a botanic garden's guide that the maintainer trusts, and a second
that agrees, would be enough to add the pause later.

## What couldn't be read

These hosts weren't reachable from this environment, or the page had moved: Purdue (repotting,
bringing houseplants indoors), Montana State, UNL Lancaster (fertilization), Montréal's Espace
pour la vie (fertilizing indoor plants), UF/IFAS (vacation plant care), NC State Pender County
(houseplants while vacationing), Missouri IPM (acclimatization), Rutgers' copy of Penn State's
"Caring for houseplants", and RHS and UMN pages on repotting that returned "not found". Penn
State's pages (repotting, pests, bringing plants indoors) loaded only their menus; their content
came as a summary, so they're cited only where another source says the same. Any of these may
add to or change a tip; none was needed for what's proposed.

## Decided

On 2026-12-02, the maintainer asked for 2.3 to go ahead with the recommendations, to be reviewed
in the PRs: **the tips as proposed above**, without "don't repot yet", grouping plants, or a
pause in fertilizing after a repot.
