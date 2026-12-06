import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { renderApp, testQueryClient } from "../../test/render";
import { ada, server, signInAs } from "../../test/server";

describe("when Sunfleck can't be reached", () => {
  it("says so, and tries again when asked", async () => {
    signInAs(ada);
    server.use(http.get("*/api/v1/setup", () => HttpResponse.error()));
    const { user } = renderApp("/");

    expect(await screen.findByRole("heading", { name: "Sunfleck can't be reached" })).toBeVisible();

    server.use(http.get("*/api/v1/setup", () => HttpResponse.json({ needs_setup: false })));
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("heading", { name: "Today" })).toBeVisible();
  });

  it("tries again by itself when the phone's network comes back", async () => {
    signInAs(ada);
    server.use(http.get("*/api/v1/setup", () => HttpResponse.error()));
    renderApp("/");
    expect(await screen.findByRole("heading", { name: "Sunfleck can't be reached" })).toBeVisible();

    server.use(http.get("*/api/v1/setup", () => HttpResponse.json({ needs_setup: false })));
    window.dispatchEvent(new Event("online"));

    expect(await screen.findByRole("heading", { name: "Today" })).toBeVisible();
  });

  it("opens with what was last loaded, and says when that was", async () => {
    signInAs(ada);
    // A cache that already holds Today, as when the saved cache is restored.
    const queryClient = testQueryClient();
    const first = renderApp("/", queryClient);
    expect(await screen.findByRole("heading", { name: "Today" })).toBeVisible();
    first.unmount();

    server.use(http.all("*/api/*", () => HttpResponse.error()));
    renderApp("/", queryClient);

    expect(await screen.findByText(/^Offline · last updated at /)).toBeVisible();
    // Even once the setup check, which every page waits for, has failed.
    await waitFor(() => {
      expect(queryClient.getQueryState(["setup"])?.status).toBe("error");
    });
    expect(screen.getByRole("heading", { name: "Today" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Sunfleck can't be reached" })).toBeNull();

    // Back: the banner goes once Sunfleck answers.
    server.resetHandlers();
    signInAs(ada);
    window.dispatchEvent(new Event("online"));
    await waitFor(() => {
      expect(screen.queryByText(/^Offline/)).toBeNull();
    });
  });

  it("says it's offline as soon as the phone loses its network", async () => {
    signInAs(ada);
    renderApp("/");
    expect(await screen.findByRole("heading", { name: "Today" })).toBeVisible();
    expect(screen.queryByText(/^Offline/)).toBeNull();

    window.dispatchEvent(new Event("offline"));

    expect(await screen.findByText(/^Offline · last updated at /)).toBeVisible();
  });
});
