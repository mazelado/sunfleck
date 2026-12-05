import { isNotEmpty } from "@mantine/form";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { useForm } from "./useForm";

function NameForm({ label, onInvalid }: { label: string; onInvalid?: () => void }) {
  const form = useForm({
    initialValues: { name: "", note: "" },
    validate: { name: isNotEmpty("Required") },
  });
  return (
    <form aria-label={label} noValidate onSubmit={form.onSubmit(() => undefined, onInvalid)}>
      <input aria-label={`${label} note`} {...form.getInputProps("note")} />
      <input aria-label={`${label} name`} {...form.getInputProps("name")} />
      <button type="submit">Save {label}</button>
    </form>
  );
}

describe("useForm", () => {
  it("moves focus to the field to fix when a form can't be sent", async () => {
    const onInvalid = vi.fn();
    const user = userEvent.setup();
    render(<NameForm label="Plant" onInvalid={onInvalid} />);

    await user.click(screen.getByRole("button", { name: "Save Plant" }));

    await waitFor(() => {
      expect(screen.getByLabelText("Plant name")).toHaveFocus();
    });
    // The form's own handler still runs.
    expect(onInvalid).toHaveBeenCalledOnce();
  });

  it("finds the field in its own form when another form on the page has one of the same name", async () => {
    const user = userEvent.setup();
    render(
      <>
        <NameForm label="Site" />
        <NameForm label="Room" />
      </>,
    );

    await user.click(screen.getByRole("button", { name: "Save Room" }));

    await waitFor(() => {
      expect(screen.getByLabelText("Room name")).toHaveFocus();
    });
  });
});
