import "@fontsource-variable/plus-jakarta-sans";

import {
  alpha,
  AppShell,
  Badge,
  Container,
  createTheme,
  type CSSVariablesResolver,
  darken,
  defaultVariantColorsResolver,
  luminance,
  Menu,
  type MantineColorsTuple,
  Paper,
  Title,
} from "@mantine/core";

/**
 * Sunfleck's look (1.0, "crisp modern"): Plus Jakarta Sans, bundled with the app (no font
 * service is asked), a vivid green, white cards without borders on a soft grey-green page,
 * small dimmed headings inside cards, and one patch of the logo's sun on Today. See
 * docs/STYLE_GUIDE.md ("Look and feel").
 */
const FONT = '"Plus Jakarta Sans Variable", system-ui, -apple-system, "Segoe UI", sans-serif';

/**
 * Sunfleck's green. Filled buttons use shade 7 in light mode, with white text (5.0:1, WCAG AA),
 * and shade 4 in dark mode, with near-black text (8.8:1). Shade 6, the brightest, is for
 * graphics such as icons and progress, which need 3:1.
 */
const leaf: MantineColorsTuple = [
  "#e6f8ee",
  "#ccefdb",
  "#9fe2bd",
  "#6dd49c",
  "#2fd277",
  "#19b562",
  "#12a150",
  "#0c8040",
  "#0a6b36",
  "#07522a",
];

/**
 * Dark mode's greys, with a little green in them: 0 is text, 6 cards and fields, 7 the page.
 */
const dark: MantineColorsTuple = [
  "#eef3f0",
  "#c2ccc6",
  "#97a39d",
  "#6b7872",
  "#2c3730",
  "#232d27",
  "#151c18",
  "#0b100d",
  "#080c0a",
  "#050806",
];

export const theme = createTheme({
  colors: { leaf, dark },
  primaryColor: "leaf",
  // Menus, dialogs, messages and folding sections don't animate for people who ask for less motion.
  respectReducedMotion: true,
  primaryShade: { light: 7, dark: 4 },
  // Text on filled buttons and badges is black or white, whichever reads better on the colour.
  autoContrast: true,
  // Mantine picks that text colour from the light mode shade only: on dark mode's brighter
  // green, filled buttons in the primary colour take its contrast colour (set below).
  variantColorResolver: (input) => {
    const colors = defaultVariantColorsResolver(input);
    const primary = !input.color || input.color === input.theme.primaryColor;
    // Mantine's red is too light for the white words on it: only 3.8:1, and 2.3:1 in dark mode.
    if (input.variant === "filled" && input.color === "red") {
      return {
        ...colors,
        background: "var(--mantine-color-red-9)",
        hover: "var(--mantine-color-red-8)",
        color: "var(--mantine-color-white)",
      };
    }
    return input.variant === "filled" && primary
      ? { ...colors, color: "var(--mantine-primary-color-contrast)" }
      : colors;
  },
  fontFamily: FONT,
  fontFamilyMonospace: "ui-monospace, SFMono-Regular, Menlo, monospace",
  headings: {
    fontFamily: FONT,
    fontWeight: "800",
    sizes: {
      h1: { fontSize: "1.875rem", lineHeight: "1.15" },
      h2: { fontSize: "1.5rem", lineHeight: "1.2" },
      h3: { fontSize: "1.25rem", lineHeight: "1.25" },
      h4: { fontSize: "1.0625rem", lineHeight: "1.3" },
    },
  },
  radius: { xs: "4px", sm: "8px", md: "12px", lg: "18px", xl: "24px" },
  defaultRadius: "md",
  shadows: {
    xs: "0 1px 2px rgba(15, 26, 20, 0.05)",
    sm: "0 1px 3px rgba(15, 26, 20, 0.06), 0 1px 2px rgba(15, 26, 20, 0.04)",
    md: "0 4px 14px rgba(15, 26, 20, 0.08)",
  },
  components: {
    // "reading": the width of reading and form pages (about 640px); lists and grids keep "md".
    Container: Container.extend({
      vars: (_theme, props) =>
        props.size === "reading" ? { root: { "--container-size": "40rem" } } : { root: {} },
    }),
    // Badges in the case they're written in, not capitals: a badge is often a name, and
    // capitals read worse and go wrong in some languages.
    Badge: Badge.extend({
      defaultProps: { tt: "none" },
      // Small badges are lower, but their words aren't smaller: 11px is small enough.
      vars: (_theme, props) => ({
        root: props.size === "sm" ? { "--badge-fz": "var(--badge-fz-md)" } : {},
      }),
    }),
    Menu: Menu.extend({
      defaultProps: {
        // Inside the page's landmarks (the header, the main content), not after them.
        withinPortal: false,
      },
    }),
    // The page is a soft grey-green; cards and fields stay white (or dark grey) on it.
    AppShell: AppShell.extend({
      classNames: { main: "sunfleck-page", header: "sunfleck-bar", footer: "sunfleck-bar" },
    }),
    // A page's cards are bordered Papers with large corners: in this look, they lose the
    // border and get a soft shadow instead. Smaller bordered Papers inside them keep theirs.
    Paper: Paper.extend({
      classNames: (_theme, props) => ({
        root: props.withBorder && props.radius === "lg" ? "sunfleck-card" : undefined,
      }),
    }),
    // Headings inside cards (h2) are small and dimmed, with the page title (h1) above them.
    Title: Title.extend({
      classNames: { root: "sunfleck-title" },
    }),
  },
});

