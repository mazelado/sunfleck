import { QueryClient } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";

import { queryClientDefaults } from "../api/client";
import { AppProviders } from "../AppProviders";
import { createRoutes } from "../routes";

export function testQueryClient() {
  // Retrying failed requests would only slow tests down.
  return new QueryClient({
    defaultOptions: {
      ...queryClientDefaults,
      queries: { ...queryClientDefaults.queries, retry: false },
    },
  });
}

/** Render the whole app, starting at `path`, with an empty cache unless given one. */
export function renderApp(path: string, queryClient = testQueryClient()) {
  const router = createMemoryRouter(createRoutes(queryClient), { initialEntries: [path] });
  const user = userEvent.setup();
  const result = render(
    <AppProviders queryClient={queryClient} env="test">
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return { ...result, router, user };
}
