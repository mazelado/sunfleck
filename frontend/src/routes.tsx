import { Container } from "@mantine/core";
import type { QueryClient } from "@tanstack/react-query";
import type { ComponentType } from "react";
import { Navigate, Outlet, type RouteObject, type ShouldRevalidateFunction } from "react-router";

import { startMe } from "./api/accounts";
import { startQuery } from "./api/client";
import { sitesQuery } from "./api/places";
import { plantsByLocationQuery, plantsByProfileQuery, startPlants } from "./api/plants";
import { careProfilesQuery } from "./api/taxonomy";
import { todayQuery } from "./api/today";
import { AcceptInvitationPage } from "./features/auth/AcceptInvitationPage";
import { ForgotPasswordPage } from "./features/auth/ForgotPasswordPage";
import { ResetPasswordPage } from "./features/auth/ResetPasswordPage";
import { SetupPage } from "./features/auth/SetupPage";
import { SignInPage } from "./features/auth/SignInPage";
import { AppLayout } from "./features/layout/AppLayout";
import { CrashPage } from "./features/layout/CrashPage";
import { NotFoundPage } from "./features/layout/NotFoundPage";
import { RequireArea } from "./features/layout/RequireArea";
import { RequireAuth } from "./features/layout/RequireAuth";
import { SetupGate } from "./features/layout/SetupGate";
import { leadingPhotos, openingFilters } from "./features/plants/plantsList";
import { startToday } from "./features/today/startToday";
import { TodayPage } from "./features/today/TodayPage";
import { preloadImages } from "./lib/preloadImages";
import { loadPageCode } from "./lib/stalePages";

/**
 * A page loaded when it's first opened, so the app starts with less to download. (The service
 * worker then fetches the rest in the background, so later visits are instant.) If the code
 * is gone because the app was updated, the app reloads itself (see `loadPageCode`).
 */
function page<Module>(load: () => Promise<Module>, name: keyof Module) {
  return {
    lazy: async () => ({ Component: (await loadPageCode(load))[name] as ComponentType }),
  } satisfies Partial<RouteObject>;
}

/**
 * The loaders only give a page a head start, so a change of just the query doesn't need them: the
 * page asks for what it needs itself. The address then changes at once, so a link tapped right
 * after typing in the plant list's search can't overtake it (see `useListFilters`).
 */
const onOtherPath: ShouldRevalidateFunction = ({ currentUrl, nextUrl }) =>
  currentUrl.pathname !== nextUrl.pathname;

/**
 * The app's pages. `queryClient` lets a route start the requests its page needs as soon as
 * navigation starts (in a loader that waits for nothing), alongside the setup check and the
 * page's code, rather than one after another as each layer is drawn.
 */
