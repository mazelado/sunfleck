import { Button, Group, Stack } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { useRoutine } from "../../api/schedules";
import { ErrorAlert } from "../../components/ErrorAlert";

/** Match a watering schedule to how often it's really watered, or not now. */
export function RoutineOffer({
  plantId,
  scheduleId,
  yourDays,
}: {
  plantId: number;
  scheduleId: number;
  yourDays: number;
}) {
  const { t } = useTranslation();
  const routine = useRoutine(plantId);
  return (
    <Stack gap="xs">
      <ErrorAlert error={routine.accept.error ?? routine.dismiss.error} />
      <Group gap="xs">
        <Button
          size="xs"
          loading={routine.accept.isPending}
          onClick={() => {
            routine.accept.mutate(scheduleId);
          }}
        >
          {t("routine.accept", { count: yourDays })}
        </Button>
        <Button
          size="xs"
          variant="default"
          loading={routine.dismiss.isPending}
          onClick={() => {
            routine.dismiss.mutate(scheduleId);
          }}
        >
          {t("routine.dismiss")}
        </Button>
      </Group>
    </Stack>
  );
}