function contrast(a: string, b: string): number {
  const [light, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((light ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
}

/** The colour's darkest shade, darkened until it reads well on its palest tint. */
function lightVariantText(shades: MantineColorsTuple): string {
  let amount = 0.2;
  while (contrast(darken(shades[9], amount), shades[1]) < 4.6 && amount < 0.8) {
    amount += 0.05;
  }
  return darken(shades[9], amount);
}

/**
 * The page behind the cards, and colours changed for WCAG AA contrast (4.5:1 for text), which
 * some of Mantine's defaults miss:
 * - dimmed text: Mantine's is 3.3:1 on white and 3.5:1 on dark cards; these are at least
 *   5.1:1 (light) and 4.7:1 (dark) on every background they're used on;
 * - placeholders ("optional", "e.g. Monstera"): Mantine's are 2.1:1 on white and 3.8:1 on dark
 *   fields; they take the dimmed text's colour;
 * - text in "light" badges and buttons (coloured text on a pale tint of it), e.g. green on
 *   pale green, 3.8:1, or orange on pale yellow, 2.4:1: darkened until it's at least 4.6:1;
 * - the edges of fields, tick boxes and switches (global.css), which need 3:1: Mantine's are 1.5:1 on
 *   white and 1.4:1 on dark cards; these are at least 3.2:1 on cards and on the page.
 */
export const cssVariablesResolver: CSSVariablesResolver = (current) => ({
  variables: {
    // The sun of the logo (public/favicon.svg), for Today's count (`.sunfleck-count`). The
    // text on it is light mode's text colour in both themes: 12.4:1 on the pale end, 7.6:1 on
    // the deep end.
    "--sunfleck-sun-from": "#ffd166",
    "--sunfleck-sun-to": "#ff8a4c",
    "--sunfleck-on-sun": "#0f1a14",
  },
  light: {
    "--mantine-color-dimmed": "#59655f",
    "--mantine-color-placeholder": "var(--mantine-color-dimmed)",
    "--mantine-color-text": "#0f1a14",
    "--sunfleck-page": "#f2f4f3",
    "--sunfleck-bar": "rgba(242, 244, 243, 0.92)",
    "--sunfleck-card-shadow": current.shadows.sm,
    "--sunfleck-track": "#e8ecea",
    "--sunfleck-field-border": "#7f8a84",
    // Grey badges beside a page's title: Mantine's pale grey can't be told from the page.
    "--mantine-color-gray-light": "var(--sunfleck-track)",
    "--sunfleck-sun-glow": "0 6px 18px rgba(255, 138, 76, 0.28)",
    // Links a shade darker than buttons, so they read well on tinted alerts too (5.4:1).
    "--mantine-color-anchor": leaf[8],
    // What's wrong with a field, and the "*" of one that's needed: Mantine's red is 3.3:1.
    "--mantine-color-error": current.colors.red[9],
    ...Object.fromEntries(
      Object.entries(current.colors).map(([name, shades]) => [
        `--mantine-color-${name}-light-color`,
        lightVariantText(shades),
      ]),
    ),
  },
  dark: {
    "--mantine-color-dimmed": "#97a39d",
    "--mantine-color-placeholder": "var(--mantine-color-dimmed)",
    // The bright green of dark mode's filled buttons takes near-black text (8.8:1).
    "--mantine-primary-color-contrast": current.colors.dark[7],
    "--mantine-color-error": current.colors.red[5],
    // Cards, dialogs and fields are a shade lighter than the page.
    "--mantine-color-body": current.colors.dark[6],
    "--sunfleck-page": current.colors.dark[7],
    "--sunfleck-bar": "rgba(11, 16, 13, 0.92)",
    "--sunfleck-card-shadow": "none",
    "--sunfleck-track": current.colors.dark[5],
    "--sunfleck-field-border": current.colors.dark[3],
    "--sunfleck-sun-glow": "0 0 28px rgba(255, 170, 90, 0.22)",
    // Mantine's "light" variants are opaque, deep shades in dark mode (a brick-red alert for
    // a toxic plant): here a translucent tint of the colour, with its pale shade as text.
    ...Object.fromEntries(
      Object.entries(current.colors).flatMap(([name, shades]) => [
        [`--mantine-color-${name}-light`, alpha(shades[6], 0.16)],
        [`--mantine-color-${name}-light-hover`, alpha(shades[6], 0.24)],
        [`--mantine-color-${name}-light-color`, shades[3]],
      ]),
    ),
  },
});
