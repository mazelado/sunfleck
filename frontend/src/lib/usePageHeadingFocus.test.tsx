import { act, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, Outlet, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";

import { usePageHeadingFocus } from "./usePageHeadingFocus";

function Frame() {
  usePageHeadingFocus();
  return (
    <>
      <input aria-label="Search" />
      <div role="dialog" aria-label="Dialog">
        <button type="button">Inside</button>
      </div>
      <Outlet />
    </>
  );
}

function renderPages() {
  const router = createMemoryRouter(
    [
      {
        element: <Frame />,
        children: [
          { path: "/one", element: <h1>One</h1> },
          { path: "/two", element: <h1>Two</h1> },
        ],
      },
    ],
    { initialEntries: ["/one"] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

describe("usePageHeadingFocus", () => {
  it("moves focus to the new page's heading", async () => {
    const router = renderPages();

    await act(() => router.navigate("/two"));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Two" })).toHaveFocus();
    });
  });

  it.each(["Search", "Inside"])("leaves focus in %s", async (name) => {
    const router = renderPages();
    const field = name === "Search" ? screen.getByLabelText(name) : screen.getByText(name);
    field.focus();

    await act(() => router.navigate("/two"));

    expect(await screen.findByRole("heading", { name: "Two" })).toBeVisible();
    expect(field).toHaveFocus();
  });
});
