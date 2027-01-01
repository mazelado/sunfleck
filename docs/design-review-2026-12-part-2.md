# Design review, December 2026, part 2

[Part 1](design-review-2026-12.md) looked at Sunfleck's look on three phone screens. This part
looks at how the app **works**: every main page, on phones and wide screens, in light and dark
mode, including the pages part 1 left out (forms, Settings, the Care guide).

**Decided so far:** the maintainer took option A for findings 1 to 5, 7 and 8, applied in the
same branch as this document. The others have a recommendation, still to decide.

## How it was done

- The production build of 2.10.0 (`feca2e5`) in Chromium, with the demo household: 31 pages at
  375px and 1440px, light and dark, each checked with axe, contrast included. The app's own axe
  test runs without a browser, so it can't check contrast.
- The widths 320px and 768px, for anything wider than the screen.
- The same household with **45 plants** instead of 5, and a new, empty one.
- The CSS fixes in findings 1 and 6 were tried in the running app, and the one in finding 2
  in the CSS minifier. The other fixes are not tried.

**Not covered:** real people, a real iPhone or Android phone, screen readers, translations,
offline use, and Seeds, Harvests and sensors with data in them.

## What works, and stays

- axe found **one** kind of problem on 31 pages in both themes (finding 9). Every page has one
  `h1`, and no page threw an error.
- Care takes one tap, with Undo. Words come before numbers. Every prediction has a **Why?**.
- Dark mode is a theme of its own, not light mode inverted.
- The sunfleck on Today is distinctive. It should stay the only bold thing.

The pattern in what follows: the app is polished at five plants and gets weaker as a household
grows, and a few details break only in the production build or on small screens.

## Summary

| # | Finding | Severity | Recommended | Size |
|---|---|---|---|---|
| 1 | Most care profiles scroll sideways on phones | 3 | A | One line |
| 2 | The header and tab bar lost their blur in production | 3 | A | One line |
| 3 | Weather warnings push care off Today's first screen | 3 | A | Small |
| 4 | Choosing a symptom seems to do nothing | 3 | A | Small |
| 5 | Delete stays on screen beside Save | 3 | A | Small |
| 6 | Today's rows wrap, and their buttons don't line up | 2 | A | Small |
| 7 | "How was the soil?" is asked about a guessed watering | 2 | A | One line |
| 8 | Placeholder text is too faint | 2 | A | One line |
| 9 | Links in sentences are marked by colour alone | 2 | A | Small |
| 10 | A plant's due care starts below the first screen | 2 | A | Medium |
| 11 | Three cards say the same thing about light | 2 | A | Small |
| 12 | Plants can only be listed by name | 2 | A | Medium |
| 13 | Suggested routines are accepted one plant at a time | 2 | A | Medium |

