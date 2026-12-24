/** The "Filter" button's id. */
export const FILTER_BUTTON = "plants-filter";

/** To the Filter button, when the button that was pressed goes away with its filter. */
export function focusFilterButton() {
  document.getElementById(FILTER_BUTTON)?.focus();
}
