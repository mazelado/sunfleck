import { fireEvent, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { site } from "../../test/place";
import { montyPlant, withPlant } from "../../test/plant";
import { renderApp } from "../../test/render";
import { ada, apiError, server, signInAs } from "../../test/server";

const monstera = { id: 1, scientific_name: "Monstera", common_name: null, care_profile: null };
const aloe = { id: 2, scientific_name: "Aloe", common_name: null, care_profile: null };

function withSpecies() {
  server.use(
    http.get("*/api/v1/sites", () => HttpResponse.json([site()])),
    http.get("*/api/v1/species", ({ request }) => {
      const q = new URL(request.url).searchParams.get("q")?.toLowerCase() ?? "";
      return HttpResponse.json(
        [monstera, aloe].filter((each) => each.scientific_name.toLowerCase().startsWith(q)),
      );
    }),
  );
}

describe("the plant form", () => {
  it("names the plant after its species until someone names it", async () => {
    signInAs(ada);
    withSpecies();
    const { user } = renderApp("/plants/new");
    const species = await screen.findByRole("combobox", { name: /^Species/ });
    const name = screen.getByRole("textbox", { name: /^Name/ });

    await user.type(species, "Mons");
    await user.click(await screen.findByRole("option", { name: "Monstera" }));
    expect(name).toHaveValue("Monstera");

    await user.clear(species);
    await user.type(species, "Alo");
    const option = await screen.findByRole("option", { name: "Aloe" });
    // The one chosen before isn't among the results.
    expect(screen.queryByRole("option", { name: "Monstera" })).not.toBeInTheDocument();
    await user.click(option);
    expect(name).toHaveValue("Aloe");

    await user.clear(name);
    await user.type(name, "Spike");
    await user.clear(species);
    await user.type(species, "Mons");
    await user.click(await screen.findByRole("option", { name: "Monstera" }));
    expect(name).toHaveValue("Spike");
  });

  it("says why species can't be searched", async () => {
    signInAs(ada);
    withSpecies();
    server.use(http.get("*/api/v1/species", () => apiError(403, "permission_denied")));
    const { user } = renderApp("/plants/new");
    await user.type(await screen.findByRole("combobox", { name: /^Species/ }), "Mons");
    expect(await screen.findByText("Your role doesn't allow this.")).toBeInTheDocument();
  });

  it("doesn't take a day that hasn't come", async () => {
    signInAs(ada);
    withSpecies();
    withPlant(montyPlant());
    const { user } = renderApp("/plants/7/edit");
    fireEvent.change(await screen.findByLabelText(/^Got it on/), {
      target: { value: "2999-01-01" },
    });
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Choose today or earlier")).toBeVisible();
  });
});

describe("a place's position", () => {
  it("takes both coordinates from one paste", async () => {
    signInAs(ada);
    const { user } = renderApp("/places/new");
    const latitude = await screen.findByRole("textbox", { name: /^Latitude/ });
    await user.click(latitude);
    await user.paste("40.4168, -3.7038");
    await waitFor(() => {
      expect(latitude).toHaveValue("40.4168");
    });
    expect(screen.getByRole("textbox", { name: /^Longitude/ })).toHaveValue("-3.7038");
  });

  it("doesn't take one number with a decimal comma for two", async () => {
    signInAs(ada);
    const { user } = renderApp("/places/new");
    const longitude = await screen.findByRole("textbox", { name: /^Longitude/ });
    await user.type(longitude, "-3.7038");
    await user.click(screen.getByRole("textbox", { name: /^Latitude/ }));
    await user.paste("40,4168");
    expect(screen.getByRole("textbox", { name: /^Latitude/ })).not.toHaveValue("40");
    expect(longitude).toHaveValue("-3.7038");
  });
});
