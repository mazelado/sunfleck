import { Button, Group, Modal, Stack, Text } from "@mantine/core";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { ErrorAlert } from "./ErrorAlert";

export interface ConfirmDeleteDialogProps {
  opened: boolean;
  onClose: () => void;
  /** The button that deletes. */
  label: string;
  title: string;
  message: string;
  onConfirm: () => Promise<void>;
}

/** Asks before deleting something, and shows any error. */
export function ConfirmDeleteDialog({
  opened,
  onClose,
  label,
  title,
  message,
  onConfirm,
}: ConfirmDeleteDialogProps) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal opened={opened} onClose={onClose} title={title}>
      <Stack gap="md">
        <Text size="sm">{message}</Text>
        <ErrorAlert error={error} />
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button color="red" loading={busy} onClick={() => void confirm()}>
            {label}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
