import { Anchor, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { type Schedule, useRoutine } from "../../api/schedules";
import { ErrorAlert } from "../../components/ErrorAlert";
import { formatDate } from "../plants/dates";

/** Once watering is matched to the person's routine, offer to go back to Sunfleck's own
 * prediction. (The offer to match it is on the plant's "What Sunfleck noticed" card.) */
export function YourRoutine({ schedule }: { schedule: Schedule }) {
  const { t, i18n } = useTranslation();
  const routine = useRoutine(schedule.plant_id);
  if (!schedule.routine_since) {
    return null;
  }
  return (
    <>
      <ErrorAlert error={routine.reset.error} />
      <Text size="sm" c="dimmed">
        {t("routine.matched", { date: formatDate(schedule.routine_since, i18n.language) })}{" "}
        <Anchor
          component="button"
          type="button"
          size="sm"
          onClick={() => {
            routine.reset.mutate(schedule.id);
          }}
        >
          {t("routine.reset")}
        </Anchor>
      </Text>
    </>
  );
}
