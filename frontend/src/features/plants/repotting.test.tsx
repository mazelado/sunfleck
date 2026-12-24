import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { montyPlant, withPlant } from "../../test/plant";
import { renderApp } from "../../test/render";
import { ada, server, signInAs } from "../../test/server";

function withNoSensors() {
  server.use(
    http.get("*/api/v1/plants/:plantId/sensors", () =>
      HttpResponse.json({ items: [], count: 0, room: [], plugin_on: false }),
    ),
  );
}

async function aboutCard(): Promise<HTMLElement> {
  const heading = await screen.findByRole("heading", { name: "About" });
  return heading.closest("div.mantine-Paper-root") as HTMLElement;
}

describe("repotting, next to the pot", () => {
  it("says when it was last repotted, and the signs it's time, with a way to log it", async () => {
    signInAs(ada);
    withNoSensors();
    withPlant(montyPlant({ last_repotted_at: "2025-04-01T09:00:00Z" }));

    const { user } = renderApp("/plants/7");

    const about = await aboutCard();
    expect(within(about).getByText("Last repotted")).toBeVisible();
    expect(within(about).getByText(/2025/)).toBeVisible();
    const when = within(about).getByRole("button", { name: "When to repot?" });
    expect(when).toHaveAttribute("aria-expanded", "false");
    await user.click(when);
    expect(when).toHaveAttribute("aria-expanded", "true");
    // Once it has finished opening.
    await waitFor(() => {
      expect(within(about).getByText(/Roots coming out of the drainage holes/)).toBeVisible();
    });
    expect(within(about).getByText(/about 2.5–5 cm wider/)).toBeVisible();

    await user.click(within(about).getByRole("button", { name: "Log a repot" }));

    const dialog = await screen.findByRole("dialog", { name: "Log care" });
    expect(within(dialog).getByRole("combobox", { name: "What did you do?" })).toHaveValue("Repot");
    expect(within(dialog).getByRole("group", { name: "The new pot" })).toBeVisible();
  });

  it("says when it hasn't been logged, and viewers can't log it", async () => {
    signInAs({ ...ada, role: "viewer" });
    withNoSensors();
    withPlant(montyPlant({ last_repotted_at: null }));

    const { user } = renderApp("/plants/7");

    const about = await aboutCard();
    expect(within(about).getByText("Not logged yet")).toBeVisible();
    await user.click(within(about).getByRole("button", { name: "When to repot?" }));
    expect(within(about).queryByRole("button", { name: "Log a repot" })).not.toBeInTheDocument();
  });

  it("isn't shown for a plant in the ground", async () => {
    signInAs(ada);
    withNoSensors();
    withPlant(montyPlant({ container_material: "in_ground" }));

    renderApp("/plants/7");

    const about = await aboutCard();
    expect(within(about).queryByText("When to repot?")).not.toBeInTheDocument();
  });
});
