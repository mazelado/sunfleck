import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { PlantSensor, RoomSensor } from "../../api/sensors";
import { accessibilityProblems } from "../../test/axe";
import { site } from "../../test/place";
import { montyPlant, withPlant } from "../../test/plant";
import { renderApp } from "../../test/render";
import { ada, listOf, server, signInAs } from "../../test/server";

const roomAir: RoomSensor = {
  kind: "temperature",
  plugin_id: "homeassistant",
  sensor_id: "sensor.living_room",
  name: "Living room thermometer",
  value: 21.5,
  measured_at: new Date(Date.now() - 5 * 60_000).toISOString(),
  weekly_air: { value: 21, days: 7, needed: 3 },
};

/** The fake backend's living room, with its sensors, which choosing and removing change. */
function withRoom(initial: RoomSensor[], pluginOn = true) {
  let items = initial;
  const requests: unknown[] = [];
  const url = "*/api/v1/locations/10/sensors";
  server.use(
    http.get("*/api/v1/sites", () => HttpResponse.json([site()])),
    http.get("*/api/v1/locations/10/light", () => HttpResponse.json([])),
    http.get("*/api/v1/locations/10", () => HttpResponse.json({ humidity_estimate: 28 })),
    http.get(url, () => HttpResponse.json({ items, count: items.length, plugin_on: pluginOn })),
    http.get(`${url}/:kind/days`, () => HttpResponse.json(listOf([]))),
    http.put(`${url}/:kind`, async ({ request, params }) => {
      requests.push([params.kind, await request.json()]);
      items = [roomAir];
      return HttpResponse.json(roomAir);
    }),
    http.delete(`${url}/:kind`, ({ params }) => {
      requests.push(["removed", params.kind]);
      items = [];
      return new HttpResponse(null, { status: 204 });
    }),
    http.get("*/api/v1/sensors/choices", () =>
      HttpResponse.json(
        listOf([
          {
            kind: "temperature",
            plugin_id: "homeassistant",
            sensor_id: "sensor.living_room",
            name: "Living room thermometer",
          },
        ]),
      ),
    ),
  );
  return requests;
}

async function findCard() {
  const heading = await screen.findByRole("heading", { name: "Sensors" });
  return heading.closest<HTMLElement>(".mantine-Paper-root") ?? document.body;
}

describe("a room's sensors", () => {
  it("are chosen and removed on the room's page: air only", async () => {
    signInAs(ada);
    const requests = withRoom([]);
    const { user } = renderApp("/places/1/locations/10");

    const card = await findCard();
    expect(
      within(card).getByText("Used for every plant in Living room that doesn't have its own."),
    ).toBeVisible();
    await user.click(within(card).getByRole("button", { name: "Add a sensor" }));
    const dialog = await screen.findByRole("dialog", { name: "Add a sensor" });
    expect(within(dialog).getAllByRole("radio")).toHaveLength(2);
    expect(within(dialog).queryByRole("radio", { name: "Soil moisture" })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("radio", { name: "Temperature" }));
    await user.click(await within(dialog).findByRole("radio", { name: /Living room thermometer/ }));
    expect(await accessibilityProblems(dialog)).toEqual([]);
    await user.click(within(dialog).getByRole("button", { name: "Use this sensor" }));

    expect(await screen.findByText("Saved the temperature sensor for Living room.")).toBeVisible();
    expect(
      await within(card).findByText(
        "Used to predict watering: 21°C on average over the last 7 full days.",
      ),
    ).toBeVisible();

    expect(await accessibilityProblems()).toEqual([]);

    await user.click(
      within(card).getByRole("button", { name: "More actions for the temperature sensor" }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Remove" }));
    const confirm = await screen.findByRole("dialog", { name: "Remove the temperature sensor?" });
    await user.click(within(confirm).getByRole("button", { name: "Remove" }));

    await waitFor(() => {
      expect(requests).toEqual([
        ["temperature", { plugin_id: "homeassistant", sensor_id: "sensor.living_room" }],
        ["removed", "temperature"],
      ]);
    });
  });

  it("can only be seen by a Viewer", async () => {
    signInAs({ ...ada, role: "viewer" });
    withRoom([roomAir]);

    renderApp("/places/1/locations/10");

    const card = await findCard();
    expect(within(card).getByText("Living room thermometer")).toBeVisible();
    expect(within(card).queryByRole("button")).not.toBeInTheDocument();
  });

  it("say that the humidity measured is used, not the room's setting", async () => {
    signInAs(ada);
    withRoom([{ ...roomAir, kind: "humidity", weekly_air: { value: 35, days: 7, needed: 3 } }]);

    renderApp("/places/1/locations/10");

    expect(
      await screen.findByText(/Watering uses this room's humidity sensor instead/),
    ).toBeVisible();
    expect(screen.queryByText(/humidity set for this room/)).not.toBeInTheDocument();
  });

  it("aren't there without a plugin", async () => {
    signInAs(ada);
    withRoom([], false);
    renderApp("/places/1/locations/10");

    await screen.findByRole("heading", { level: 1, name: "Living room" });
    await screen.findByText(/28%/);
    expect(screen.queryByRole("heading", { name: "Sensors" })).not.toBeInTheDocument();
  });
});

describe("a plant's page", () => {
  const own: PlantSensor = {
    ...roomAir,
    name: "Cabinet thermometer",
    calibration: null,
    daily_light: null,
  };

  function withPlantSensors(items: PlantSensor[]) {
    withRoom([roomAir]);
    withPlant(montyPlant());
    server.use(
      http.get("*/api/v1/plants/7/sensors", () =>
        HttpResponse.json({ items, count: items.length, plugin_on: true, room: [roomAir] }),
      ),
      http.get("*/api/v1/plants/7/sensors/:kind/days", () => HttpResponse.json(listOf([]))),
    );
  }

  it("shows its room's sensor, with a link to change it there", async () => {
    signInAs(ada);
    withPlantSensors([]);

    renderApp("/plants/7");

    const card = await findCard();
    expect(within(card).getByText("Living room thermometer")).toBeVisible();
    expect(within(card).getByRole("link", { name: "From Living room" })).toHaveAttribute(
      "href",
      "/places/1/locations/10",
    );
    expect(within(card).queryByRole("button", { name: /More actions/ })).not.toBeInTheDocument();
    // For a plant whose air is different.
    expect(within(card).getByRole("button", { name: "Add a sensor" })).toBeVisible();
  });

  it("shows only its own once that has enough readings", async () => {
    signInAs(ada);
    withPlantSensors([own]);

    renderApp("/plants/7");

    const card = await findCard();
    expect(within(card).getByText("Cabinet thermometer")).toBeVisible();
    expect(within(card).queryByText("Living room thermometer")).not.toBeInTheDocument();
  });

  it("shows both while its own has too few readings", async () => {
    signInAs(ada);
    withPlantSensors([{ ...own, weekly_air: { value: null, days: 1, needed: 3 } }]);

    renderApp("/plants/7");

    const card = await findCard();
    expect(within(card).getByText("Cabinet thermometer")).toBeVisible();
    expect(within(card).getByText("Living room thermometer")).toBeVisible();
  });
});
