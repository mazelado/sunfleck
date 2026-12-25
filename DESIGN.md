---
name: Sunfleck
description: A quiet, shaded page with one bright patch of sun, for looking after plants on a phone.
colors:
  leaf-green: "#0c8040"
  leaf-green-deep: "#0a6b36"
  leaf-green-bright: "#12a150"
  leaf-green-tint: "#ccefdb"
  leaf-green-ink: "#064222"
  leaf-green-dark-mode: "#2fd277"
  sun-pale: "#ffd166"
  sun-deep: "#ff8a4c"
  forest-ink: "#0f1a14"
  moss-grey: "#59655f"
  morning-mist: "#f2f4f3"
  track-grey: "#e8ecea"
  card-white: "#ffffff"
  field-line: "#ced4da"
  night-page: "#0b100d"
  night-card: "#151c18"
  night-track: "#232d27"
  night-line: "#2c3730"
  night-text: "#eef3f0"
  night-grey: "#97a39d"
  overdue-red: "#a12222"
  due-orange: "#ae3a0c"
typography:
  headline:
    fontFamily: "Plus Jakarta Sans Variable, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Plus Jakarta Sans Variable, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 700
    lineHeight: 1.2
  body:
    fontFamily: "Plus Jakarta Sans Variable, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
  body-small:
    fontFamily: "Plus Jakarta Sans Variable, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Plus Jakarta Sans Variable, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: 1.4
rounded:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "18px"
  xl: "24px"
spacing:
  xs: "10px"
  sm: "12px"
  md: "16px"
  lg: "20px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.leaf-green}"
    textColor: "{colors.card-white}"
    rounded: "{rounded.md}"
    padding: "0 18px"
    height: "44px"
  button-light:
    backgroundColor: "{colors.leaf-green-tint}"
    textColor: "{colors.leaf-green-ink}"
    rounded: "{rounded.xl}"
    padding: "0 18px"
    height: "44px"
  button-default:
    backgroundColor: "{colors.card-white}"
    textColor: "#000000"
    rounded: "{rounded.md}"
    padding: "0 18px"
    height: "44px"
  done-button:
    backgroundColor: "{colors.leaf-green}"
    textColor: "{colors.card-white}"
    rounded: "{rounded.xl}"
    size: "44px"
  card:
    backgroundColor: "{colors.card-white}"
    textColor: "{colors.forest-ink}"
    rounded: "{rounded.lg}"
    padding: "16px"
  input:
    backgroundColor: "{colors.card-white}"
    textColor: "{colors.forest-ink}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "36px"
  chip:
    backgroundColor: "{colors.card-white}"
    textColor: "{colors.forest-ink}"
    rounded: "999px"
    padding: "0 20px"
    height: "44px"
  badge:
    backgroundColor: "{colors.leaf-green-tint}"
    textColor: "{colors.leaf-green-ink}"
    rounded: "999px"
    padding: "0 10px"
    height: "20px"
  views-track:
    backgroundColor: "{colors.track-grey}"
    rounded: "{rounded.xl}"
    padding: "4px"
  sun-count:
    backgroundColor: "{colors.sun-pale}"
    textColor: "{colors.forest-ink}"
    padding: "10px 16px"
    width: "76px"
    height: "68px"
---

# Design System: Sunfleck

This records how Sunfleck looks today. The code decides: `frontend/src/theme.ts` and
`frontend/src/global.css` hold the values, and the [style guide](docs/STYLE_GUIDE.md) holds the
rules for writing it. When this file differs from them, update this file. What Sunfleck is and who
it's for is in [PRODUCT.md](PRODUCT.md).

## Overview

**Creative North Star: "Light on the Forest Floor"**

A sunfleck is a brief patch of sunlight that reaches the forest floor. The interface works the same
way: a quiet, shaded page of soft grey-green, with one bright patch that says where to look first.
Everything around it stays calm, so the thing that needs doing today is easy to find.

The rest is plain and sturdy: white cards, one green, one typeface, controls big enough for a
thumb. Plant photos bring the variety. Nothing moves, shines or asks for attention unless it helps
someone look after a plant.

Sunfleck isn't game-like: no streaks, points, confetti or mascots. It isn't a glossy subscription
app either: no decorative gradients, glass cards or promotional panels.

**Key Characteristics:**

- One bright element, on one page: Today's count.
- One green for everything that can be pressed or is selected.
- White cards on a grey-green page, nearly flat.
- Heavy page titles, small quiet headings inside cards.
- Light and dark modes that are equals, each with its own checked contrast.

