import { Button, Group, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { usePlantedOut } from "../../api/garden";
import { ErrorAlert } from "../../components/ErrorAlert";
import { formatDate } from "../plants/dates";

/** "Planted out on May 1.", with **Not planted out yet** to take it back. */
export function PlantedOutLine({
  plantId,
  on,
  canEdit,
}: {
  plantId: number;
  on: string;
  canEdit: boolean;
}) {
  const { t, i18n } = useTranslation();
  const plantedOut = usePlantedOut(plantId);
  return (
    <Stack gap={4}>
      <ErrorAlert error={plantedOut.error} />
      <Group justify="space-between" wrap="nowrap" gap="xs">
        <Text size="sm">{t("plantingOut.done", { date: formatDate(on, i18n.language) })}</Text>
        {canEdit && (
          <Button
            size="xs"
            variant="subtle"
            loading={plantedOut.isPending}
            onClick={() => {
              plantedOut.mutate({ on: null, locationId: null });
            }}
          >
            {t("plantingOut.notYet")}
          </Button>
        )}
      </Group>
    </Stack>
  );
}
