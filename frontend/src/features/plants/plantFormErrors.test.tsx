import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { site } from "../../test/place";
import { montyPlant, withPlant } from "../../test/plant";
import { renderApp } from "../../test/render";
import { ada, apiError, server, signInAs } from "../../test/server";

describe("when the plant form can't load or save", () => {
  it("doesn't open without the rooms, which saving would take away", async () => {
    signInAs(ada);
    withPlant(montyPlant());
    let failing = true;
    server.use(
      http.get("*/api/v1/sites", () =>
        failing ? apiError(403, "permission_denied") : HttpResponse.json([site()]),
      ),
    );
    const { user } = renderApp("/plants/7/edit");

    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Monty" })).toHaveAttribute(
      "href",
      "/plants/7",
    );

    failing = false;
    await user.click(retry);
    expect(await screen.findByRole("button", { name: "Save" })).toBeVisible();
  });

  it("goes to the message above Save", async () => {
    signInAs(ada);
    withPlant(montyPlant());
    server.use(
      http.get("*/api/v1/sites", () => HttpResponse.json([site()])),
      http.put("*/api/v1/plants/7", () => apiError(500, "unexpected")),
    );
    const { user } = renderApp("/plants/7/edit");

    await user.click(await screen.findByRole("button", { name: "Save" }));

    const alert = await screen.findByRole("alert");
    await waitFor(() => {
      expect(alert.parentElement).toHaveFocus();
    });
  });

  it("marks the field a value breaks a rule in", async () => {
    signInAs(ada);
    withPlant(montyPlant());
    server.use(
      http.get("*/api/v1/sites", () => HttpResponse.json([site()])),
      http.put("*/api/v1/plants/7", () =>
        apiError(422, "validation_error", {
          fields: [{ type: "less_than_equal", loc: ["body", "payload", "container_diameter_cm"] }],
        }),
      ),
    );
    const { user } = renderApp("/plants/7/edit");

    await user.click(await screen.findByRole("button", { name: "Save" }));

    expect(await screen.findByText("Too long, too large or not valid")).toBeVisible();
    await waitFor(() => {
      expect(screen.getByLabelText("Pot diameter (cm)")).toHaveFocus();
    });
  });
});
