import { expect, type Page, type Route, test } from "@playwright/test";

import { type Cost, withinBudget } from "./effort";

// How much the core tasks cost, against the demo household (see the demo_household command).
// Each has a budget: when a change makes a task cost more, this fails. The baseline and the
// reasons for each budget are in docs/usability.md. The tasks change the household, so they
// run in order, each starting from the page a person would be on.
test.describe.configure({ mode: "serial" });

// A photo to upload; the path is from the frontend folder, where the tests run.
const PHOTO = "../docs/screenshots/photos/aloe-vera.webp";

const BUDGETS = {
  waterFromToday: { taps: 1, fields: 0, pages: 0 },
  waterAllDue: { taps: 1, fields: 0, pages: 0 },
  snooze: { taps: 2, fields: 0, pages: 0 },
  putOffFromPlantPage: { taps: 3, fields: 0, pages: 1 },
  careFromPlantPage: { taps: 3, fields: 0, pages: 1 },
  findPlant: { taps: 2, fields: 1, pages: 2 },
  addPlant: { taps: 7, fields: 3, pages: 3 },
  acceptRoutine: { taps: 1, fields: 0, pages: 0 },
  addPhoto: { taps: 2, fields: 1, pages: 1 },
  changeInterval: { taps: 4, fields: 1, pages: 1 },
  editPot: { taps: 3, fields: 1, pages: 3 },
  addLightFromPlant: { taps: 6, fields: 0, pages: 3 },
  movePlant: { taps: 4, fields: 0, pages: 1 },
  addRoomWithWindow: { taps: 7, fields: 1, pages: 3 },
  invite: { taps: 3, fields: 1, pages: 2 },
  calendar: { taps: 4, fields: 0, pages: 2 },
  waterOffline: { taps: 1, fields: 0, pages: 0 },
} satisfies Record<string, Cost>;

let page: Page;

/** Sign in as the demo household's Ada on `on`. */
async function signIn(on: Page) {
  await on.goto("/sign-in");
  await on.getByLabel("Email").fill("ada@example.com");
  await on.getByRole("textbox", { name: /^Password/ }).fill("a long and unusual passphrase");
  await on.getByRole("button", { name: "Sign in" }).click();
  await expect(on.getByRole("heading", { name: "Today" })).toBeVisible();
}

test.beforeAll(async ({ browser }) => {
  // Copying the calendar's address needs the clipboard.
  page = await browser.newPage({ permissions: ["clipboard-read", "clipboard-write"] });
  await signIn(page);
});

test.afterAll(async () => {
  await page.close();
});

/** Start a task from one of the main pages. Getting there isn't counted. */
async function startOn(path: string, heading: string | RegExp) {
  await page.goto(path);
  await expect(page.getByRole("heading", { name: heading, level: 1 })).toBeVisible();
}

const nav = () => page.getByRole("navigation", { name: "Main" });

// Today: Dragon tree and Golden pothos in the living room, and the Avocado seedling in the
// kitchen, need water; the Aloe is coming up.
test("water every plant in a room that needs it, from Today", async () => {
  await startOn("/", "Today");
  await withinBudget(page, BUDGETS.waterAllDue, async (effort) => {
    await effort.tap(page.getByRole("button", { name: /^Water all \d/ }));
    await expect(page.getByText("Watered: 2 plants")).toBeVisible();
  });
});

test("log a watering from Today", async () => {
  await startOn("/", "Today");
  await withinBudget(page, BUDGETS.waterFromToday, async (effort) => {
    await effort.tap(page.getByRole("button", { name: "Done: Water Avocado seedling" }));
    await expect(page.getByRole("button", { name: "Done: Water Avocado seedling" })).toBeHidden();
  });
  // One more tap says how the soil was.
  await page
    .getByRole("group", { name: "How was the soil when you watered today?" })
    .getByText("Just right")
    .click();
  await expect(page.getByText(/^Noted: your answers help/)).toBeVisible();
});

test("snooze care from Today", async () => {
  await startOn("/", "Today");
  await withinBudget(page, BUDGETS.snooze, async (effort) => {
    await effort.tap(page.getByRole("button", { name: "Later: Water Aloe" }));
    await effort.tap(page.getByRole("menuitem", { name: "Snooze for a week" }));
    await expect(page.getByText(/Aloe: snoozed until/)).toBeVisible();
  });
});

