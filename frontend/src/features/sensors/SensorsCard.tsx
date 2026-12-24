import { Button, Paper, Stack, Text, Title } from "@mantine/core";
import { IconPlus } from "@tabler/icons-react";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";

import type { Sensor, SensorOwner } from "../../api/sensors";
import { SensorDialog } from "./SensorDialog";
import { SensorRow } from "./SensorRow";

interface SensorsCardProps {
  owner: SensorOwner;
  data: { items: Sensor[]; plugin_on: boolean } | undefined;
  /** The kinds that can be chosen here. */
  kinds: readonly string[];
  canEdit: boolean;
  /** Said under the title. */
  help?: string;
  /** More rows, after its own sensors: a plant's room's. */
  children?: ReactNode;
}

/**
 * A plant's or a room's sensors: the latest reading of each, and its last 30 days. Only there
 * once a plugin that reads sensors is on, or there are sensors; Gardeners and Admins choose them.
 */
export function SensorsCard({ owner, data, kinds, canEdit, help, children }: SensorsCardProps) {
  const { t } = useTranslation();
  // The sensor being changed, or "add" while adding one.
  const [choosing, setChoosing] = useState<Sensor | "add" | null>(null);
  if (!data || (!data.plugin_on && data.items.length === 0 && !children)) {
    return null;
  }
  const used = new Set(data.items.map((sensor) => sensor.kind));
  const freeKinds = kinds.filter((kind) => !used.has(kind));
  const canChoose = canEdit && data.plugin_on;

  return (
    <Paper withBorder radius="lg" p="lg">
      <Stack gap="md">
        <Title order={2} fz="h4">
          {t("sensors.title")}
        </Title>
        {help && (
          <Text size="sm" c="dimmed">
            {help}
          </Text>
        )}
        {!data.plugin_on && (
          <Text size="sm" c="dimmed">
            {t("sensors.pluginOff")}
          </Text>
        )}
        {data.items.length === 0 && !children ? (
          <Text size="sm" c="dimmed">
            {t("sensors.none", { plant: owner.name })}
          </Text>
        ) : (
          <Stack component="ul" gap="lg" m={0} p={0} style={{ listStyle: "none" }}>
            {data.items.map((sensor) => (
              <SensorRow
                key={sensor.kind}
                owner={owner}
                sensor={sensor}
                canEdit={canEdit}
                canChoose={canChoose}
                onChange={() => {
                  setChoosing(sensor);
                }}
              />
            ))}
            {children}
          </Stack>
        )}
        {canChoose && freeKinds.length > 0 && (
          <Button
            variant="default"
            leftSection={<IconPlus size={16} />}
            style={{ alignSelf: "flex-start" }}
            onClick={() => {
              setChoosing("add");
            }}
          >
            {t("sensors.add")}
          </Button>
        )}
      </Stack>
      {choosing && (
        <SensorDialog
          owner={owner}
          current={choosing === "add" ? undefined : choosing}
          freeKinds={freeKinds}
          onClose={() => {
            setChoosing(null);
          }}
        />
      )}
    </Paper>
  );
}
