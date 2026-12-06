import { Button, Group, Modal, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

interface Props {
  /** How many cares are kept on this phone (waiting to send, or not sent); 0: not asking. */
  kept: number;
  onSignOut: () => void;
  onClose: () => void;
}

/** "2 cares haven't been sent yet": asked before signing out while care is kept on this phone. */
export function SignOutQuestion({ kept, onSignOut, onClose }: Props) {
  const { t } = useTranslation();
  return (
    <Modal opened={kept > 0} onClose={onClose} title={t("signOutKept.title")}>
      <Stack gap="md">
        <Text size="sm">{t("signOutKept.message", { count: kept })}</Text>
        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={onSignOut}>
            {t("signOutKept.anyway")}
          </Button>
          <Button data-autofocus onClick={onClose}>
            {t("common.cancel")}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
