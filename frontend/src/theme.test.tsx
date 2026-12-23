import { MantineProvider, Transition } from "@mantine/core";
import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { theme } from "./theme";

afterEach(() => {
  vi.restoreAllMocks();
});

/** Something that fades in, as menus and dialogs do. */
function fading(mounted: boolean) {
  return (
    <MantineProvider theme={theme}>
      <Transition mounted={mounted} duration={150}>
        {(style) => <p style={style}>Menu</p>}
      </Transition>
    </MantineProvider>
  );
}

it.each([
  { reduced: true, shown: "at once" },
  { reduced: false, shown: "with a fade" },
])("shows menus and dialogs $shown when reduced motion is $reduced", ({ reduced }) => {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query) =>
      ({
        matches: reduced && query.includes("prefers-reduced-motion"),
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  );
  const { rerender } = render(fading(false));
  rerender(fading(true));

  // Shown at once, it's there without waiting for an animation frame.
  expect(screen.queryByText("Menu") !== null).toBe(reduced);
});