export function createRoutes(queryClient: QueryClient): RouteObject[] {
  /** Start requests that need someone signed in; none before that. */
  const onceSignedIn = (start: () => void) => {
    void startMe(queryClient).then((me) => {
      if (me) start();
    });
    return null;
  };
  return [
    {
      element: <SetupGate />,
      errorElement: <CrashPage />,
      children: [
        { path: "/setup", element: <SetupPage /> },
        { path: "/sign-in", element: <SignInPage /> },
        { path: "/forgot-password", element: <ForgotPasswordPage /> },
        { path: "/reset-password/:key", element: <ResetPasswordPage /> },
        { path: "/invite/:token", element: <AcceptInvitationPage /> },
        // A plant sitter's link: no account, so outside RequireAuth.
        {
          path: "/sit/:token",
          ...page(() => import("./features/sitters/SitterPage"), "SitterPage"),
        },
        {
          element: <RequireAuth />,
          loader: () => {
            void startMe(queryClient);
            return null;
          },
          shouldRevalidate: onOtherPath,
          children: [
            {
              element: <AppLayout />,
              children: [
                {
                  path: "/",
                  loader: () => {
                    startToday(queryClient);
                    return null;
                  },
                  element: <TodayPage />,
                },
                {
                  path: "/welcome",
                  ...page(() => import("./features/welcome/WelcomePage"), "WelcomePage"),
                },
                {
                  path: "/plants",
                  loader: ({ request }) => {
                    void startPlants(queryClient, openingFilters(new URL(request.url))).then(
                      (plants) => {
                        preloadImages(leadingPhotos(plants));
                      },
                    );
                    return null;
                  },
                  shouldRevalidate: onOtherPath,
                  ...page(() => import("./features/plants/PlantsPage"), "PlantsPage"),
                },
                {
                  element: <RequireArea area="collection" />,
                  children: [
                    {
                      path: "/plants/wishlist",
                      ...page(() => import("./features/plants/WishlistPage"), "WishlistPage"),
                    },
                    {
                      path: "/plants/labels",
                      ...page(() => import("./features/labels/LabelsPage"), "LabelsPage"),
                    },
                  ],
                },
                {
                  path: "/care/not-sent",
                  ...page(() => import("./features/notSent/NotSentPage"), "NotSentPage"),
                },
                {
                  path: "/away",
                  ...page(() => import("./features/away/GoingAwayPage"), "GoingAwayPage"),
                },
                {
                  path: "/plants/looking-back",
                  ...page(() => import("./features/report/LookingBackPage"), "LookingBackPage"),
                },
                {
                  path: "/plants/new",
                  ...page(() => import("./features/plants/PlantFormPage"), "PlantFormPage"),
                },
                {
                  path: "/plants/:plantId",
                  ...page(() => import("./features/plants/PlantPage"), "PlantPage"),
                },
                {
                  path: "/plants/:plantId/conversations/:conversationId",
                  ...page(() => import("./features/plants/ConversationPage"), "ConversationPage"),
                },
                {
                  path: "/plants/:plantId/symptoms",
                  ...page(() => import("./features/symptoms/SymptomGuidePage"), "SymptomGuidePage"),
                },
                {
                  path: "/plants/:plantId/looking-back",
                  ...page(() => import("./features/plants/LookBackPage"), "LookBackPage"),
                },
                {
                  path: "/plants/:plantId/edit",
                  ...page(() => import("./features/plants/PlantFormPage"), "PlantFormPage"),
                },
                {
                  path: "/guide",
                  loader: () =>
                    onceSignedIn(() => {
                      startQuery(queryClient, careProfilesQuery);
                      startQuery(queryClient, plantsByProfileQuery);
                    }),
                  shouldRevalidate: onOtherPath,
                  ...page(() => import("./features/taxonomy/GuidePage"), "GuidePage"),
                },
                {
                  path: "/guide/glossary",
                  ...page(() => import("./features/glossary/GlossaryPage"), "GlossaryPage"),
                },
                {
                  path: "/guide/profiles/:key",
                  ...page(() => import("./features/taxonomy/CareProfilePage"), "CareProfilePage"),
                },
                {
                  path: "/guide/species/:taxonId",
                  ...page(() => import("./features/taxonomy/SpeciesPage"), "SpeciesPage"),
                },
                {
                  path: "/places",
                  loader: () =>
                    onceSignedIn(() => {
                      startQuery(queryClient, sitesQuery);
                      startQuery(queryClient, plantsByLocationQuery);
                      startQuery(queryClient, todayQuery());
                    }),
                  ...page(() => import("./features/places/PlacesPage"), "PlacesPage"),
                },
                {
                  path: "/places/new",
                  ...page(() => import("./features/places/SiteFormPage"), "SiteFormPage"),
                },
                {
                  path: "/places/:siteId",
                  ...page(() => import("./features/places/SitePage"), "SitePage"),
                },
                {
                  path: "/places/:siteId/edit",
                  ...page(() => import("./features/places/SiteFormPage"), "SiteFormPage"),
                },
                {
                  path: "/places/:siteId/locations/new",
                  ...page(() => import("./features/places/LocationFormPage"), "LocationFormPage"),
                },
                {
                  path: "/places/:siteId/locations/:locationId",
                  ...page(() => import("./features/places/LocationPage"), "LocationPage"),
                },
                {
                  path: "/places/:siteId/locations/:locationId/edit",
                  ...page(() => import("./features/places/LocationFormPage"), "LocationFormPage"),
                },
                {
                  element: <RequireArea area="garden" />,
                  children: [
                    {
                      path: "/plants/seeds",
                      ...page(() => import("./features/garden/SeedsPage"), "SeedsPage"),
                    },
                  ],
                },
                // Seeds' address until they became a view of the Plants tab (1.0).
                { path: "/seeds", element: <Navigate to="/plants/seeds" replace /> },
                {
                  path: "/about",
                  ...page(() => import("./features/about/AboutPage"), "AboutPage"),
                },
                {
                  path: "/settings",
                  ...page(() => import("./features/settings/SettingsPage"), "SettingsPage"),
                },
                {
                  // Forms and short lists: no wider than reads well.
                  element: (
                    <Container size="reading" px={0}>
                      <Outlet />
                    </Container>
                  ),
                  children: [
                    {
                      path: "/settings/profile",
                      ...page(() => import("./features/settings/ProfilePage"), "ProfilePage"),
                    },
                    {
                      path: "/settings/household",
                      ...page(() => import("./features/settings/HouseholdPage"), "HouseholdPage"),
                    },
                    {
                      path: "/settings/care-types",
                      ...page(() => import("./features/care/CareTypesPage"), "CareTypesPage"),
                    },
                    {
                      path: "/settings/fertilizers",
                      ...page(
                        () => import("./features/fertilizers/FertilizersPage"),
                        "FertilizersPage",
                      ),
                    },
                    {
                      path: "/settings/notifications",
                      ...page(
                        () => import("./features/settings/NotificationsPage"),
                        "NotificationsPage",
                      ),
                    },
                    {
                      path: "/settings/plugins",
                      ...page(() => import("./features/settings/PluginsPage"), "PluginsPage"),
                    },
                    {
                      path: "/settings/data",
                      ...page(() => import("./features/settings/DataPage"), "DataPage"),
                    },
                  ],
                },
                // Inside the app, so the menu is still there.
                { path: "*", element: <NotFoundPage /> },
              ],
            },
          ],
        },
      ],
    },
  ];
}