test("put a plant's care off from its page", async () => {
  await startOn("/plants", "Plants");
  await withinBudget(page, BUDGETS.putOffFromPlantPage, async (effort) => {
    await effort.tap(page.getByRole("link", { name: /^Dragon tree/ }));
    await effort.tap(page.getByRole("button", { name: "Options for Water", exact: true }));
    await effort.tap(page.getByRole("menuitem", { name: "3 days later" }));
    await expect(page.getByText(/^Water Dragon tree: snoozed until/)).toBeVisible();
  });
});

test("a care row's menu shows above the rows below it", async () => {
  // The cards' rise-in animation once kept each card in its own layer, so the next card
  // covered the menu: only its first item could be tapped.
  await startOn("/", "Today");
  await page
    .getByRole("button", { name: /^Later: / })
    .first()
    .click();
  const items = page.getByRole("menuitem");
  for (const item of await items.all()) {
    await item.click({ trial: true }); // fails if something else would receive the tap
  }
  await page.keyboard.press("Escape");
});

test("log care from a plant's page, with how the soil was", async () => {
  await startOn("/plants", "Plants");
  await withinBudget(page, BUDGETS.careFromPlantPage, async (effort) => {
    await effort.tap(page.getByRole("link", { name: /^Flaming Katy/ }));
    await effort.tap(page.getByRole("button", { name: "Water", exact: true }));
    const soil = page.getByRole("group", { name: "How was the soil when you watered today?" });
    await effort.tap(soil.getByText("Just right"));
    await expect(page.getByText("Soil: Just right")).toBeVisible();
  });
});

test("find a plant by name", async () => {
  await startOn("/", "Today");
  await withinBudget(page, BUDGETS.findPlant, async (effort) => {
    await effort.tap(nav().getByRole("link", { name: "Plants" }));
    await effort.type(page.getByLabel("Search plants"), "aloe");
    await effort.tap(page.getByRole("link", { name: /^Aloe/ }));
    await expect(page.getByRole("heading", { name: "Aloe", level: 1 })).toBeVisible();
  });
});

test("add a plant to a room, with its species", async () => {
  await startOn("/", "Today");
  await withinBudget(page, BUDGETS.addPlant, async (effort) => {
    await effort.tap(nav().getByRole("link", { name: "Plants" }));
    await effort.tap(page.getByRole("link", { name: "Add a plant" }).first());
    await effort.type(page.getByRole("combobox", { name: /^Species/ }), "monstera");
    await effort.tap(page.getByRole("option", { name: /Monstera deliciosa/ }));
    await effort.type(page.getByRole("textbox", { name: /^Name/ }), "Monty");
    await effort.choose(page.getByRole("combobox", { name: /^Room or spot/ }), /Kitchen/);
    await effort.type(page.getByRole("textbox", { name: /Pot diameter/ }), "15");
    await effort.tap(page.getByText("A few days ago", { exact: true })); // a chip
    await effort.tap(page.getByRole("button", { name: "Save" }));
    await expect(page.getByRole("heading", { name: "Monty", level: 1 })).toBeVisible();
  });
});

test("accept a new plant's suggested routine", async () => {
  // On the new plant's page, where the last task left off.
  await withinBudget(page, BUDGETS.acceptRoutine, async (effort) => {
    await effort.tap(page.getByRole("button", { name: "Add to the schedule" }));
    await expect(page.getByRole("button", { name: /^Water schedule: / })).toBeVisible();
  });
});

test("add a photo of a plant", async () => {
  await startOn("/plants", "Plants");
  await withinBudget(page, BUDGETS.addPhoto, async (effort) => {
    await effort.tap(page.getByRole("link", { name: /^Monty/ }));
    const chooser = page.waitForEvent("filechooser");
    await effort.tap(page.getByRole("button", { name: "Add a photo of Monty" })); // on the cover
    await effort.choosePhoto(await chooser, PHOTO);
    // Its first photo is its cover, at the top of the page.
    await expect(page.getByRole("button", { name: "Open the photo of Monty" })).toBeVisible();
  });
});

