# Design review, December 2026

A review of Sunfleck's look (the "crisp modern" look from 1.0, `theme.ts` and `global.css`),
asking one question: what makes it feel like Sunfleck rather than any other well-made app?
It looked at the README screenshots (`docs/images/`), the theme, the global styles and the
components behind each finding. Pages without screenshots (forms, Settings, the Care guide)
were not reviewed.

**Decided:** the maintainer took the recommended option for every finding (below). Findings
1, 2, 3, 4 and 5 are applied in the same branch as this document; 6 and 7 are not changed.

## What works, and stays

The craft is careful and isn't touched here: contrast tuned to WCAG AA in both themes, 44px
touch targets, motion only for people who haven't asked for less, the Save bar that stays in
view, focus moving to each page's heading, the green palette, the reading and list widths, the
page header pattern and the urgency colours.

## What's missing

Sunfleck looks like a well-made app, but not like *Sunfleck*. A sunfleck is a patch of
sunlight that reaches the forest floor through the leaves. That idea is in the logo (a leaf on
a warm sun) and nowhere else. And a few details are the defaults that many apps share: labels
in tracked-out capitals, a dark tile with a big number, every card rising into place.

The approach: spend boldness in **one** place (the sunfleck on Today), and make everything
around it quieter.

## Findings

### 1. Labels in capitals, including names people typed

**Cause:** the `sunfleck-card-label` style turns text into capitals. It's used for room names
on Today ("KITCHEN"), the date above Today's title, and the welcome steps; Mantine's badges
are in capitals by default ("INDOOR"). The style guide already says names shouldn't be in
capitals, but room names slipped through.

**Why it matters:** it turns a user's own words into capitals; `text-transform` goes wrong in
some languages (German ß, Turkish dotted i); text in capitals is harder to read, especially for
people who aren't native English readers; and labels in tracked capitals are one of the
commonest generic looks.

| Option | Scope | Risk |
|---|---|---|
| **A.** Labels in sentence case: small, bold, dimmed. Badges without capitals (theme default). | ~10 lines of CSS and theme | Low: screenshots change |
| B. Capitals for fixed labels only; mark room names and the date as names. | A few components | Low, but the generic look stays |

**Decided: A.** This changes the 1.0 look and the fix in `heuristic-review.md` ("keep the
small-capital style for section labels"): with no labels in capitals, names and labels no
longer need telling apart.

### 2. The "3 to do" tile on Today

**Cause:** a near-black tile with a big number is the heaviest thing on Today. It pulls the eye
from the plants, and "big number, small label" in a box is a stock pattern.

| Option | Scope | Risk |
|---|---|---|
| A. Remove the tile; add the count to the date line ("Friday, November 27 · 3 to do"). | Small | Low |
| **B.** Make it the app's one signature element: a soft patch of warm light, in the logo's sun colours, with dark text. | New colour tokens, CSS, a contrast check | Medium: a matter of taste |

**Decided: B.** The patch uses the logo's own gradient (`#ffd166` to `#ff8a4c`) with the
text colour of light mode on it in both themes (at least 7.6:1). Its shape is a little uneven,
like light through leaves, rather than a box. It stays still: no animation. Later, the same
patch could mark "All done" moments; that's not part of this change.

### 3. Two stacked warnings on a plant's page

**Cause:** pets and people each get a full orange alert (`ToxicityNotice`,
`HarmToPeopleNotice`). Together they fill most of the first screen below the photo, and push
the care schedule out of view.

| Option | Scope | Risk |
|---|---|---|
| **A.** One alert with two short sections, still near the top and still orange (red when seriously harmful to people). | One new component, two simplified | Low |
| B. One compact line with a "Details" toggle. | Similar | Higher: hides toxicity, against the product principles |

**Decided: A**, on a plant's page and a species' page alike. "Not known" stays outside the
alert, in the dimmed colour, as before.

### 4. Two entrance animations on every page

**Cause:** the page fades in (`PageTransition`), and every card and empty state also rises
into place (`sunfleck-rise`). Two entrances on every tap is busy and generic.

| Option | Scope | Risk |
|---|---|---|
| **A.** Delete the card rise. Keep the page fade, and the motion that answers a tap (a done task folding away, a button giving when pressed). | Removes CSS | Very low |
| B. Rise only when the app first opens. | Adds code | Low, more complexity |

**Decided: A.**

### 5. A pale sun next to "Low light"

**Cause:** the plant card's sun icon is `yellow-6`, about 1.6:1 on white. It's decorative (the
words say it), so it doesn't fail WCAG, but it's barely visible in light mode, and a bright sun
beside "Low light" says the opposite of the words.

| Option | Scope | Risk |
|---|---|---|
| **A.** Colour the icon by the light verdict (`VERDICT_COLOR`): orange when low, yellow's text shade when a bit low. | Small | Low |
| B. Always use yellow's text shade. | Tiny | Low, but still doesn't match the words |

**Decided: A.**

### 6. Buttons outweigh plants on Today's rows

**Cause:** the filled green tick and the outlined "Later" take about 40% of each row, so the
actions read before the plant.

| Option | Scope | Risk |
|---|---|---|
| A. A tinted tick instead of a filled one. | Small | Medium: the most-used control in the app |
| **B.** Leave it until a usability round looks at it. | None | None |

**Decided: B.** Worth a task in the next usability test.

### 7. Typeface

Plus Jakarta Sans is a common choice for modern apps. A second, more botanical typeface for
plant names and page titles would add character, but also 30–60 KB of fonts (a cost on a
Raspberry Pi) and changes every screenshot. **Decided:** not now; revisit after 1–5 have been
lived with.
