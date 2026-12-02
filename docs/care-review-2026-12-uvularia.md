# Content review: what 2.4 Uvularia teaches when things go wrong

The words 2.4 Uvularia teaches with, proposed for the maintainer to approve before the code that
shows them, as the [plan](uvularia-plan-2026-12.md) says. Like the
[Tulip review](care-review-2026-12-tulip.md), each cause and tip is checked against at least two
sources that can be cited and written in our own words. Anything with only one source is left
out or marked, with a reason to keep it or not.

1. [The symptom guide](#the-symptom-guide) (B5): 12 symptoms, their causes in order, and the
   plant's data that points to each
2. [The signals](#the-signals): what Sunfleck reads from the plant's data, exactly
3. [Early warnings](#early-warnings) (C4): drying out fast, still with you, too cold, too hot
4. [A look back when a plant dies](#a-look-back-when-a-plant-dies) (C3): the words, which need
   no sources but need a careful read

The symptom guide's structure (symptoms, causes, signals, sources) goes into the care dataset as
`data/care/symptoms.yaml` (plan, decision 2). The sentences people read are app text in
`en.json`, translated with the app; this document keeps the reasoning.

- **Checked:** 2026-12-02, with the extension and RHS pages this environment could reach. Several
  others couldn't be read (see [what couldn't be read](#what-couldnt-be-read)).
- Pages were read and written about in our own words. Only short phrases are quoted, to show the
  wording a cause rests on.
- **Not medical or pest-control advice beyond the basics:** the guide names a pest and says how
  to look for it and the first, gentle step (wiping, rinsing, letting the soil dry). It never
  names a pesticide.

## Sources

| Key | Source |
|---|---|
| MO-G6510 | University of Missouri Extension, [Caring for Houseplants (G6510)](https://extension.missouri.edu/publications/g6510), "Diagnosing cultural problems" |
| UMD-DIAG | University of Maryland Extension, [Diagnose indoor plant problems](https://extension.umd.edu/resource/diagnose-indoor-plant-problems) |
| UMD-YELLOW | University of Maryland Extension, [Yellowing leaves on indoor plants](https://extension.umd.edu/resource/yellowing-leaves-indoor-plants) |
| UMD-WET | University of Maryland Extension, [Overwatered indoor plants](https://extension.umd.edu/resource/overwatered-indoor-plants) |
| UMD-WINTER | University of Maryland Extension, [Winter indoor plant problems](https://extension.umd.edu/resource/winter-indoor-plant-problems) |
| UMD-LOWLIGHT | University of Maryland Extension, [Low light impacts on indoor plants](https://extension.umd.edu/resource/low-light-impacts-indoor-plants) |
| UMD-SUN | University of Maryland Extension, [Excess light on indoor plants](https://extension.umd.edu/resource/excess-light-indoor-plants) |
| UMD-SALTS | University of Maryland Extension, [Fertilizer toxicity or high soluble salts in indoor plants](https://extension.umd.edu/resource/fertilizer-toxicity-or-high-soluble-salts-indoor-plants) |
| UMD-POTBOUND | University of Maryland Extension, [Pot-bound indoor plants](https://extension.umd.edu/resource/pot-bound-indoor-plants) |
| UMD-NUTRIENT | University of Maryland Extension, [Nutrient deficiency of indoor plants](https://extension.umd.edu/resource/nutrient-deficiency-indoor-plants) |
| UMD-GNATS | University of Maryland Extension, [Fungus gnats](https://extension.umd.edu/resource/fungus-gnats-indoor-plants) |
| RHS-POORLY | Royal Horticultural Society, [How to help a poorly houseplant](https://www.rhs.org.uk/plants/types/houseplants/how-to-help-a-poorly-houseplant) |
| RHS-LEAF | Royal Horticultural Society, [Leaf damage on houseplants](https://www.rhs.org.uk/prevention-protection/leaf-damage-on-houseplants) |
| CSU-PESTS | Colorado State University Extension, [Managing houseplant pests](https://extension.colostate.edu/resource/managing-houseplant-pests/) |
| UMN-PESTS | University of Minnesota Extension, [Managing insects on indoor plants](https://extension.umn.edu/product-and-houseplant-pests/insects-indoor-plants) |
| ILL-START | University of Illinois Extension, [Get started (houseplants)](https://extension.illinois.edu/houseplants/get-started) (from the Tulip review) |
| ILL-REPOT | University of Illinois Extension, [Repotting](https://extension.illinois.edu/houseplants/repotting) (from the Tulip review) |
| UMN-SPRING | University of Minnesota Extension, [Spring houseplant care](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/houseplants/spring-houseplant-care) (from the Tulip review) |
| PSU-FROST | Penn State Extension, [Before the first frost: bringing your plants indoors for winter](https://extension.psu.edu/before-the-first-frost-bringing-your-plants-indoors-for-winter) |
| ILL-WINTER | University of Illinois Extension, [Bringing container plants in for winter](https://extension.illinois.edu/blogs/welcome-my-jungle/2020-09-01-bringing-container-plants-winter-september-2020) (2020) |
| USU-COLD | Utah State University Extension, [Five ways to protect plants from dipping temperatures](https://extension.usu.edu/news_sections/gardening/dipping-temps) |
| CSU-FROST | Colorado State University Extension, [Frost protection and extending the growing season](https://extension.colostate.edu/resource/frost-protection-and-extending-the-growing-season/) |
| UMN-HEAT | University of Minnesota Extension, [Keep gardens thriving through the heat](https://extension.umn.edu/node/179151) |
| UCANR-HEAT | UC Master Gardeners of Solano County (UC ANR), [Caring for container plants during heatwaves](https://ucanr.edu/blog/under-solano-sun/article/caring-container-plants-during-heatwaves) |

## The symptom guide

On **What's wrong?**, you pick what you see. Each symptom lists its causes in the order below,
which is the order the sources give or, where they don't, the most common first (overwatering,
which UMD-YELLOW calls "the number one reason why indoor plants fail", and MO-G6510 the most
frequent single cause). The plant's own data then moves causes up (plan, decision 1): each cause
has the signals, from [the list below](#the-signals), that point to it.

Each cause has **What to do**, in a sentence or two. Proposed wording is in quotes; `{plant}` is
the plant's name.

### 1. Yellow lower leaves (`yellow_lower_leaves`)

| Cause | Signals | What to do |
|---|---|---|
| **Too much water** (`too_much_water`) | `soil_still_wet`, `watered_often` | "Let the top of the soil dry before watering again, and empty any water left in the saucer. If it doesn't recover, look at the roots: healthy roots are pale and firm, rotten ones dark and soft." |
| **Settling in** (`settling_in`) | `new_plant` | "A new home has less light and drier air than a greenhouse. A few yellow leaves in the first weeks are normal and should stop." |
| **Too little light** (`too_little_light`) | `low_light` | "Move {plant} closer to a window, or to a brighter one. In winter, most plants are better nearer the glass." |
| **Too little water** (`too_little_water`) | `soil_too_dry`, `watered_late` | "Water thoroughly when the soil is dry to its profile's depth, until water runs from the bottom." |
| **Hungry** (`needs_feeding`) | `not_fed` | "If light and water are right, it may need feeding. Fertilize while it's growing, at the strength on the label." |
| **Old leaves** (`old_leaves`) | none | "One lower leaf now and then, on a plant that's otherwise growing well, is just an old leaf making way. Nothing to do." |

- **Too much water:** UMD-YELLOW ("Overwatering is the number one reason… and will cause leaf
  yellowing"); UMD-WET ("wilting or yellowing of lower and inner leaves" is the primary symptom);
  MO-G6510 ("Lower leaves turn yellow and drop when touched: usually caused by overwatering");
  RHS-LEAF (too much water among the causes). Roots pale and firm, rotten dark and soft:
  UMD-DIAG ("light-colored and firm", "dark and soft"); RHS-LEAF ("brown, rotted and soft");
  RHS-POORLY ("dark, mushy roots"). Saucers: UMD-WET. **Four sources.**
- **Settling in:** MO-G6510 ("may occur when a new plant is moved from a greenhouse to a
  low-light, low-humidity environment"); ILL-START (leaves "may yellow, when first brought into a
  new environment", "should not last more than a few weeks"). **Two sources**, the same as the
  Tulip first-weeks tip.
- **Too little light:** RHS-POORLY (not enough light: "lower leaves turning yellow and falling";
  move closer to windows in winter); MO-G6510 (poor light gives "yellow foliage"); RHS-LEAF ("too
  shady a position"). **Three sources.**
- **Too little water:** RHS-POORLY ("older leaves at the base of a dry plant will often yellow and
  fall first"); RHS-LEAF ("too little water"). Water until it runs from the bottom: UMD-WET.
  **Two sources.**
- **Hungry:** MO-G6510 ("overall yellow-green color or weak growth may indicate a need for
  fertilization. However, these same symptoms may result from poor light or overwatering"),
  which is why the wording says "if light and water are right"; RHS-POORLY (plants in the same
  pot for years "quickly use up all the nutrients"); UMD-NUTRIENT ("yellow leaves and poor
  growth"). **Three sources.**
- **Old leaves:** RHS-LEAF ("It is normal for the odd lower leaf on a mature plant to yellow and
  fall", and older leaves "naturally turn brown and die back"). **One source** (two statements on
  the same page). Proposed to keep anyway: it's reassurance, not a treatment, and it's always
  last. Easy to drop.

### 2. Brown, crispy tips or edges (`brown_tips`)

| Cause | Signals | What to do |
|---|---|---|
| **Dry air** (`dry_air`) | `dry_air` | "Keep {plant} away from radiators and heating vents. Grouping plants together, or a tray of wet pebbles under the pot, raises the humidity around them." |
| **Too little water** (`too_little_water`) | `soil_too_dry`, `watered_late` | as above |
| **Too much fertilizer** (`too_much_fertilizer`) | `fed_often` | "Fertilizer salts build up in the soil, sometimes as a white crust. Flush the pot: water slowly until plenty runs out of the bottom, a few times over. Feed less often, at the label's strength." |
| **Outgrown its pot** (`root_bound`) | `soil_too_dry` | "Check for roots through the drainage holes or circling the pot. If so, repot in spring into a pot a little bigger." |
| **Cold** (`cold`) | `cold` | "Keep it away from cold windows and draughts, and from glass on cold nights." |

The brown parts don't turn green again; RHS-POORLY says to cut off leaves that are completely
brown, and the guide says so once, under the symptom: "Brown tips won't recover. Fix the cause,
and new leaves will grow without them."

- **Dry air:** RHS-POORLY ("Brown leaf tips and edges are a classic sign of low air humidity");
  RHS-LEAF ("too dry an atmosphere"); MO-G6510 (hot air from registers "often causes leaves to
  brown on the edges"; humidity trays). Grouping: RHS-POORLY. Pebble trays: MO-G6510. **Three
  sources.**
- **Too little water:** RHS-LEAF ("over or more likely under-watering"); RHS-POORLY ("brown and
  crispy leaf edges"); MO-G6510 ("Plant too dry for a short period of time"). **Three sources.**
- **Too much fertilizer:** UMD-SALTS ("browning or dieback of the leaf tips and margins", a white
  crust, flush with water); MO-G6510 ("Too much fertilizer"; occasional watering from the top
  washes out salts); UMD-DIAG ("over-fertilization, high soluble salts", "Leach soil"). **Three
  sources.**
- **Outgrown its pot:** UMD-POTBOUND (pot-bound plants show "tip dieback or marginal necrosis
  (browning)" because water runs through); ILL-REPOT and UMN-SPRING for the signs and spring
  (Tulip review). **Two sources** for the cause, three for the advice.
- **Cold:** MO-G6510 ("Plant exposed to too low temperature for short period"; cold near windows
  and curtains); RHS-POORLY (draughts cause "dry leaf edges"; cold air trapped behind curtains).
  **Two sources.**
- **Not proposed: fluoride or softened water.** MO-G6510 and UMD's pages mention them, but
  Sunfleck knows nothing about the water used, so no signal could ever point to it, and the fix
  depends on the local water. Left out rather than listed as a guess.

### 3. Drooping or wilting (`wilting`)

| Cause | Signals | What to do |
|---|---|---|
| **Too little water** (`too_little_water`) | `soil_too_dry`, `watered_late` | as above |
| **Too much water** (`too_much_water`) | `soil_still_wet`, `watered_often` | as above, with: "A plant can wilt in wet soil when its roots are rotting. Feel the soil before watering a drooping plant." |
| **Heat** (`heat`) | `hot` | "Move {plant} out of the hottest sun, and check the soil: heat alone can make a plant droop even when it's moist." |

- **Too little water:** RHS-POORLY ("Wilted leaves… are all signs that a plant isn't getting
  enough water"); UMD-DIAG ("Overwatering or lack of water"). **Two sources.**
- **Too much water:** RHS-POORLY ("Overwatering can also cause wilting, and it's easy to mistake
  this for a lack of water"); UMD-WINTER (root rots "cause wilting even when the soil is wet");
  UMD-WET. **Three sources.**
- **Heat:** RHS-POORLY ("Leaves wilting, rolling, bleaching and going crispy suggest… heat
  stress"); UMN-HEAT ("Heat alone can cause wilting even when moisture is adequate"). **Two
  sources.**
- **Not proposed: "just repotted".** No source read says wilting after a repot is normal or how
  long it lasts.

### 4. Long, thin stems, leaning to the light (`leggy`)

| Cause | Signals | What to do |
|---|---|---|
| **Too little light** (`too_little_light`) | `low_light` | "{plant} is stretching for light. Move it closer to a window or add a grow light. Stretched stems stay long; new growth will be fuller, and you can trim the long ones." |

- **Too little light:** UMD-LOWLIGHT ("spindly, lanky growth as the plant stretches towards the
  sun"; move closer or add light); RHS-POORLY ("Weak, spindly growth… signs that a plant isn't
  getting enough light"); MO-G6510 ("New leaves with long internodes: Not enough light").
  **Three sources.** "Stretched stems stay long" is how plants grow, not a claim from a source;
  trimming is from RHS-POORLY's general advice to remove what won't recover. Proposed to keep;
  the second sentence can be dropped.
- **Not proposed: too much fertilizer, or too warm.** UMD-DIAG gives "excessive fertilizer" for
  spindly growth, and MO-G6510 "temperature too high", **one source each**. With only one cause,
  the symptom's page says "Light is almost always the cause" instead of ranking.

### 5. Leaves dropping (`leaf_drop`)

| Cause | Signals | What to do |
|---|---|---|
| **Settling in** (`settling_in`) | `new_plant` | as above |
| **Too much water** (`too_much_water`) | `soil_still_wet`, `watered_often` | as above |
| **Cold** (`cold`) | `cold` | as above |
| **Too little water** (`too_little_water`) | `soil_too_dry`, `watered_late` | as above |
| **Too little light** (`too_little_light`) | `low_light` | as above |

- **Settling in:** MO-G6510, ILL-START, as for yellow leaves. **Two sources.**
- **Too much water:** MO-G6510 ("Yellowing and dropping of leaves at various levels: Overwatering,
  Poor drainage"); RHS-POORLY ("old and new leaves yellowing and dropping at the same time");
  UMD-WET ("leaf drop"). **Three sources.**
- **Cold:** MO-G6510 ("Chilling"); RHS-LEAF ("a sudden drop in temperature or exposure to
  draughts"); RHS-POORLY ("leaf droop… symptoms of cold damage"). **Three sources.**
- **Too little water:** RHS-LEAF ("entire leaves turn brown and then fall… underwatering");
  RHS-POORLY. **Two sources.**
- **Too little light:** RHS-POORLY ("lower leaves turning yellow and falling"); MO-G6510 ("Drop of
  lower leaves" among the signs of poor light or feeding). **Two sources.**

### 6. A soft, dark stem at the soil (`soft_stem`)

| Cause | Signals | What to do |
|---|---|---|
| **Rot, from too much water** (`rot`) | `soil_still_wet`, `watered_often` | "Rot spreads, and a soft stem rarely firms up. Take {plant} out of its pot: cut away dark, mushy roots and stems, and repot what's healthy in fresh mix, or root a healthy cutting. Then water less." |
| **Cold** (`cold`) | `cold` | "Cold damage shows as dark, soft stems and leaves, sometimes days later. Move it somewhere warmer, and cut the damage off once you see what has recovered." |

- **Rot:** UMD-WINTER (Phytophthora turns "lower portions of stems… black, brown or mushy";
  overwatering leads to root rots); RHS-POORLY ("stem rot and complete collapse due to
  overwatering"); UMD-DIAG ("cut out infested portions… replant remaining healthy sections. Take
  cuttings"). **Three sources.**
- **Cold:** UMD-DIAG ("Leaf or shoot blackening: Cold Injury: symptoms may continue for up to a
  week after exposure"); RHS-POORLY ("Blackened leaves, leaf droop and whole plant collapse are
  symptoms of cold damage"). **Two sources.** "Cut the damage off once you see what has
  recovered" follows RHS-POORLY's advice to keep mostly green leaves until new growth comes.

### 7. Pale, bleached or scorched patches (`scorched`)

| Cause | Signals | What to do |
|---|---|---|
| **Too much sun** (`too_much_sun`) | `high_light` | "Move {plant} back from the glass, or to a window with less midday sun. When moving a plant into more sun, or outside, do it a little at a time." |
| **Heat** (`heat`) | `hot` | as for wilting |

- **Too much sun:** UMD-SUN ("pale, bleached or faded areas" that become "brown and brittle";
  move gradually, "2 hours per day initially"); RHS-POORLY ("brown scorched patches… washed-out
  appearance"); RHS-LEAF ("too much sunshine… scorch"); UMD-DIAG ("Bleached or whitened leaves:
  Excessive light or sunburn. Acclimate plants slowly"). **Four sources.**
- **Heat:** UMN-HEAT ("bleached patches from intense sun and hot wind"); RHS-POORLY ("bleaching"
  among the signs of heat stress); UMD-SUN ("Strong sun and heat"). **Three sources.**

### 8. Sticky, shiny leaves (`sticky`)

| Cause | Signals | What to do |
|---|---|---|
| **Sap-sucking insects** (`sap_suckers`) | none | "Aphids, scale insects and mealybugs leave a sticky, shiny honeydew. Look under the leaves and along the stems for small green or black insects, brown bumps or white fluff. Keep {plant} away from your other plants, and wipe or rinse the leaves." |

- CSU-PESTS (mealybugs, soft scales and aphids "excrete large amounts of sticky honeydew"; washing
  plants); UMN-PESTS ("honeydew, a shiny, sticky substance made by aphids, mealybugs and scale
  insects"; isolate the plant; wipe leaves; spray in a shower). **Two sources.**

### 9. White, cottony fluff (`white_fluff`)

| Cause | Signals | What to do |
|---|---|---|
| **Mealybugs** (`mealybugs`) | none | "Mealybugs hide in the joints of stems and under leaves. Keep {plant} apart from your other plants, and dab each one off with a cotton swab dipped in rubbing alcohol. Check again every week: they come back from eggs." |
| **Powdery mildew** (`powdery_mildew`) | none | "A white, dusty coating on the leaves (not fluff) is a fungus. Pick off the worst leaves and give {plant} more air around it." |

- **Mealybugs:** UMD-DIAG ("Fluffy white wax: Mealybugs… a cotton swab dipped in alcohol");
  CSU-PESTS ("cottony material to lay hundreds of eggs"); UMN-PESTS ("White, powdery, waxy
  secretions"; isolate). **Three sources.** "Every week" is ours, from CSU-PESTS's crawlers
  hatching "within a few days".
- **Powdery mildew:** UMD-DIAG ("White powdery coating on leaves… Provide better air circulation
  and pick off infected leaves"); RHS-POORLY ("A white dusting on leaves suggests powdery mildew";
  ventilation). **Two sources.** Second because the symptom's name says "fluff".

### 10. Fine webs, or tiny pale dots on the leaves (`webs`)

| Cause | Signals | What to do |
|---|---|---|
| **Spider mites** (`spider_mites`) | `dry_air`, `hot` | "Spider mites are almost too small to see; they leave tiny pale dots and fine webs, often under the leaves. Rinse {plant} under the shower, every few days for a few weeks, and raise the humidity: they like it hot and dry." |

- UMD-DIAG ("Fine stippling (numerous tiny dots caused by spider mite feeding)… webbing may be
  visible. Regularly rinse plants with water"); CSU-PESTS ("white flecks", webbing; "plants placed
  in very hot, dry sites are prone"; "washing and increasing humidity… over the course of
  several weeks"). **Two sources.**

### 11. Small dark flies around the soil (`small_flies`)

| Cause | Signals | What to do |
|---|---|---|
| **Fungus gnats** (`fungus_gnats`) | `soil_still_wet`, `watered_often` | "Fungus gnats are a nuisance, not a danger: their larvae live in soil that stays wet. Let the top of the soil dry out between waterings, and empty saucers. Yellow sticky cards catch the adults." |

- UMD-GNATS ("annoying, but harmless"; larvae "breed in moist soil"; "dry it out"; sticky traps);
  CSU-PESTS ("Excessively moist soil favors… fungus gnats"; "little or no injury"; sticky
  cards); UMN-PESTS ("Let surface soil dry as much as possible between waterings, without letting
  the plants wilt"). **Three sources.**

### 12. Not growing (`not_growing`)

| Cause | Signals | What to do |
|---|---|---|
| **Resting season** (`resting`) | `resting` | "Most plants grow slowly or not at all in winter, and need less water then. Growth starts again in spring." |
| **Too little light** (`too_little_light`) | `low_light` | as above |
| **Hungry** (`needs_feeding`) | `not_fed` | as above |
| **Outgrown its pot** (`root_bound`) | `soil_too_dry` | as above |

- **Resting season:** UMD-WINTER ("winter months when most plants have reduced growth rates");
  RHS-POORLY ("especially over winter when growth slows"). **Two sources.**
- **Too little light:** MO-G6510 ("often, little or no growth"); UMD-LOWLIGHT (growth "depend[s]
  on the amount of light"). **Two sources.**
- **Hungry:** UMD-NUTRIENT ("yellow leaves and poor growth"); MO-G6510 ("weak growth may indicate
  a need for fertilization"). **Two sources.**
- **Outgrown its pot:** MO-G6510 ("New leaves are small: Soil too dry for long periods… Tight soil
  mixture"); ILL-REPOT ("New leaves are smaller than normal"). **Two sources.**

### Symptoms considered and left out

- **Leaf spots** (dark spots with yellow edges): RHS-POORLY and UMD-DIAG say fungi, bacteria, cold
  water splashes, sunburn or aerosols, which no data in Sunfleck can tell apart. Better with a
  photo, so it's for **Diagnose from a photo** when an AI plugin is on.
- **Curling leaves, oedema, guttation, mottling (viruses), loss of variegation:** each one source
  (RHS-LEAF or UMD-DIAG), or rare.
- **Few or no flowers:** UMD-DIAG and MO-G6510 agree on low light, but flowering also depends on day
  length and the plant's age, which Sunfleck doesn't know. Could follow once the profiles say
  which plants flower indoors.

## The signals

Facts Sunfleck works out from the plant's data, each true or false. A signal that can't be
worked out (no soil answers, no light estimate, no profile) is false, and the page says what it
couldn't check: "Sunfleck has no soil answers for {plant} yet".

| Signal | True when | Shown as |
|---|---|---|
| `soil_still_wet` | At least 2 of the last 3 soil answers on its watering schedule were "still wet", the latest in the last 60 days | "2 of the last 3 soil answers were still wet" |
| `soil_too_dry` | The same, "too dry" | "2 of the last 3 soil answers were too dry" |
| `watered_often` | Of its waterings in the last 60 days (at least 3), more than half came earlier than suggested by more than the "on time" margin of 2.2 | "Watered about every 3 days; suggested every 8" |
| `watered_late` | The same, later than the margin | "Watered about every 14 days; suggested every 8" |
| `low_light` | The light estimate at its spot this season is below its profile's `dli_min` | "Less light at its spot than plants like it need" |
| `high_light` | Above its profile's `dli_max` | "More light at its spot than plants like it take" |
| `dry_air` | Its location's humidity is set and lower than its profile's (`medium_high` counts above `medium`) | "The air in Living room is drier than it likes" |
| `cold` | Outside, and a low today or in the next 3 days below its profile's `temperature_c.min` | "A low of 6 °C on Thursday; plants like it need 10 °C or more" |
| `hot` | Outside, and a high today or in the next 3 days above its profile's `temperature_c.max` | "A high of 34 °C on Saturday; plants like it take up to 30 °C" |
| `new_plant` | It arrived (`acquired_on`, or added without one) in the last 4 weeks, and wasn't grown from another plant | "Arrived 10 days ago" |
| `not_fed` | It has a fertilizing schedule that isn't resting, and nothing was fertilized for more than twice its interval (counting from when it was added) | "Last fertilized 4 months ago; suggested every 30 days" |
| `fed_often` | Of its last 3 fertilizings (in the last 6 months), at least 2 came earlier than suggested by more than the margin | "Fertilized more often than suggested" |
| `resting` | It's dormant, or its site is in winter | "It's winter, when most plants rest" |

- **The thresholds** (2 of 3, 60 days, twice the interval) aren't from sources: they're how
  Sunfleck decides a pattern is a pattern, and the page always shows the fact itself ("2 of the
  last 3"), never just "yes". They match what's already used: "keeps drying out" below, and the
  "on time" margin of 2.2.
- **Indoor temperature** isn't known, so `cold` and `hot` are only for plants outside. Indoors,
  cold shows up through its causes being listed, with no data to rank them.

## Early warnings

Small notes on Today (plan, decisions 4 and 5).

### Keeps drying out

> **{plant}'s soil was too dry the last 3 times.** Sunfleck already waters it sooner. If it keeps
> happening, it may have outgrown its pot, or be somewhere warmer or brighter than before.
> **When to repot?** · **Not now**

- **Outgrown its pot, dries out fast:** UMD-POTBOUND (water "passes through the pot too quickly");
  UMN-SPRING ("Soil that dries out unusually fast"); ILL-REPOT ("wilts between normal
  waterings"). **Three sources.**
- **Warmer or brighter:** MO-G6510 ("Size of plant, pot, light, temperature, humidity… influence
  the speed with which the soil mass dries out"); UMD-WET (watering depends on "humidity and
  temperature"). **Two sources.**

### Is it still with you?

> **Is {plant} still with you?** Nothing has been logged for it in {days} days.
> **Log care** · **Change its status** · **Not now**

No teaching, so no sources. The wording avoids "you forgot": it's about keeping the list true.

### Too cold for plants outside

> **Too cold for {plant} on {day} night:** a low of {low}, and plants like it need {min} or more.
> Bring pots inside for the night. Cover plants in the ground with a sheet or frost cloth, and
> take it off in the morning.

- **The temperature** is the profile's `min`, already sourced in each profile.
- **Bring pots inside:** PSU-FROST ("Monitor overnight temperatures… start preparing to bring
  them inside before temperatures get this low"); ILL-WINTER (tender perennials in containers
  "need to be brought inside to survive the winter"). **Two sources.**
- **Cover, and uncover by day:** USU-COLD ("Cover plants at night… take the covers off plants
  during the daytime"); CSU-FROST ("blankets and sheets… must be removed in the daytime").
  **Two sources.** Both describe frost; for a cold night above freezing the same cover helps less,
  so the words say "for the night", not that it protects.

### Too hot for plants outside

> **Too hot for {plant} on {day}:** a high of {high}, more than plants like it take ({max}).
> Water it well early that morning, and move it into shade for the afternoon if you can.

Only for plants in pots (plan, decision 5).

- **The temperature** is the profile's `max`, already sourced.
- **Water early in the morning:** UMN-HEAT ("Early morning watering: 5 to 9 a.m."); UCANR-HEAT
  ("water your plants deeply in the early morning", containers may need it again later). **Two
  sources.**
- **Shade in the afternoon:** UMN-HEAT ("Shift pots to morning sun/afternoon shade"); UCANR-HEAT
  ("moving them into a shaded area"). **Two sources.**
- **Not proposed: "don't fertilize in a heatwave".** UCANR-HEAT says so; no second source read.

## A look back when a plant dies

No teaching here, only facts, so nothing needs a source. The words matter more: the plan after
Peony asked for them to be read before they ship. Proposed:

**Offered** after a plant is saved as **Died**, as a quiet line under the plant's header, and
again on its page as long as it's there:

> I'm sorry about {plant}. **See what happened?** Sometimes the facts help for next time.

**The page:**

> **Looking back at {plant}**
>
> {plant} was with you for {duration}, from {start} to {end}. Plants die for many reasons,
> including some no one can see or change: age, pests, a bad start at the shop. These are the
> facts Sunfleck has. They're not a verdict.

Then, each only when there's data for it:

> **Watering:** about every {actual} days in its last {months} months; Sunfleck suggested every
> {suggested}.
> **Soil answers:** {too_dry} too dry, {just_right} just right, {still_wet} still wet.
> **Light:** {verdict} for plants like it, at {location}.
> **Its pot:** {diameter} {material}, {soil}. Repotted {when}.
> **Last care:** {care} on {date}.

And at the end, optional, for gardeners and Admins:

> **What do you think happened?** Only for you, to remember. *(Not sure · Too much water · Too
> little water · Light · Cold or heat · Pests or disease · Old age · An accident · Other)*
>
> Losing a plant happens to every gardener. If you'd like another, its profile is still here.

- **"Not sure"** comes first, after the empty choice, so nobody is pushed to pick a cause.
- **No comparisons** with other plants, no "you watered too often". The facts sit next to each
  other, and people draw their own conclusion.
- **Watering** is the median interval of the waterings logged in the last 6 months it was looked
  after, next to the median of the intervals predicted at the time (the plant's year, 2.2).

## What couldn't be read

These hosts weren't reachable from this environment, or the page wouldn't load: UC IPM
(houseplant problems), Iowa State Extension (diagnosing houseplant problems, brown leaf tips),
Clemson HGIC (houseplant diseases, houseplant pests; blocked this time though read for Tulip),
NC State's Extension Gardener Handbook, Penn State's houseplant problems page (menu only), Michigan
State (overwintering containers, frost), Oregon State and Kentucky (heat), and UMN pages on
bringing plants indoors and frost (not found). Any of these may add to or change a cause; none
was needed for what's proposed.

## Decided

On 2026-12-02, the maintainer asked for 2.4 to go ahead with the recommendations, to be reviewed
in the PRs: **the content as proposed above**, including the two single-source lines marked to
keep ("old leaves", and trimming stretched stems), and without fluoride, leaf spots, flowering,
"just repotted" or fertilizing in a heatwave.