test("water a plant every 5 days instead of the predicted interval", async () => {
  await startOn("/plants", "Plants");
  await withinBudget(page, BUDGETS.changeInterval, async (effort) => {
    await effort.tap(page.getByRole("link", { name: /^Monty/ }));
    await effort.tap(page.getByRole("button", { name: /^Water schedule: / }));
    await effort.tap(page.getByRole("dialog").getByText("Every few days"));
    await effort.type(page.getByRole("textbox", { name: /Every how many days/ }), "5");
    await effort.tap(page.getByRole("button", { name: "Save" }));
    await expect(page.getByText("Every 5 days")).toBeVisible();
  });
});

test("change a plant's pot size", async () => {
  await startOn("/plants", "Plants");
  await withinBudget(page, BUDGETS.editPot, async (effort) => {
    await effort.tap(page.getByRole("link", { name: /^Monty/ }));
    await effort.tap(page.getByRole("link", { name: "Edit" }));
    await effort.type(page.getByRole("textbox", { name: /Pot diameter/ }), "19");
    await effort.tap(page.getByRole("button", { name: "Save" }));
    await expect(page.getByRole("heading", { name: "Monty", level: 1 })).toBeVisible();
  });
});

test("add a room, with a window", async () => {
  await startOn("/", "Today");
  await withinBudget(page, BUDGETS.addRoomWithWindow, async (effort) => {
    await effort.tap(nav().getByRole("link", { name: "Places" }));
    // One place: the Places tab shows its rooms, and adding one, itself.
    await effort.tap(page.getByRole("link", { name: "Add a room or spot" }).first());
    await effort.type(page.getByRole("textbox", { name: /^Name/ }), "Bedroom");
    await effort.tap(page.getByRole("button", { name: "Save" }));
    await effort.tap(page.getByRole("button", { name: "Add a window" }));
    await effort.choose(page.getByRole("combobox", { name: /Direction it faces/ }), "West");
    await effort.tap(page.getByRole("button", { name: "Save" }));
    await expect(page.getByText("West window", { exact: true })).toBeVisible();
  });
});

test("move a plant to another room", async () => {
  await startOn("/places", "Home");
  await withinBudget(page, BUDGETS.movePlant, async (effort) => {
    await effort.tap(page.getByRole("link", { name: /^Bedroom/ }));
    await effort.tap(page.getByRole("button", { name: "Move plants here" }));
    await effort.tap(page.getByRole("checkbox", { name: "Monty" }));
    await effort.tap(page.getByRole("button", { name: "Move here" }));
    await expect(page.getByRole("link", { name: /^Monty/ })).toBeVisible();
  });
});

test("give a plant a grow light its room doesn't have yet", async () => {
  await startOn("/plants", "Plants");
  await withinBudget(page, BUDGETS.addLightFromPlant, async (effort) => {
    await effort.tap(page.getByRole("link", { name: /^Monty/ }));
    await effort.tap(page.getByRole("link", { name: "Edit" }));
    await effort.tap(page.getByRole("button", { name: "Add a window or grow light" }));
    await effort.tap(page.getByRole("dialog").getByText("Grow light", { exact: true }));
    await effort.tap(page.getByRole("dialog").getByRole("button", { name: "Save" }));
    await expect(page.getByRole("checkbox", { name: /Grow light/ })).toBeChecked();
    await expect(page.getByRole("dialog")).toBeHidden();
    await effort.tap(page.getByRole("button", { name: "Save" }));
    await expect(page.getByRole("heading", { name: "Monty", level: 1 })).toBeVisible();
  });
});

test("invite someone to the household", async () => {
  await startOn("/", "Today");
  await withinBudget(page, BUDGETS.invite, async (effort) => {
    await effort.tap(page.getByRole("link", { name: "Settings" }));
    await effort.tap(page.getByRole("link", { name: "Invite someone" }));
    await effort.type(
      page.getByRole("textbox", { name: /Their email address/ }),
      "bea@example.com",
    );
    await effort.tap(page.getByRole("button", { name: "Create invitation" }));
    await expect(page.getByText("bea@example.com").first()).toBeVisible();
  });
});

