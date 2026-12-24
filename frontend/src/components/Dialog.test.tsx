import { Button, MantineProvider } from "@mantine/core";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { Dialog } from "./Dialog";

function Page({ deletes = false }: { deletes?: boolean }) {
  const [open, setOpen] = useState(false);
  const [there, setThere] = useState(true);
  return (
    <MantineProvider>
      <h1>Seeds</h1>
      {there && (
        <Button
          onClick={() => {
            setOpen(true);
          }}
        >
          Edit
        </Button>
      )}
      {open && (
        <Dialog
          title="Edit"
          onClose={() => {
            setOpen(false);
            if (deletes) setThere(false);
          }}
        >
          Fields
        </Dialog>
      )}
    </MantineProvider>
  );
}

describe("Dialog", () => {
  it("gives the keyboard its place back when it closes", async () => {
    const user = userEvent.setup();
    render(<Page />);
    await user.click(screen.getByRole("button", { name: "Edit" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Edit" })).toHaveFocus();
    });
  });

  it("goes to the page's heading when what opened it is gone", async () => {
    const user = userEvent.setup();
    render(<Page deletes />);
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Seeds" })).toHaveFocus();
    });
  });
});
