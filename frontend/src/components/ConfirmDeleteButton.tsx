import { ActionIcon, Button } from "@mantine/core";
import { IconTrash } from "@tabler/icons-react";
import { useState } from "react";

import { ConfirmDeleteDialog } from "./ConfirmDeleteDialog";

interface ConfirmDeleteButtonProps {
  label: string;
  title: string;
  message: string;
  onConfirm: () => Promise<void>;
  /** Show only a bin icon, named this for screen readers (e.g. in a list's rows). */
  iconLabel?: string;
}

/** A delete button that asks for confirmation first, and shows any error in the dialog. */
export function ConfirmDeleteButton({
  label,
  title,
  message,
  onConfirm,
  iconLabel,
}: ConfirmDeleteButtonProps) {
  const [opened, setOpened] = useState(false);

  return (
    <>
      {iconLabel ? (
        <ActionIcon
          variant="subtle"
          color="red"
          aria-label={iconLabel}
          onClick={() => {
            setOpened(true);
          }}
        >
          <IconTrash size={18} />
        </ActionIcon>
      ) : (
        <Button
          variant="subtle"
          color="red"
          leftSection={<IconTrash size={16} />}
          onClick={() => {
            setOpened(true);
          }}
        >
          {label}
        </Button>
      )}
      <ConfirmDeleteDialog
        opened={opened}
        onClose={() => {
          setOpened(false);
        }}
        label={label}
        title={title}
        message={message}
        onConfirm={onConfirm}
      />
    </>
  );
}