## Colors

A calm grey-green ground and one vivid green, with the logo's sun kept for a single place.

### Primary

- **Leaf Green** (#0c8040): filled buttons in light mode, with white text (5.0:1).
- **Deep Leaf** (#0a6b36): links in light mode, a shade darker so they read well on tinted alerts.
- **Bright Leaf** (#12a150): icons and other graphics, which need 3:1. Not for text.
- **Leaf Tint** (#ccefdb) with **Leaf Ink** (#064222): light buttons, badges and the current tab.
- **Night Leaf** (#2fd277): filled buttons and links in dark mode. Text on it is near-black (8.8:1).

### Secondary

- **Pale Sun** (#ffd166) to **Deep Sun** (#ff8a4c): the patch behind Today's count, in both modes,
  with Forest Ink text.

### Tertiary

- **Overdue Red** (#a12222) and **Due Orange** (#ae3a0c): words about care that's late or due
  today, in light mode. Care due later uses the ordinary text colour. Rings are graphics, not text,
  so they use the brighter red and orange, or the care's own colour when it's due later. One rule,
  in `frontend/src/features/care/urgency.ts`.

### Neutral

- **Forest Ink** (#0f1a14): text. **Moss Grey** (#59655f): secondary text and placeholders.
- **Morning Mist** (#f2f4f3): the page. **Card White** (#ffffff): cards and fields.
- **Track Grey** (#e8ecea): the track behind a set of views. **Field Line** (#ced4da): borders of
  fields and default buttons.
- **Dark mode:** Night Page (#0b100d), Night Card (#151c18), Night Track (#232d27), Night Line
  (#2c3730), Night Text (#eef3f0) and Night Grey (#97a39d). All have a little green in them.

### Named Rules

**The One Sunfleck Rule.** Apart from the logo, the sun colours appear once in the app: Today's
count. Never on another badge, count, button or banner. (Drawings, such as the sun in
an empty state, use an ordinary yellow.)

**The Text Shade Rule.** Coloured text always uses the colour's text shade
(`--mantine-color-<name>-light-color`), never a plain shade, which is too faint on white.

**The Not By Colour Alone Rule.** Colour supports a word, an icon or a weight. It never carries the
meaning by itself.

## Typography

**Display and Body Font:** Plus Jakarta Sans, bundled with the app, falling back to the system font.
One family does everything; weight and size make the difference. It's friendly without being
playful, and clear at small sizes.

### Hierarchy

- **Headline** (800, 30px, 1.15): the page's one `h1`.
- **Title** (700, 17px, 1.2): a heading on the page itself, between cards, such as "Needs care".
- **Body** (400, 16px, 1.55): the main text of a card or page. Reading pages are about 640px wide.
- **Body Small** (400, 14px, 1.55): supporting lines, in Moss Grey when they're secondary.
- **Label** (700, 14px, 1.4, Moss Grey): headings inside a card. A heading that is a name, such as a
  plugin's, keeps a heading's own look.

Descriptions under a field and tab labels are 12px, the smallest text for reading. Badges and the
words in Today's count are 11px, in heavier weights; the labels on a chart's axes are 10px.

### Named Rules

**The Quiet Label Rule.** Headings inside a card step back from the content: small, bold, dimmed.

**The Sentence Case Rule.** No text in capitals, badges included. They're often names people typed,
and capitals go wrong in some languages.

## Layout

Designed for a phone at 375px first. One column, with 16px at the sides. Lists and grids can grow
to 960px; reading and form pages stop at 640px.

- **One breakpoint matters most:** 48em (768px). Below it, the main pages are in a tab bar at the
  bottom (64px tall); above it, they're in the header. The header is 60px at every size.
- **Spacing** uses five steps: 10, 12, 16, 20 and 32px. Inside a group, 10 or 12px; between cards,
  20px; inside a card, 16 or 20px.
- **Every page starts the same way,** with `PageHeader`: a way back, the title, one main action, and
  anything rarer in a "⋯" menu. On phones, a sub-page's way back and menu are in the top bar.
- **What's most urgent comes first,** and each screen has one main thing to do.

## Elevation & Depth

Nearly flat. In light mode, a card is white on a grey-green page with a very soft shadow. In dark
mode there's no shadow: a card is a shade lighter than the page. The header and tab bar are the
page's colour, solid: a blur beneath them would be drawn again for every frame of scrolling.

### Shadow Vocabulary

- **Card** (`0 1px 3px rgba(15, 26, 20, 0.06), 0 1px 2px rgba(15, 26, 20, 0.04)`): cards, in light
  mode only.
- **Selected view** (`0 1px 2px rgba(15, 26, 20, 0.05)`): the current view on its track.
- **On a photo** (`0 4px 14px rgba(15, 26, 20, 0.08)`): a button lying on a plant's photo.
- **Sun glow** (`0 6px 18px rgba(255, 138, 76, 0.28)`, and `0 0 28px rgba(255, 170, 90, 0.22)` in
  dark mode): Today's count, and nothing else.

### Named Rules

**The Nearly Flat Rule.** Colour separates the layers and shadow only softens the edge. If a shadow
is the first thing you notice, it's too strong.

## Shapes

Gently rounded, larger outside than inside: cards 18px, fields, form buttons and alerts 12px. Cards
have no visible border; a smaller card inside one (12px) has a thin one instead of a shadow.

Pills are for things picked or pressed on their own: chips, badges, the current tab's icon, the
round Done button, and many page actions (24px corners).

Today's count is the one uneven shape, like light through leaves
(`46% 54% 52% 48% / 56% 46% 54% 44%`). Empty states have small drawings of a pot, leaves and a sun,
in the theme's colours. The Care guide has a drawing for each kind of plant
(`frontend/src/features/taxonomy/drawings/`), in the same flat shapes: the leaf greens, clay pots,
and red, pink, violet, orange or yellow for flowers and fruit only. These colours mean nothing
there, and are for drawings alone. The household's own photos come before drawings. Icons are
Tabler's outlines.

## Components

Plain and sturdy: easy to hit with a thumb, and familiar enough not to need explaining.

### Buttons

- **Primary** (Leaf Green, white text, 14px at weight 600): the main action, such as Save. In dark
  mode, Night Leaf with near-black text.
- **Light** (Leaf Tint, Leaf Ink): the usual button on a page or in a card.
- **Default** (white, Field Line border): the quieter choice, such as Cancel.
- **Subtle** (no background): the least important, and Delete, in red.
- **Size:** 44px tall on touch screens, 36px otherwise, set once in `global.css`.
- **Focus:** a 2px green outline, with the keyboard only. **Busy:** keeps its colours while it says
  how far it has got.

### Done button (signature)

A round 44px Leaf Green button with a tick. It shrinks a little when pressed (to 88%, 120ms), then
the row fades and folds away and a message offers Undo.

### Today's count (signature)

The sunfleck: a glowing, uneven patch beside the title with the number of plants that need
care.

### Cards

White, 18px corners, 16 or 20px inside, the card shadow. In code: `Paper withBorder radius="lg"`,
from which the theme removes the border.

### Fields

White with a Field Line border, 12px corners, the label above at weight 600 and any help under it in
12px Moss Grey. Text is at least 16px on touch screens, so iPhones don't zoom in. An error shows in
red words under the field, and focus moves there. Save and Cancel stay in view at the bottom; Delete
is at the end of the form, away from them.

### Chips, views and badges

Chips choose one of several things, or, when adding several rooms, each adds one. Views
(Plants, Seeds, Wishlist) are white pills on a Track Grey track. Badges are pale tints with dark
text of the same colour, and can't be pressed.

### Alerts

A pale tint with dark text of the same colour, 12px corners and an icon. On Today, a
weather warning about many plants names three and folds the rest, so care isn't pushed off the
screen.

### Navigation

Four main pages: Today, Plants, Places and Care guide. The current tab has bold text and its icon in
a Leaf Tint pill; in the header, a pale background.

### Motion

A new page fades in over 200ms, and that's the only entrance. Other motion answers something the
person did. With reduced motion, only loading does: spinners, placeholders and a saving button's
label.

## Do's and Don'ts

### Do:

- **Do** keep the sun colours for Today's count.
- **Do** use Leaf Green for what can be pressed or is selected, and grey for the rest.
- **Do** check new colours in light and dark: 4.5:1 for text, 3:1 for graphics.
- **Do** make touch targets at least 44×44px.
- **Do** use theme tokens and the shared components (`PageHeader`, `FormActions`, `EmptyState`,
  `RowLink`).
- **Do** let plant photos bring the colour and variety.

### Don't:

- **Don't** make it game-like: no streaks, points, confetti or mascots.
- **Don't** make it look like a glossy subscription app: no decorative gradients, glass cards or
  promotional panels.
- **Don't** add stronger shadows, or shadows in dark mode, to make something stand out.
- **Don't** put text in capitals.
- **Don't** animate cards as they appear.
- **Don't** hardcode a colour or a size in a component.
