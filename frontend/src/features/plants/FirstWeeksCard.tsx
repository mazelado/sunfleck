import { Button, Group, Paper, Stack, Text, Title } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";

import { type Plant, useCloseFirstWeeks, useReopenFirstWeeks } from "../../api/plants";
import { useErrorMessage } from "../../api/useErrorMessage";
import { ErrorAlert } from "../../components/ErrorAlert";
import { showUndo } from "../../components/showUndo";
import { FirstWeeksTip } from "./FirstWeeksTip";

// One tip a week, for four weeks.
const WEEKS = 4;

/**
 * A plant that just arrived: one tip for its week, from settling in to what Sunfleck has
 * learned, from the Tulip content review (docs/). Closed for good by a Gardener or an Admin.
 */
export function FirstWeeksCard({ plant, canEdit }: { plant: Plant; canEdit: boolean }) {
  const { t } = useTranslation();
  const close = useCloseFirstWeeks(plant.id);
  const reopen = useReopenFirstWeeks(plant.id);
  const errorMessage = useErrorMessage();
  // The card is gone by the time Undo is used, so its error is shown as a message too.
  const undo = () => {
    reopen.mutateAsync().catch((error: unknown) => {
      notifications.show({ color: "red", message: errorMessage(error) });
    });
  };
  const day = plant.first_weeks_day;
  if (day === null || day === undefined) return null;
  const week = Math.min(Math.floor(day / 7) + 1, WEEKS);
  return (
    <Paper withBorder radius="lg" p="lg" component="section" aria-labelledby="first-weeks">
      <Stack gap="sm">
        <Group justify="space-between" align="baseline" wrap="nowrap">
          <Title order={2} fz="h4" id="first-weeks">
            {t("firstWeeks.title", { name: plant.nickname })}
          </Title>
          <Text size="sm" c="dimmed" style={{ flexShrink: 0 }}>
            {t("firstWeeks.week", { week, weeks: WEEKS })}
          </Text>
        </Group>
        <FirstWeeksTip plant={plant} week={week} canEdit={canEdit} />
        <ErrorAlert error={close.error} />
        {canEdit && (
          <Button
            variant="subtle"
            size="compact-sm"
            color="gray"
            loading={close.isPending}
            onClick={() => {
              close.mutate(undefined, {
                onSuccess: () => {
                  showUndo(t("firstWeeks.closed", { name: plant.nickname }), t("care.undo"), undo);
                },
              });
            }}
            aria-label={t("firstWeeks.closeLabel", { name: plant.nickname })}
            style={{ alignSelf: "flex-start" }}
          >
            {t("firstWeeks.close")}
          </Button>
        )}
      </Stack>
    </Paper>
  );
}
