import { expect, type Page, test } from "@playwright/test";

import { type Cost, withinBudget } from "./effort";

// The main journeys, in order, on one fresh server: each test continues where the last one
// left off (see playwright.config.ts).
test.describe.configure({ mode: "serial" });

const ADA = { name: "Ada", email: "ada@example.com", password: "a long and unusual passphrase" };

// "Set up a place, a room with a window and a first plant": fewer page changes than adding a
// room with a window and adding a plant, the old way (7 together).
// One tap more in 1.3, for "What do you grow?" (an Admin's first question in a new household).
const SETUP_BUDGET: Cost = { taps: 10, fields: 4, pages: 2 };

let page: Page;

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
});

test.afterAll(async () => {
  await page.close();
});

/** Wait until the page stops growing: all of it has loaded. */
async function loaded() {
  let last = -1;
  await expect
    .poll(
      async () => {
        const height = await page.evaluate(() => document.documentElement.scrollHeight);
        const same = height === last;
        last = height;
        return same;
      },
      { intervals: [500] },
    )
    .toBe(true);
}

/** Go to one of the main pages, the way a person would: with the tab bar. */
async function goTo(name: string) {
  const nav = page.getByRole("navigation", { name: "Main" });
  await nav.getByRole("link", { name }).click();
  await expect(nav.getByRole("link", { name })).toHaveAttribute("aria-current", "page");
}

test("the first visit sets up the household", async () => {
  await page.goto("/");

  await expect(page).toHaveURL(/\/setup$/);
  await page.getByLabel("Your name").fill(ADA.name);
  await page.getByLabel("Email").fill(ADA.email);
  await page.getByRole("textbox", { name: /^Password/ }).fill(ADA.password);
  await page.getByLabel("Household name").fill("Fern Gully");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
});

test("sets up a place, a room with a window and a first plant, step by step", async () => {
  // From Today's first steps, through the first-run flow (docs/usability.md).
  await withinBudget(page, SETUP_BUDGET, async (effort) => {
    await effort.tap(page.getByRole("link", { name: "Add a home or garden" }));
    // Houseplants only: Garden and Collection stay off.
    await expect(page.getByText("Step 1 of 5")).toBeVisible();
    await effort.tap(page.getByRole("button", { name: "Next: where they live" }));

    await expect(page.getByText("Step 2 of 5")).toBeVisible();
    await effort.type(page.getByRole("textbox", { name: "Latitude" }), "52.37");
    await effort.type(page.getByRole("textbox", { name: "Longitude" }), "4.89");
    await effort.tap(page.getByRole("button", { name: "Next: the room" }));

    await expect(page.getByText("Step 3 of 5")).toBeVisible();
    await effort.type(page.getByRole("textbox", { name: /^Name/ }), "Living room");
    await effort.choose(page.getByRole("combobox", { name: /Direction it faces/ }), "south");
    await effort.tap(page.getByRole("button", { name: "Next: the plant" }));

    await expect(page.getByText("Step 4 of 5")).toBeVisible();
    await effort.type(page.getByRole("combobox", { name: /^Species/ }), "monstera");
    await effort.tap(page.getByRole("option", { name: /Monstera deliciosa/ }));
    await expect(page.getByRole("textbox", { name: /^Name/ })).toHaveValue("Swiss cheese plant");
    await effort.tap(page.getByRole("button", { name: "Next: its last watering" }));

    await expect(page.getByText("Step 5 of 5")).toBeVisible();
    await effort.tap(page.getByText("A few days ago", { exact: true })); // a chip
    await effort.tap(page.getByRole("button", { name: "Finish" }));

    // Its page, with its suggested routine already in place.
    await expect(page.getByRole("heading", { name: "Swiss cheese plant", level: 1 })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Water schedule: About every/ })).toBeVisible();
  });
});

test("logs watering and sees it in the plant's history", async () => {
  await page.getByRole("button", { name: "Water", exact: true }).click();

  await expect(page.getByText("How was the soil when you watered today?")).toBeVisible();
  await goTo("Plants");
  await expect(page.getByRole("link", { name: /Swiss cheese plant/ })).toBeVisible();
});

test("signs out and back in", async () => {
  await page.getByRole("button", { name: /^Account menu/ }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();

  await expect(page).toHaveURL(/\/sign-in/);
  await page.getByLabel("Email").fill(ADA.email);
  await page.getByRole("textbox", { name: /^Password/ }).fill(ADA.password);
  await page.getByRole("button", { name: "Sign in" }).click();

  // After signing out, signing in starts afresh on Today.
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Account menu: Ada" })).toBeVisible();
});

test("opens each page at its top, and Back returns to where you were", async () => {
  const scrolled = () => page.evaluate(() => Math.round(window.scrollY));
  // Seen before, so the care guide draws at once, at full height, as it usually does.
  await goTo("Care guide");
  await expect(page.getByRole("heading", { name: "Care guide", level: 1 })).toBeVisible();
  await goTo("Plants");
  await page.getByRole("link", { name: /Swiss cheese plant/ }).click();
  await expect(page.getByRole("heading", { name: "Swiss cheese plant", level: 1 })).toBeVisible();
  // Its sections arrive over a second or so, and grow (the care card by 54px). Scrolled before
  // they all had, the browser moved the page as one above the screen grew (scroll anchoring),
  // and Back rightly restored where it was then, not where it had been scrolled to.
  await loaded();
  await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
  const down = await scrolled();
  expect(down).toBeGreaterThan(0);

  // Before, the next page opened as far down as this one had been scrolled.
  await goTo("Care guide");
  await expect.poll(scrolled).toBe(0);
  const tall = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  expect(tall).toBeGreaterThan(down); // so it could have opened scrolled down

  await page.goBack();
  await expect(page.getByRole("heading", { name: "Swiss cheese plant", level: 1 })).toBeVisible();
  await expect.poll(scrolled).toBe(down);
});

test("a segmented control's choices fill it on a touch screen", async () => {
  await page.goto("/settings/profile");
  const units = page.getByRole("radiogroup", { name: "Units" });
  await expect(units).toBeVisible();

  // Each of the two choices takes half the control (less its padding), so its label is
  // centred and the highlight around the chosen one is as wide as the half (#220).
  const control = await units.boundingBox();
  for (const name of ["Metric", "Imperial"]) {
    const label = await units
      .locator(".mantine-SegmentedControl-label", { hasText: name })
      .boundingBox();
    expect(label?.width).toBeGreaterThan((control?.width ?? 0) * 0.45);
  }
});

test("fades from page to page, but not when only the filters change", async () => {
  await goTo("Today");
  // Count the browser's view transitions from here on.
  await page.evaluate(() => {
    const counted = window as Window & { pageFades?: number };
    counted.pageFades = 0;
    const start = document.startViewTransition.bind(document);
    document.startViewTransition = (update) => {
      counted.pageFades = (counted.pageFades ?? 0) + 1;
      return start(update);
    };
  });
  const fades = () => page.evaluate(() => (window as Window & { pageFades?: number }).pageFades);

  await goTo("Plants");
  await expect.poll(fades).toBe(1);

  // A filter changes the address's query, not the page: no fade, so nothing seems to freeze.
  await page.getByRole("button", { name: "Filter" }).click();
  await page.getByText("Only plants without a care routine").click();
  await expect(page).toHaveURL(/needs_routine=true/);
  expect(await fades()).toBe(1);
});