Severity is as in the [test plan](usability-test.md#scoring-and-rating): 4 catastrophe, 3 major,
2 minor, 1 cosmetic. It's one reviewer's judgement.

## Findings

### 1. Most care profiles scroll sideways on phones

**What happens:** at 375px, 27 of the 31 care profile pages are wider than the screen, by up to
59px on the ones measured (114px at 320px). Text runs out of its card, and the whole page
slides sideways.

**Cause:** `CareProfilePage.tsx` shows each source as plain text with its web address inside.
A long address has nowhere to break. The addresses can't be tapped either.

| Option | Scope | Risk |
|---|---|---|
| **A.** Let long words break (`overflow-wrap: anywhere`) on the sources | One line | Very low. Tried: no sideways scroll on four profiles, at 320px and 375px |
| B. Also take the address out and show it as a link with the site's name, as `ToxicitySources` does | Small: split the address from the text | Low: sources are free text, so some may not split cleanly |

**Decided: A.** B can come later: a source people can open is worth more trust.

### 2. The header and tab bar lost their blur in production

**What happens:** text scrolling under the header and the tab bar shows through as sharp grey
letters, on every page. On a phone, a page's title shows through behind its own copy in the bar.

**Cause:** `.sunfleck-bar` in `global.css` has `backdrop-filter` first and
`-webkit-backdrop-filter` second. In that order, the build's CSS minifier (Lightning CSS) keeps
only the `-webkit-` one, which Chromium ignores: the header's computed value is `none`. `make
dev` doesn't minify, so it isn't seen there.

| Option | Scope | Risk |
|---|---|---|
| **A.** Delete the `-webkit-` line: the minifier adds it by itself, in the right order | One line less | Very low. Tried in the minifier: both are kept |
| B. Make the bars solid | One colour in each theme | Low, but changes the look. Cheaper to draw on old phones |

**Decided: A.** Changed to **B** on 2026-12-25: measured after 2.11, the blur doubled the work of
drawing each frame while scrolling, on every page.

### 3. Weather warnings push care off Today's first screen

**What happens:** on a cold night, with 14 plants on a balcony, **Needs care** starts 1,187px
down a phone's page: a screen and a half of scrolling. With 5 plants it starts at 395px. Each
plant repeats the same sentence: "a low of 7°C, and plants like it need 10°C or more".

**Cause:** `WeatherWarningNote.tsx` lists every plant on its own line, with no limit.

| Option | Scope | Risk |
|---|---|---|
| **A.** One warning, with the temperature said once and the first three plants named, then "and 11 more", which opens the list | One component | Low: a warning stays first and says how many plants |
| B. Put warnings below **Needs care** | A few lines | Medium: a frost warning is the most urgent thing on the page |

**Decided: A.** Still open: the weather card's own "Frost likely" note says nearly the same just
above. While there's a list of plants, one of the two would be enough.

### 4. Choosing a symptom seems to do nothing

**What happens:** on **What's wrong?**, the result appears below all twelve symptoms. After
tapping "Yellow lower leaves" on an 812px tall phone, the result's heading is at 830px, under
the tab bar. Only a tick on the symptom changes.

**Cause:** `SymptomGuidePage.tsx` keeps the scroll position on purpose
(`preventScrollReset`), and nothing then brings the result into view. A screen reader does hear
it (`aria-live`), so only sighted people miss it.

| Option | Scope | Risk |
|---|---|---|
| **A.** Scroll the result's heading into view after a tap, without animation for people who prefer less motion | A few lines | Low: it must not run for arrow keys, which change the choice at each step |
| B. Fold the symptoms to the one chosen, with "Change" | Medium | Medium: comparing two symptoms takes more taps |

**Decided: A.** Round 4 of the usability test (tasks 22 and 23) uses this page, so fix it
before running it.

### 5. Delete stays on screen beside Save

**What happens:** when editing a plant, place or room on a phone, **Delete** is part of the bar
that stays in view. It's directly under Save the whole time. It also makes the bar 125px tall:
with the header and tab bar, that's 249px of an 812px screen, before the keyboard opens.

**Cause:** `FormActions` puts its `extra` inside the sticky bar, and on phones it wraps to a
second row. The three edit forms pass Delete as `extra`.

| Option | Scope | Risk |
|---|---|---|
| **A.** Show `extra` at the end of the form, above the bar, not in it | `FormActions` and its CSS; three forms follow | Low: deleting takes a scroll, which suits it |
| B. Move Delete to the page's "⋯" menu | Three pages | Low, but people look for it on the edit form |

**Decided: A.** There's already a dialog that asks first, so this is about space and slips
of the thumb, not lost data.

### 6. Today's rows wrap, and their buttons don't line up

**What happens:** on a phone with 28 rows on Today, 8 plant names take two lines, and in 3 rows
the buttons sit up to 6px outside the rest. Part 1 (finding 6) left the row until a usability
round. This is new information: it's about space, not looks.

**Cause:** two things. `.sunfleck-task` is a grid whose child can't get narrower than its
content (it sets `min-height: 0` but not `min-width: 0`). And the tick and "Later" take
almost half of the row: 139px of 309px.

| Option | Scope | Risk |
|---|---|---|
| **A.** Add `min-width: 0`, and on phones drop the arrow in "Later" and tighten its padding | Two small changes | Low. Tried: no row sticks out, 1 name wraps instead of 8, and the page is 173px shorter |
| B. Replace "Later" with a "⋯" button | Small | High: it was changed *from* that, since people didn't find it |
| C. Only `min-width: 0` | One line | Very low, but names still wrap |

**Recommended: A.**

### 7. "How was the soil?" is asked about a guessed watering

**What happens:** someone adds a plant and says it was watered "About a week ago". Its page
then asks "How was the soil when you watered on Dec 17?", about a day the app worked out.

**Cause:** `PlantTimeline.tsx` asks about the latest watering without looking at `estimated`.
The answer isn't harmless: `load_histories` in `care/schedules.py` reads soil answers from
estimated waterings too, so a guess about a guess changes the plant's first predictions.

| Option | Scope | Risk |
|---|---|---|
| **A.** Don't ask when the watering is estimated | One condition and a test | Very low |
| B. Also leave such answers out of the learning | One filter and a test | Low, but changes predictions for plants that already have some |

**Decided: A.** B only if the maintainer thinks old answers matter.

### 8. Placeholder text is too faint

**What happens:** "optional", "No room yet" and "e.g. Monstera" are 2.07:1 on white in light
mode and 3.76:1 in dark mode. AA asks for 4.5:1. In many fields, "optional" is said only there.
axe doesn't report it.

**Cause:** `theme.ts` corrects Mantine's dimmed text, but not its placeholder colour.

| Option | Scope | Risk |
|---|---|---|
| **A.** Set `--mantine-color-placeholder` to the dimmed colour in both themes (6.1:1 and 6.6:1) | One line per theme | Low: a darker example can look like a filled-in value; the "e.g." helps |
| B. Move every "optional" to the field's description | Several fields | Low, but examples stay faint |

**Decided: A.** Later, say "optional" one way: today it's a description in some fields and
a placeholder in others.

### 9. Links in sentences are marked by colour alone

**What happens:** green links next to black text are 2.68:1 apart in light mode and 1.76:1 in
dark mode. WCAG asks for 3:1, or something besides colour. axe reports it on **Looking back**
(six plant names) and a plant's page ("Change" beside the pot).

**Cause:** Mantine underlines links only on hover, which phones don't have.

| Option | Scope | Risk |
|---|---|---|
| **A.** Underline links that sit in a line of text, with one class or prop | The places axe reports, and the warnings on Today | Low |
| B. Underline every link | One line in the theme | Medium: cards, rows and navigation get busy |

**Recommended: A.**

### 10. A plant's due care starts below the first screen

**What happens:** on the golden pothos's page on a phone, the photo, name and toxicity notice
come first. The Care card starts at 667px, and the **Water** button is 908px down, on a
screen that shows 748px. The [tap budgets](usability.md) don't count scrolling, so they miss it.

**Cause:** the order in `PlantPage.tsx`. Part 1 decided that toxicity stays near the top, and
that should hold.

| Option | Scope | Risk |
|---|---|---|
| **A.** When care is due, a line under the name says so, with its button ("Water · due today") | A part of `PlantHeader`, reusing the care button | Medium: the same button twice on one page, so the lower one becomes the quieter one |
| B. Move the Care card above the toxicity notice | Two lines | Medium: goes against part 1's decision |
| C. A shorter photo on phones | One value | Low, but saves too little by itself |

**Recommended: A.**

### 11. Three cards say the same thing about light

**What happens:** the same plant's page says "Too little light… move it closer to a window",
then "A little too dark here… moving it closer to a window", then "Would it do better somewhere
else?" The page is 3,972px long on a phone. **What's wrong?** floats between two of them, in
purple, the only purple in the app.

**Cause:** findings, light and best spot were each added as a card of their own.

| Option | Scope | Risk |
|---|---|---|
| **A.** Put **Find the best spot** at the end of the Light card, and **What's wrong?** in "What its data shows", in the usual green | Two cards fewer or tidier | Low: nothing is removed |
| B. Also move the light finding, with "I tried this", into the Light card | Findings and light | Medium: findings are then in two places |

**Recommended: A.**

### 12. Plants can only be listed by name

**What happens:** with 45 plants, the list is alphabetical, almost five phone screens for the first 24, then
**Show more**. "Watering overdue by 7 days" can be anywhere in it. Today covers what's due, but
not "which ones are struggling?".

**Cause:** `plants/api.py` always orders by name, and the page has no choice for it.

| Option | Scope | Risk |
|---|---|---|
| **A.** "Sort by" in the Filter panel: name, or needs care first | An API parameter, the panel, tests | Medium: needs a stable order across pages and a query count test |
| B. Group the list by room | Frontend and API | Medium: longer pages, and Places already does this |

**Recommended: A.**

### 13. Suggested routines are accepted one plant at a time

**What happens:** Today says "40 plants have no care schedule yet. Show them, to add their
suggested routines." That's 40 pages to open. Someone adding a whole collection meets this on
their first day, and until it's done, Today can't remind them of anything.
[usability.md](usability.md#what-the-numbers-say) already calls it "a second step".

**Cause:** a routine can only be accepted on the plant's own page. The welcome steps already
accept it by themselves (`acceptSuggestedRoutine`).

| Option | Scope | Risk |
|---|---|---|
| **A.** In the new plant form, a ticked box: "Remind me with the suggested routine" | The form, reusing `acceptSuggestedRoutine` | Low: one step fewer, and people can untick it |
| B. "Add all suggested routines" on the filtered list | A bulk endpoint, a dialog, tests | Medium: many schedules at once, so it needs Undo |

**Recommended: A** first. B helps households that already have the backlog, or add plants
another way.

**Decided: A,** for 2.13. B is still open.

## Small things

Each is a few lines, and could go in one tidying PR:

- **Places, when empty:** the introduction is squeezed into a narrow column beside "Add a home or
  garden". In `PageHeader`, a subtitle should have the full width, under the title and button.
- **Messages cover the tab bar** on phones ("Watered: Avocado seedling"). Show them above it.
- **"0 genera"** on Rosemary and Shade bedding annual reads as "empty". Leave the count out at 0.
- **The fertilizer icon** is a seedling on plant cards and a flask everywhere else.
- **Page not found**, when signed in, drops the navigation and offers "the home page", which the
  app calls Today.
- **At 320px**, the plant form is 4px too wide and Notifications 10px.
- **Headings inside cards** are 17px (`fz="h4"`, set on most of them), while the style guide says
  small. On Today they're 14px. Change the headings or the guide.
- **Badges** have 10 and 11px text. 12px would be easier to read.

## Where the look could go next

Part 1 put the boldness in one place, and that's right. Two ideas fit it, for later:

- **The sun patch for "All caught up".** Part 1 mentions it. Finishing the day's care is the
  app's best moment, and today it's a small drawing and a line of grey text.
- **Plants without a photo look identical:** the same green tile and leaf, 40 times over. A
  simple drawing for each kind of plant (cactus, fern, trailing, tree), chosen from the care
  profile, would make them easy to tell apart, and would look more like Sunfleck than a new
  typeface would. It's 31 profiles, so perhaps 8 drawings.

## Suggested order

1. **One small PR of fixes:** 1, 2, 7 and 8 (done, with this document).
2. **Phone comfort:** 3, 4 and 5 (done, with this document), then 6 and 9.
3. **A plant's page:** 10 and 11 together, with new screenshots.
4. **Bigger households:** 13, then 12.

Two checks would have caught findings 1 and 2: a browser test that no page is wider than the
screen at 320px and 375px, and one that runs axe on the production build. A demo household with
40 plants would have shown 3, 6, 12 and 13.
