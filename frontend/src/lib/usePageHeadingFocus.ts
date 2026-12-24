import { useEffect, useRef } from "react";
import { useLocation } from "react-router";

// How long to wait for a page's heading, e.g. while it loads its data.
const WAIT_MS = 10_000;

/**
 * After moving to another page, move focus to its heading (its one `h1`), so a screen reader
 * says which page it is and reading starts there. Without this, focus is lost when the link
 * that was used disappears with the old page. Not on the first page, nor when only the query
 * changes (e.g. a list's filters), and never away from a dialog or a field being typed in.
 */
export function usePageHeadingFocus(): void {
  const { pathname } = useLocation();
  const shown = useRef(pathname);
  useEffect(() => {
    if (shown.current === pathname) {
      return;
    }
    shown.current = pathname;
    return focusHeadingWhenShown();
  }, [pathname]);
}

/** Focus the page's heading now, or once it's drawn. Returns a function that stops waiting. */
function focusHeadingWhenShown(): () => void {
  const observer = new MutationObserver(() => {
    if (focusHeading()) stop();
  });
  const timer = window.setTimeout(stop, WAIT_MS);
  function stop() {
    observer.disconnect();
    window.clearTimeout(timer);
  }
  if (focusHeading()) {
    stop();
  } else {
    observer.observe(document.body, { childList: true, subtree: true });
  }
  return stop;
}

/** Whether it's done: the heading was focused, or focus is somewhere it should stay. */
export function focusHeading(): boolean {
  const active = document.activeElement;
  if (active?.closest("[role='dialog'], input, textarea, select, [contenteditable='true']")) {
    return true;
  }
  const heading = document.querySelector("h1");
  if (!(heading instanceof HTMLElement)) {
    return false;
  }
  // Focusable from code, but not a stop when moving through the page with Tab.
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
  return true;
}
