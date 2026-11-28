# Fertilizer (1.5 Orchid): the plan

This plan was for the maintainer to decide on before any code was written, as the
[sensors plan](sensors-plan-2026-11.md) was for 1.4. Orchid adds a model, a field in the
export format, a field in the care dataset and a factor in the predictions, and each of these
is hard to undo once it ships. The decisions are [at the end](#decided-2026-11-28).

What the [roadmap](roadmap.md#orchid-fertilizer-released) promises for 1.5:

- **Your fertilizers:** each product with its N-P-K and how you dilute it, and which one was
  used when fertilizing is logged.
- **Why?** for fertilizing, as for watering: the season, the plant's growth and its profile.
- **Strength, not ratios:** the advice is about how strong and how often ("half strength,
  monthly while growing"), which matters more for potted plants than the N-P-K ratio. Sunfleck
  records the ratio and explains it, but doesn't recommend one per plant.

What is **not** in 1.5: a conductivity (EC) sensor kind and readings in **Why?** (Peony, with
the other sensor factors); amounts in ppm or grams of nitrogen (the "numbers" step, in
Quince); a ratio recommended per plant (never, as the roadmap says).

## What's there already

- **Fertilizing is predicted** from the profile's `fertilizing` (`interval_days` and
  `pause_months_north`, or `null` for "don't fertilize"). The engine already gives the factors
  `fertilize_interval`, `fertilize_pause`, `dormant_no_fertilizer`,
  `propagating_no_fertilizer` and `never_fertilize`, and the app explains them under **Why?**
  (`features/care/scheduleText.ts`). So the season part of **Why?** is done. 1.5 adds what's
  missing: strength, the product, and slow-release fertilizers.
- **Logging care** has one detail per kind of care so far: `amount_ml` for watering (#222).
- **The care reviews** recorded what sources say about fertilizing for all 31 profiles
  ([part 1](care-review-2026-11.md), [part 2](care-review-2026-11-part-2.md)), but only the
  interval and the pause went into the dataset. Some sources also give a strength (e.g.
  "half strength every six weeks in containers" for herbs, UMN-HERB).
- **Roles:** Gardeners can manage care types and log care; Viewers can only look.

## Decisions

### 1. Where a fertilizer lives

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **A `Fertilizer` model per household** (in `care/`): name, N, P and K (%), form, how it's diluted, notes. A care event gets an optional `fertilizer` (set to null if the product is deleted) and an optional `strength`. Managed on a **Fertilizers** page next to **Care types** | One model, one CRUD API, one page, two fields on care events, export | Small. The same shape as care types. Deleting a product keeps the care, without its name |
| B | **Free text on the care event** ("Tomorite, half"), no model | Smallest: one field | Nothing to choose from, so it's retyped every time. No N-P-K to explain, no forms (decision 3) |
| C | **Each product as a care type** ("Fertilize with Tomorite") | No new model | Every product gets its own schedule and reminders, which isn't what anyone wants. Care types are about *what* is done, not *with what* |

**Recommended: A.**

### 2. How dilution is recorded

Most liquid and soluble fertilizers say on the label how much goes into how much water
("5 ml in 1 litre"). Most advice for potted plants is a fraction of that ("half strength").

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **The label's dose on the product** (an amount in ml or g, per litres of water, stored metric, shown in the person's units, e.g. tsp per gallon) **and a strength on each feeding**: full, half or quarter. The log dialog shows what that means: "half strength: 2.5 ml in 1 litre" | A few fields, a small calculation, units for ml/tsp and l/gal | Small. The calculation is plain arithmetic from what the person typed, so it's always true |
| B | **Only a strength** on each feeding, no dose on the product | Smaller | The roadmap promises "how you dilute it". "Half strength" isn't useful without the label at hand |
| C | **A concentration calculator** (ppm of nitrogen) | Larger: density of liquid concentrates, w/w versus w/v | Easy to get wrong, and the numbers belong to Quince's "the numbers" step. It can be built on A later |

**Recommended: A.** The strength is a small fixed list (`full`, `half`, `quarter`), not a free
number. That's how sources and labels talk about it, and it keeps the advice comparable to
the profile's (decision 4).

### 3. Slow-release fertilizers

A slow-release product (coated granules, sticks) feeds for weeks or months. Today Sunfleck
would still remind someone to fertilize every few weeks after using one.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **The form decides:** each product is *liquid or soluble*, *slow-release* or *other* (compost, worm castings, granules dug in). A slow-release product has "lasts about N weeks", from its label. When it's used, the next fertilizing is pushed back by that, with a new factor in **Why?**: "Slow-release fertilizer given on 3 May: it lasts about 12 weeks." | One field, one engine factor, property tests | Medium: the first time logged care changes *how long* until the next one, not only *from when*. Labels give a range ("3–4 months"), so it's "about", and the person can still log a feeding earlier |
| B | **Record the form only;** reminders stay at the profile's interval | Smaller | The reminders are wrong for everyone who uses sticks or granules, and they'll turn off fertilizer reminders |
| C | **Leave forms out of 1.5** | Smallest | As B, and the plan for A would change the model later |

**Recommended: A.** In the engine, the history gets the last feeding's `lasts_days` (or
none), and `predict_fertilizing` takes the later of "interval after the last feeding" and
"when the slow-release runs out". The pause months still apply after it runs out.

### 4. Strength in the care dataset

The roadmap's advice is "half strength, monthly while growing". The interval and the months
are in the dataset; the strength isn't.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **A new optional field, `fertilizing.strength`** (`full`, `half` or `quarter`), filled in only where sources say so, after a review in `docs/`, as for the other values. Where it's missing, **Why?** says nothing about strength for that plant | Schema, dataset version, a review of 31 profiles (in its own PR) | Small. Some profiles may have no source, and they say nothing, which is true. The field is optional, so this is an addition to the dataset format |
| B | **One rule for every potted plant** ("half the label's strength"), from a general source, shown for all | No dataset change | The reviews found a strength for only a few plants, so one rule would say more than the sources do, and it would read as advice for *this* plant |
| C | **No strength advice,** only the strength the person used | Smallest | Doesn't do what the roadmap promises |

**Recommended: A.** Where the profile has no strength, **Why?** could show a short general
note instead, if the review finds a source for one (for example, that a label's dose is a
most and potted plants are often fed less). It wouldn't be advice for this plant, and would
say so.

### 5. "The plant's growth" in **Why?**

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **What Sunfleck knows already:** the season (pause months), dormancy and propagation. These are the factors that exist; 1.5 makes sure each says how it relates to growth ("no fertilizer while it isn't growing, from November to February") | Wording only | None. The roadmap's "growth" is read as "whether it's growing now" |
| B | **Ask about new growth** when fertilizing is logged, as "How was the soil?" is asked for watering, and fertilize less often for a plant that isn't growing | A new question, a new learning loop | Large. A second learning loop with no data on how to use the answers. Better as an idea for later |

**Recommended: A.** The roadmap's line is changed to "the season, whether it's growing, and
its profile" so that it says what's built.

### 6. Explaining N-P-K

The roadmap says Sunfleck records the ratio and explains it. It doesn't recommend one.

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **A short explanation, the same for everyone,** on the Fertilizers page and in **Why?**: what N, P and K are for, that the numbers are percentages by weight, and that for most potted plants how strong and how often matters more. Cited in the user guide | A few translated strings | None, if it's kept general and sourced |
| B | **Compare a product's ratio with the plant** ("this is high in nitrogen for a flowering plant") | Needs a ratio per profile | That's a ratio recommended per plant, which the roadmap rules out |

**Recommended: A.**

### 7. Where the product is chosen

| | Option | Scope | Risk |
|---|---|---|---|
| **A** | **In the log dialog for fertilizing,** a select with the household's products, pre-filled with the one used last *for this plant*, and the strength pre-filled from the profile (or the last one used). Quick log (the tick on Today) uses the same pre-filled values | One field in the dialog and in quick log | Small. A household with no products sees no field, as today |
| B | **A default product per plant** | A field on the plant | More to set up, and most households use one or two products for everything |

**Recommended: A.** "Things appear when there's data for them": no products, no field.

## API, export and dataset

- **API (additions only, so `/api/v1`):** `GET/POST /api/v1/fertilizers`,
  `PUT/DELETE /api/v1/fertilizers/{id}` (list paginated, ordered by name then id; Viewers
  read, Gardeners change). Care events get optional `fertilizer_id` and `strength`, in and
  out. New factor codes `slow_release` and `fertilize_strength`. `make api-types`,
  `make stability-baseline`, and bodies for the isolation test.
- **Export:** fertilizers and the two new care event fields. The format version stays 1, as for
  every addition so far: older exports import with no fertilizers. A test imports a 1.4
  export.
- **Dataset:** `fertilizing.strength` in `schema/archetype.schema.json`, the dataset version
  raised, sources cited, and only after a review that the maintainer approves.
- **Plugin API:** nothing changes.

## How it lands (a series of PRs)

| # | PR | Roughly |
|---|---|---|
| 1 | This plan | docs only |
| 2 | `feat(care)`: fertilizers, with the API, export and the Fertilizers page (decisions 1, 2, 6) | ~400 lines |
| 3 | `feat(care)`: which fertilizer and how strong, when fertilizing is logged, with quick log (decisions 2, 7) | ~250 lines |
| 4 | `feat(prediction)`: slow-release fertilizers push back the next feeding (decision 3) | ~250 lines |
| 5 | `docs(care)`: a [review of fertilizer strength](care-review-2026-11-fertilizer-strength.md) for all 31 profiles, for the maintainer to decide on | docs only |
| 6 | `feat(care)`: strength in the dataset and in **Why?**, with the wording for growth (decisions 4, 5) | ~200 lines, plus the dataset |

PRs 2 to 4 don't depend on the review, so they can go ahead while it's being read.

## For the maintainer to decide

1. Where a fertilizer lives: **A** (a model per household), B or C?
2. Dilution: **A** (label dose and a strength of full, half or quarter), B or C?
3. Slow-release: **A** (it pushes back the next feeding), B or C?
4. Strength in the dataset: **A** (an optional field, after a review), B or C?
5. Growth: **A** (the existing season, dormancy and propagation factors), or B?
6. N-P-K: **A** (a general explanation), or B?
7. Choosing the product: **A** (in the log dialog, last used pre-filled), or B?

### Decided (2026-11-28)

1. **Decisions 1 to 7: as recommended** (option A each time). A `Fertilizer` model per
   household; the label's dose on the product and a strength of full, half or quarter on each
   feeding; a slow-release product pushes back the next feeding; strength in the dataset as an
   optional field, after a review; growth from the season, dormancy and propagation; a general
   explanation of N-P-K; the product chosen in the log dialog, with the last one pre-filled.
