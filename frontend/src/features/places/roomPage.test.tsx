import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { LightSource, Site } from "../../api/places";
import { location, site } from "../../test/place";
import { renderApp } from "../../test/render";
import { ada, server, signInAs } from "../../test/server";

const southWindow: LightSource = {
  id: 1,
  kind: "window",
  name: "",
  direction: "S",
  ppfd: null,
  ppfd_distance_cm: 30,
  on_time: null,
  off_time: null,
  enabled: true,
  hours_per_day: null,
  dli: null,
};

function withSite(home: Site) {
  server.use(
    http.get("*/api/v1/sites", () => HttpResponse.json([home])),
    http.get("*/api/v1/locations/10/light", () => HttpResponse.json([])),
  );
}

async function choose(user: UserEvent, field: HTMLElement, option: string) {
  await user.click(field);
  const listbox = document.getElementById(field.getAttribute("aria-controls") ?? "");
  if (!listbox) throw new Error("The dropdown didn't open");
  await user.click(within(listbox).getByRole("option", { name: option, hidden: true }));
}

describe("a room's page", () => {
  it("tells windows without a name apart, by the way they face", async () => {
    signInAs(ada);
    const eastWindow: LightSource = { ...southWindow, id: 2, direction: "E" };
    withSite(site({ locations: [location({ light_sources: [southWindow, eastWindow] })] }));

    renderApp("/places/1/locations/10");

    expect(await screen.findByRole("button", { name: "Edit South window" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Delete East window" })).toBeVisible();
  });

  it("asks for the direction of a window itself, and gives the focus back after", async () => {
    signInAs(ada);
    withSite(site());
    // No handler for saving: a request would fail the test.
    const { user } = renderApp("/places/1/locations/10");

    const add = await screen.findByRole("button", { name: "Add a window" });
    await user.click(add);
    const dialog = await screen.findByRole("dialog", { name: "Add a window" });
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(await within(dialog).findAllByText("Choose the direction it faces.")).toHaveLength(1);
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => {
      expect(add).toHaveFocus();
    });
  });

  it("offers to set the sun of a spot outdoors, and shows it once it's set", async () => {
    signInAs(ada);
    const balcony = location({ name: "Balcony", kind: "outdoor" });
    withSite(site({ locations: [balcony, { ...balcony, id: 11, exposure: "full_sun" }] }));

    const { router } = renderApp("/places/1/locations/10");

    expect(await screen.findByRole("link", { name: "Set the sun exposure" })).toHaveAttribute(
      "href",
      "/places/1/locations/10/edit",
    );
    await router.navigate("/places/1/locations/11");
    expect(await screen.findByText("Full sun (6+ hours of direct sun)")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Set the sun exposure" })).not.toBeInTheDocument();
  });
});

describe("adding rooms", () => {
  it("adds a room with its window in one go", async () => {
    signInAs(ada);
    withSite(site());
    let sent: unknown;
    server.use(
      http.post("*/api/v1/sites/1/locations", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(location(), { status: 201 });
      }),
    );
    const { user } = renderApp("/places/1/locations/new");

    await user.type(await screen.findByRole("textbox", { name: "Name" }), "Study");
    await choose(
      user,
      screen.getByRole("combobox", { name: "Which way does its window face?" }),
      "West",
    );
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(sent).toMatchObject({ name: "Study", kind: "indoor", direction: "W" });
    });
  });

  it("offers only rooms that aren't there yet, and keeps what's typed on Escape", async () => {
    signInAs(ada);
    withSite(site({ locations: [location({ name: "kitchen" })] }));
    server.use(
      http.post("*/api/v1/sites/1/locations/several", () => HttpResponse.json([], { status: 201 })),
    );
    const { user } = renderApp("/places");

    const open = await screen.findByRole("button", { name: "Add several rooms" });
    await user.click(open);
    const dialog = await screen.findByRole("dialog", { name: "Add several rooms" });
    expect(within(dialog).getByRole("checkbox", { name: "Bedroom" })).toBeInTheDocument();
    expect(within(dialog).queryByRole("checkbox", { name: "Kitchen" })).not.toBeInTheDocument();
    // Not answered isn't the same as "No window".
    expect(within(dialog).getByRole("combobox", { name: "Room 1: Window faces" })).toHaveValue("");

    await user.type(within(dialog).getByLabelText("Room 1"), "Attic");
    await user.keyboard("{Escape}");
    expect(within(dialog).getByLabelText("Room 1")).toHaveValue("Attic");

    await user.click(within(dialog).getByRole("button", { name: "Add 1 room" }));
    expect(await screen.findByText("Added 1 room.")).toBeVisible();
    await waitFor(() => {
      expect(open).toHaveFocus();
    });
  });
});
