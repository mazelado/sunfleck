import { MantineProvider } from "@mantine/core";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import "../i18n";
import { FormActions } from "./FormActions";

describe("FormActions", () => {
  it("keeps Delete out of the bar that stays in view with Save", () => {
    render(
      <MantineProvider>
        <MemoryRouter>
          <FormActions saving={false} cancelTo="/" extra={<button type="button">Delete</button>} />
        </MemoryRouter>
      </MantineProvider>,
    );

    const bar = screen.getByRole("button", { name: "Save" }).closest(".sunfleck-form-actions");
    expect(bar).toContainElement(screen.getByRole("link", { name: "Cancel" }));
    expect(bar).not.toContainElement(screen.getByRole("button", { name: "Delete" }));
  });
});
