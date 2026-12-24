import { ActionIcon, Button, Group, Menu, Modal, Stack, Text } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { notifications } from "@mantine/notifications";
import { IconDots, IconPencil, IconRefresh, IconTrash } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";

import { type Sensor, type SensorOwner, useRemoveSensor } from "../../api/sensors";
import { ErrorAlert } from "../../components/ErrorAlert";
import { RecalibrateDialog } from "./RecalibrateDialog";
import { kindInSentence } from "./sensorKinds";

interface SensorMenuProps {
  owner: SensorOwner;
  sensor: Sensor;
  /** Whether there's a plugin to choose another sensor from. */
  canChoose: boolean;
  onChange: () => void;
}

/**
 * Change a plant's or a room's sensor, start learning when to water again, or remove it: asked first,
 * since its readings are forgotten.
 */
export function SensorMenu({ owner, sensor, canChoose, onChange }: SensorMenuProps) {
  const { t } = useTranslation();
  const remove = useRemoveSensor(owner);
  const [confirming, { open, close }] = useDisclosure(false);
  const [relearning, relearn] = useDisclosure(false);
  const kind = kindInSentence(sensor.kind, t);

  async function handleRemove() {
    try {
      await remove.mutateAsync(sensor.kind);
    } catch {
      return; // shown in the dialog
    }
    close();
    notifications.show({ message: t("sensors.removed", { kind, plant: owner.name }) });
  }

  return (
    <>
      <Menu position="bottom-end">
        <Menu.Target>
          <ActionIcon
            variant="default"
            size="input-sm"
            radius="xl"
            aria-label={t("sensors.menu", { kind })}
          >
            <IconDots size={18} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          {canChoose && (
            <Menu.Item leftSection={<IconPencil size={16} />} onClick={onChange}>
              {t("sensors.change")}
            </Menu.Item>
          )}
          {sensor.calibration && (
            <Menu.Item leftSection={<IconRefresh size={16} />} onClick={relearn.open}>
              {t("sensors.calibration.relearn")}
            </Menu.Item>
          )}
          <Menu.Item
            color="red"
            c="var(--mantine-color-red-light-color)"
            leftSection={<IconTrash size={16} />}
            onClick={() => {
              remove.reset();
              open();
            }}
          >
            {t("sensors.remove")}
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
      <Modal opened={confirming} onClose={close} title={t("sensors.removeTitle", { kind })}>
        <Stack gap="md">
          <Text size="sm">
            {t("sensors.removeMessage", { name: sensor.name, plant: owner.name })}
          </Text>
          <ErrorAlert error={remove.error} />
          <Group justify="flex-end">
            <Button variant="default" onClick={close}>
              {t("common.cancel")}
            </Button>
            <Button color="red" loading={remove.isPending} onClick={() => void handleRemove()}>
              {t("sensors.remove")}
            </Button>
          </Group>
        </Stack>
      </Modal>
      {sensor.calibration && (
        <RecalibrateDialog
          plantId={owner.id}
          plantName={owner.name}
          kind={sensor.kind}
          opened={relearning}
          onClose={relearn.close}
        />
      )}
    </>
  );
}
