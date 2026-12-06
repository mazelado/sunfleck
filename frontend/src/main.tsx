import { QueryClient } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";

import { startSavedCache } from "./api/savedCache";
import { AppProviders } from "./AppProviders";
import { createRoutes } from "./routes";

const root = document.getElementById("root");
if (!root) {
  throw new Error("The #root element is missing from index.html");
}

const queryClient = new QueryClient();

// What was last loaded first, so the app opens without a connection: a moment's wait, as it's
// read from the browser's storage, not the network. (Not a top-level await: with one, the
// build preloads every page's code at start.)
void startSavedCache(queryClient)
  .catch(() => undefined)
  .then(() => {
    const router = createBrowserRouter(createRoutes(queryClient));
    createRoot(root).render(
      <StrictMode>
        <AppProviders queryClient={queryClient}>
          <RouterProvider router={router} />
        </AppProviders>
      </StrictMode>,
    );
  });
