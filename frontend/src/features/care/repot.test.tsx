import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { Me } from "../../api/accounts";
import { montyPlant, withPlant } from "../../test/plant";
import { renderApp } from "../../test/render";
import { ada, builtinCareTypes, server, signInAs } from "../../test/server";

const gardener: Me = { ...ada, role: "gardener" };
const repot = builtinCareTypes.find((each) => each.key === "repot");

const soilSensor = {
  kind: "soil_moisture",
  plugin_id: "homeassistant",
  sensor_id: "sensor.monty_soil",
  name: "Monty soil",
  value: 35,
  measured_at: new Date().toISOString(),
  calibration: {
    watering_point: 30,
    answers: 4,
    needed: 3,
    ready: true,
    agrees: true,
    since: null,
  },
  daily_light: null,
  weekly_air: null,
};

/** The fake server: Monty in a 12 cm plastic pot, with or without a soil sensor. */
function withMonty(sensor: boolean) {
  withPlant(
    montyPlant({
      container_diameter_cm: 12,
      container_material: "plastic",
      soil_type: "potting_mix",
    }),
  );
  const logged: Record<string, unknown>[] = [];
  const recalibrated: string[] = [];
  server.use(
    http.get("*/api/v1/plants/:plantId/sensors", () =>
      HttpResponse.json({
        items: sensor ? [soilSensor] : [],
        count: 0,
        room: [],
        plugin_on: sensor,
      }),
    ),
    http.get("*/api/v1/plants/:plantId/sensors/:kind/days", () =>
      HttpResponse.json({ items: [], count: 0 }),
    ),
    http.post("*/api/v1/plants/:plantId/care-events", async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      logged.push(body);
      return HttpResponse.json(
        {
          id: 30,
          plant_id: 7,
          care_type: repot,
          performed_at: new Date().toISOString(),
          performed_by: null,
          sitter_name: "",
          notes: "",
          feedback: null,
          amount_ml: null,
          fertilizer: null,
          strength: null,
          skipped: Boolean(body.skipped),
          estimated: false,
        },
        { status: 201 },
      );
    }),
    http.post("*/api/v1/plants/:plantId/sensors/:kind/recalibrate", ({ params }) => {
      recalibrated.push(String(params.kind));
      return HttpResponse.json(soilSensor);
    }),
  );
  return { logged, recalibrated };
}

async function openRepot() {
  const { user } = renderApp("/plants/7");
  await user.click(await screen.findByRole("button", { name: "Add earlier care" }));
  const dialog = await screen.findByRole("dialog", { name: "Log care" });
  await user.click(within(dialog).getByRole("combobox", { name: "What did you do?" }));
  await user.click(await screen.findByRole("option", { name: "Repot" }));
  return { user, dialog };
}

describe("logging a repot", () => {
  it("gives the plant its new pot, starting from the one it has", async () => {
    signInAs(gardener);
    const { logged, recalibrated } = withMonty(false);

    const { user, dialog } = await openRepot();

    const pot = within(dialog).getByRole("group", { name: "The new pot" });
    const diameter = within(pot).getByLabelText(/^Pot diameter/);
    expect(diameter).toHaveValue("12");
    expect(within(pot).getByRole("combobox", { name: "Pot material" })).toHaveValue("Plastic");
    await user.clear(diameter);
    await user.type(diameter, "17");
    await user.click(within(pot).getByRole("combobox", { name: "Pot material" }));
    await user.click(await screen.findByRole("option", { name: "Terracotta" }));
    expect(
      within(dialog).queryByRole("checkbox", { name: /Start learning again/ }),
    ).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(logged[0]).toMatchObject({
      care_type_id: repot?.id,
      pot: {
        container_diameter_cm: 17,
        container_height_cm: null,
        container_material: "terracotta",
        soil_type: "potting_mix",
      },
    });
    expect(recalibrated).toEqual([]);
  });

  it("has the soil sensor start learning again, unless it's unticked", async () => {
    signInAs(gardener);
    const { recalibrated } = withMonty(true);

    const { user, dialog } = await openRepot();

    const relearn = await within(dialog).findByRole("checkbox", { name: /Start learning again/ });
    expect(relearn).toBeChecked();
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(
      await screen.findByText("Monty's soil sensor is learning when to water again."),
    ).toBeVisible();
    expect(recalibrated).toEqual(["soil_moisture"]);
  });

  it("asks for no pot when the repot was skipped", async () => {
    signInAs(gardener);
    const { logged } = withMonty(true);

    const { user, dialog } = await openRepot();

    await user.click(within(dialog).getByLabelText(/I checked, but didn't need to/));
    expect(within(dialog).queryByRole("group", { name: "The new pot" })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(logged).toHaveLength(1);
    });
    expect(logged[0]).not.toHaveProperty("pot");
  });
});
