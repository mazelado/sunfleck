import { focusHeading } from "./usePageHeadingFocus";

/**
 * Give the keyboard its place back after something it was on went away: to `target`, or to the
 * page's heading if that's gone too. An item of a menu stands for the menu's button. Nothing
 * happens when focus is somewhere already.
 */
export function returnFocus(target: Element | null): void {
  const menu = target?.closest("[role='menu']")?.getAttribute("aria-labelledby");
  const place = menu ? document.getElementById(menu) : target;
  // Once the page has settled: what was used may be drawn again, or focus moved elsewhere.
  window.setTimeout(() => {
    if (document.activeElement && document.activeElement !== document.body) return;
    if (place instanceof HTMLElement && place !== document.body && place.isConnected) {
      place.focus();
    } else {
      focusHeading();
    }
  });
}
