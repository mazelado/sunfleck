import { act, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { renderApp } from "../../test/render";
import { ada, signInAs } from "../../test/server";

/** Make the screen as wide as a tablet or computer (the tests' default is a phone). */
function wideScreen() {
  const phone = window.matchMedia.bind(window);
  vi.spyOn(window, "matchMedia").mockImplementation((query: string) =>
    Object.assign(phone(query), { matches: query.includes("min-width") }),
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("navigation", () => {
  it("puts the main pages one tap away on phones", async () => {
    signInAs(ada);
    const { user } = renderApp("/");

    const nav = within(await screen.findByRole("navigation", { name: "Main" }));
    expect(nav.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Today",
      "Plants",
      "Places",
      "Care guide",
    ]);
    expect(nav.getByRole("link", { name: "Today" })).toHaveAttribute("aria-current", "page");

    await user.click(nav.getByRole("link", { name: "Plants" }));

    expect(await screen.findByRole("heading", { name: "Plants", level: 1 })).toBeVisible();
    expect(nav.getByRole("link", { name: "Plants" })).toHaveAttribute("aria-current", "page");
    expect(nav.getByRole("link", { name: "Today" })).not.toHaveAttribute("aria-current");
  });

  it("lets the keyboard skip the header, without changing the page's address", async () => {
    signInAs(ada);
    const { user, router } = renderApp("/plants");
    await screen.findByRole("heading", { name: "Plants", level: 1 });

    await user.tab();
    expect(screen.getByRole("link", { name: "Skip to the content" })).toHaveFocus();
    await user.keyboard("{Enter}");

    expect(screen.getByRole("main")).toHaveFocus();
    expect(router.state.location.hash).toBe("");
  });

  it("takes focus to the new page's heading, so a screen reader says where it is", async () => {
    signInAs(ada);
    const { user } = renderApp("/");

    const nav = within(await screen.findByRole("navigation", { name: "Main" }));
    await user.click(nav.getByRole("link", { name: "Plants" }));

    const heading = await screen.findByRole("heading", { name: "Plants", level: 1 });
    await waitFor(() => {
      expect(heading).toHaveFocus();
    });
    // Focusable from code, not a stop for Tab.
    expect(heading).toHaveAttribute("tabindex", "-1");
  });

  it("leaves focus alone on the first page, and when only the page's query changes", async () => {
    signInAs(ada);
    const { router } = renderApp("/plants");

    await screen.findByRole("heading", { name: "Plants", level: 1 });
    expect(document.body).toHaveFocus();

    const plantsTab = within(screen.getByRole("navigation", { name: "Main" })).getByRole("link", {
      name: "Plants",
    });
    plantsTab.focus();
    await act(() => router.navigate("/plants?needs_routine=true"));

    expect(plantsTab).toHaveFocus();
  });

  it("marks the section of pages within it", async () => {
    signInAs(ada);
    renderApp("/places/new");

    const nav = within(await screen.findByRole("navigation", { name: "Main" }));
    expect(nav.getByRole("link", { name: "Places" })).toHaveAttribute("aria-current", "page");
  });

  it("keeps settings, not the main pages, in the account menu", async () => {
    signInAs(ada);
    const { user } = renderApp("/");

    await user.click(await screen.findByRole("button", { name: /^Account menu/ }));
    const menu = within(await screen.findByRole("menu"));

    expect(menu.getByRole("menuitem", { name: "Profile" })).toBeVisible();
    expect(menu.queryByRole("menuitem", { name: "Plants" })).not.toBeInTheDocument();
  });

  it("shows the main pages in the header on wide screens", async () => {
    wideScreen();
    signInAs(ada);
    renderApp("/plants");

    const nav = await screen.findByRole("navigation", { name: "Main" });
    expect(nav.closest("header")).not.toBeNull();
    expect(within(nav).getByRole("link", { name: "Plants" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it.each(["/settings/profile", "/settings/notifications", "/settings/care-types"])(
    "gives %s a way back to Settings, in the top bar on phones",
    async (path) => {
      signInAs(ada);
      renderApp(path);

      const header = within(await screen.findByRole("banner"));
      expect(await header.findByRole("link", { name: "Back to Settings" })).toHaveAttribute(
        "href",
        "/settings",
      );
      // The bar is the page's: no gear or account menu there, and no second way back below.
      expect(header.queryByRole("link", { name: "Settings" })).not.toBeInTheDocument();
      expect(header.queryByRole("button", { name: /^Account menu/ })).not.toBeInTheDocument();
      expect(within(screen.getByRole("main")).queryByRole("link", { name: "Settings" })).toBeNull();
    },
  );

  it("keeps the logo, gear and account menu on the main pages", async () => {
    signInAs(ada);
    renderApp("/plants");

    const header = within(await screen.findByRole("banner"));
    expect(await header.findByRole("link", { name: "Sunfleck" })).toBeVisible();
    expect(header.getByRole("link", { name: "Settings" })).toBeVisible();
    expect(header.queryByRole("link", { name: /^Back to/ })).not.toBeInTheDocument();
  });

  it("keeps the way back in the page on wide screens", async () => {
    wideScreen();
    signInAs(ada);
    renderApp("/settings/profile");

    const main = within(await screen.findByRole("main"));
    expect(await main.findByRole("link", { name: "Settings" })).toHaveAttribute(
      "href",
      "/settings",
    );
    expect(screen.queryByRole("link", { name: "Back to Settings" })).not.toBeInTheDocument();
  });
});
