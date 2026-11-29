import { Button, Group, Modal, Stack, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";

import { useRecalibrateSensor } from "../../api/sensors";
import { ErrorAlert } from "../../components/ErrorAlert";

interface RecalibrateDialogProps {
  plantId: number;
  plantName: string;
  kind: string;
  opened: boolean;
  onClose: () => void;
}

/** Asks before a soil sensor starts learning when to water again, e.g. after repotting. */
export function RecalibrateDialog({
  plantId,
  plantName,
  kind,
  opened,
  onClose,
}: RecalibrateDialogProps) {
  const { t } = useTranslation();
  const recalibrate = useRecalibrateSensor(plantId);

  async function handleConfirm() {
    try {
      await recalibrate.mutateAsync(kind);
    } catch {
      return; // shown in the dialog
    }
    onClose();
    notifications.show({ message: t("sensors.calibration.relearned", { plant: plantName }) });
  }

  function handleClose() {
    recalibrate.reset();
    onClose();
  }

  return (
    <Modal opened={opened} onClose={handleClose} title={t("sensors.calibration.relearnTitle")}>
      <Stack gap="md">
        <Text size="sm">{t("sensors.calibration.relearnMessage", { plant: plantName })}</Text>
        <ErrorAlert error={recalibrate.error} />
        <Group justify="flex-end">
          <Button variant="default" onClick={handleClose}>
            {t("common.cancel")}
          </Button>
          <Button loading={recalibrate.isPending} onClick={() => void handleConfirm()}>
            {t("sensors.calibration.relearn")}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
