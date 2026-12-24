import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Me } from "../../api/accounts";
import type { Location, Site } from "../../api/places";
import { accessibilityProblems } from "../../test/axe";
import { renderApp } from "../../test/render";
import { ada, server, signInAs } from "../../test/server";

const gardener: Me = { ...ada, role: "gardener" };

const livingRoom: Location = {
  id: 10,
  site_id: 1,
  name: "Living room",
  kind: "indoor",
  temperature_min_c: 18,
  temperature_max_c: 24,
  humidity: "medium",
  exposure: null,
  bed_type: null,
  bed_width_cm: null,
  bed_length_cm: null,
  light_sources: [
    {
      id: 1,
      kind: "window",
      name: "Bay window",
      direction: "N",
      ppfd: null,
      ppfd_distance_cm: 30,
      on_time: null,
      off_time: null,
      enabled: true,
      hours_per_day: null,
      dli: null,
    },
  ],
  light_estimate: true,
  light_now: null,
};

const home: Site = {
  id: 1,
  name: "Home",
  latitude: 52.37,
  longitude: 4.89,
  timezone: "Europe/Amsterdam",
  last_frost: null,
  first_frost: null,
  frost_source: null,
  frost_years: null,
  locations: [livingRoom],
};

/** A phone over HTTPS, like Safari on an iPhone: it asks before giving readings. */
function onAPhone(permission: "granted" | "denied") {
  class StubOrientationEvent extends Event {
    static requestPermission = () => Promise.resolve(permission);
  }
  vi.stubGlobal("DeviceOrientationEvent", StubOrientationEvent);
  vi.stubGlobal("isSecureContext", true);
  const matchMedia = window.matchMedia.bind(window);
  vi.spyOn(window, "matchMedia").mockImplementation((query) =>
    Object.assign(matchMedia(query), { matches: query === "(pointer: coarse)" }),
  );
}

function pointPhone(heading: number) {
  window.dispatchEvent(
    Object.assign(new Event("deviceorientation"), {
      webkitCompassHeading: heading,
      absolute: false,
      alpha: 0,
    }),
  );
}

async function editBayWindow() {
  signInAs(gardener);
  server.use(http.get("*/api/v1/sites", () => HttpResponse.json([home])));
  const { user } = renderApp("/places/1/locations/10");
  await user.click(await screen.findByRole("button", { name: "Edit Bay window" }));
  const dialog = await screen.findByRole("dialog", { name: "Edit Bay window" });
  return { user, dialog };
}

describe("a window's direction from the phone's compass", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("isn't offered on a computer, which has no compass", async () => {
    const { dialog } = await editBayWindow();
    expect(within(dialog).getByRole("combobox", { name: /Direction it faces/ })).toBeVisible();
    expect(
      within(dialog).queryByRole("button", { name: "Use the phone's compass" }),
    ).not.toBeInTheDocument();
  });

  it("fills in the direction the phone points, to check and save", async () => {
    onAPhone("granted");
    let sent: unknown;
    server.use(
      http.put("*/api/v1/light-sources/1", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(livingRoom.light_sources[0]);
      }),
    );
    const { user, dialog } = await editBayWindow();
    expect(await accessibilityProblems(dialog)).toEqual([]);

    await user.click(within(dialog).getByRole("button", { name: "Use the phone's compass" }));
    // A jumpy sensor around south-east: the readings are averaged.
    await waitFor(() => {
      pointPhone(130);
    });
    pointPhone(140);
    pointPhone(135);
    expect(
      await within(dialog).findByText(
        "Your phone says south-east. Check it looks right before you save.",
        undefined,
        { timeout: 3000 },
      ),
    ).toBeVisible();
    await waitFor(() => {
      expect(within(dialog).getByRole("combobox", { name: /Direction it faces/ })).toHaveValue(
        "South-east",
      );
    });

    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(sent).toMatchObject({ kind: "window", direction: "SE" });
    });
  });

  it("says when the compass wasn't allowed, and keeps the direction", async () => {
    onAPhone("denied");
    const { user, dialog } = await editBayWindow();

    await user.click(within(dialog).getByRole("button", { name: "Use the phone's compass" }));
    expect(await within(dialog).findByText(/The compass wasn't allowed/)).toBeVisible();
    expect(within(dialog).getByRole("combobox", { name: /Direction it faces/ })).toHaveValue(
      "North",
    );
  });
});
