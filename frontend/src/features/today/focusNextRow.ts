/**
 * Before a row goes (its care is done, or put off), find where focus should go: the next row, the
 * one before it when it was the last, or the page's heading. To a whole row, not its Done button:
 * a second Enter there would log that plant too.
 */
function nextOf(row: HTMLElement): HTMLElement | null {
  const rows = [...document.querySelectorAll<HTMLElement>("li.sunfleck-task")].filter(
    (each) => each === row || !each.dataset.leaving,
  );
  const at = rows.indexOf(row);
  return rows[at + 1] ?? rows[at - 1] ?? document.querySelector("h1");
}

/** Move focus on from a row that's going, if it's there: otherwise it's lost with the row. */
export function focusNextRow(row: HTMLElement | null) {
  if (!row?.contains(document.activeElement)) return;
  const next = nextOf(row);
  // Once the page is drawn: if all of it went (another page was opened), there's nowhere to go.
  queueMicrotask(() => {
    if (!next?.isConnected) return;
    next.tabIndex = -1; // focusable from code, but not a stop with Tab
    next.focus();
  });
}
