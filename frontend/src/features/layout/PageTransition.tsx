import { ViewTransition } from "react";
import { Outlet, useLocation } from "react-router";

/**
 * The current page, cross-faded with the one before when another page opens (the browser's
 * view transitions; global.css has the fade, and turns it off for people who prefer less
 * motion). Keyed by path, so the fade runs only when the page changes: a new query, such as
 * typing in the plant list's search, is an update and isn't animated.
 */
export function PageTransition() {
  const { pathname } = useLocation();
  return (
    <ViewTransition key={pathname} enter="sunfleck-page" exit="sunfleck-page" default="none">
      <Outlet />
    </ViewTransition>
  );
}