test("put care in a calendar app", async () => {
  await startOn("/", "Today");
  await withinBudget(page, BUDGETS.calendar, async (effort) => {
    await effort.tap(page.getByRole("link", { name: "Settings" }));
    await effort.tap(page.getByRole("link", { name: "Notifications" }));
    await effort.tap(page.getByRole("button", { name: "Get a calendar address" }));
    await effort.tap(page.getByRole("button", { name: "Copy" }));
    await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  });
});

const LATE_MS = 5 * 60_000;

interface Timeline {
  items: { care_event: { client_id: string | null; performed_at: string } | null }[];
}

test("log care with no connection: kept, and sent once it's back, as done then", async ({
  browser,
}) => {
  // A phone of its own, with a clock the test can move on: five minutes behind, so the care is
  // done five minutes before Sunfleck gets it (its own clock isn't moved). "No connection" is
  // Sunfleck not answering, which the app treats as the phone being offline: Playwright can't
  // reliably take a page offline once a service worker controls it (its requests can still
  // reach the server), so the service worker is left out here.
  const context = await browser.newContext({ serviceWorkers: "block" });
  const phone = await context.newPage();
  await phone.clock.install({ time: Date.now() - LATE_MS });
  await signIn(phone);
  await phone.goto("/plants");
  await phone.getByRole("link", { name: /^Flaming Katy/ }).click();
  await expect(phone.getByRole("heading", { name: "Flaming Katy", level: 1 })).toBeVisible();
  const plantId = new URL(phone.url()).pathname.split("/").pop() ?? "";
  const sent: string[] = [];
  phone.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith(`/plants/${plantId}/care-events`))
      sent.push((request.postDataJSON() as { client_id: string }).client_id);
  });

  // The phone saves what it loaded for offline use at most once a second (savedCache.ts): it has
  // this plant before the signal goes, as it would long before anyone walks into the garden.
  // Without the wait, the test can cut the connection inside that second, and only depends on
  // how slowly the page happened to settle.
  const savedPlant = () =>
    phone.evaluate((id) => {
      const saved = JSON.parse(localStorage.getItem("sunfleck-saved-cache") ?? "null") as {
        clientState: { queries: { queryKey: unknown[] }[] };
      } | null;
      return (saved?.clientState.queries ?? []).some(
        ({ queryKey }) => queryKey[0] === "plants" && queryKey[1] === id && queryKey.length === 2,
      );
    }, Number(plantId));
  await expect.poll(savedPlant).toBe(true);

  const unreachable = (route: Route) => route.abort("internetdisconnected");

  // No signal in the garden: the same one tap as with it.
  await context.route("**/api/**", unreachable);
  const done = await phone.evaluate(() => Date.now());
  await withinBudget(phone, BUDGETS.waterOffline, async (effort) => {
    await effort.tap(phone.getByRole("button", { name: "Water", exact: true }));
    await expect(phone.getByText("Kept on this phone", { exact: false })).toBeVisible();
  });
  // In its row in the Care card, and at the top of the history.
  await expect(phone.getByText("Waiting to send", { exact: true })).toHaveCount(2);

  // Opened again, still without a connection: the plant as last loaded, and the care still kept.
  await phone.reload();
  await expect(phone.getByRole("heading", { name: "Flaming Katy", level: 1 })).toBeVisible();
  await expect(phone.getByText("Offline · 1 care waiting to send")).toBeVisible();
  await expect(phone.getByText("Waiting to send", { exact: true })).toHaveCount(2);

  // Five minutes later, Sunfleck can be reached again, and the app's minute check notices. (The
  // clock moves first, so whatever is sent once it can be reached is sent late.)
  await phone.clock.fastForward(LATE_MS);
  await context.unroute("**/api/**", unreachable);
  await phone.clock.fastForward(60_000);
  await expect(phone.getByText("Waiting to send", { exact: true })).toHaveCount(0);

  // Logged once, at the time it was done, not when it was sent.
  const [id] = sent;
  const logged = async () => {
    const answer = await phone.request.get(`/api/v1/plants/${plantId}/timeline`);
    return ((await answer.json()) as Timeline).items.filter(
      (item) => id !== undefined && item.care_event?.client_id === id,
    );
  };
  await expect.poll(async () => (await logged()).length).toBe(1);
  const at = Date.parse((await logged())[0]?.care_event?.performed_at ?? "");
  expect(Math.abs(at - done)).toBeLessThan(10_000);
  await context.close();
});
