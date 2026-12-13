import { Button, Group, List, Modal, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

/** How to add Sunfleck to the home screen on an iPhone, which has no install prompt. */
export function IosInstallHelp({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Modal opened={opened} onClose={onClose} title={t("install.title")}>
      <Stack gap="sm">
        <Text size="sm">{t("install.iosIntro")}</Text>
        <List type="ordered" size="sm">
          <List.Item>{t("install.iosShare")}</List.Item>
          <List.Item>{t("install.iosAdd")}</List.Item>
        </List>
        <Group justify="flex-end">
          <Button onClick={onClose}>{t("install.done")}</Button>
        </Group>
      </Stack>
    </Modal>
  );
}
