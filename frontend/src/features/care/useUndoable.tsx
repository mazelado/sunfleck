import { Button, Group, Stack, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";

import { type CareEvent, useDeleteCareEvent } from "../../api/care";
import { useErrorMessage } from "../../api/useErrorMessage";
import { showUndo, WITH_UNDO_MS } from "../../components/showUndo";
import { openCareDetails } from "./careDetails";

/**
 * Undo for care just logged: deletes the events again. For care logged in one tap for one plant,
 * pass `plantId` to also offer adding details or another day: in the usability test, people
 * logged yesterday's watering as today, or left out how much they gave. For care kept to send
 * later (`events` null), says so instead.
 */
export function useUndoable() {
  const { t } = useTranslation();
  const deleteEvent = useDeleteCareEvent();
  const errorMessage = useErrorMessage();
  return function undoable(message: string, events: CareEvent[] | null, plantId?: number) {
    // Kept to send when Sunfleck can be reached: nothing to undo yet.
    if (events === null) {
      notifications.show({ message: `${message}. ${t("care.kept")}` });
      return;
    }
    const id = `care-${events.map((event) => String(event.id)).join("-")}`;
    const [only] = events;
    const details = plantId !== undefined && events.length === 1 && only && !only.skipped;
    const undo = async () => {
      const results = await Promise.allSettled(
        events.map((event) => deleteEvent.mutateAsync(event.id)),
      );
      const failed = results.find((result) => result.status === "rejected");
      if (!failed) {
        notifications.show({ message: t("care.undone") });
        return;
      }
      // Still logged: say why, and offer Undo again for what's left.
      undoable(
        message,
        events.filter((_, index) => results[index]?.status === "rejected"),
        plantId,
      );
      notifications.show({ color: "red", message: errorMessage(failed.reason) });
    };
    if (!details) {
      showUndo(message, t("care.undo"), () => void undo());
      return;
    }
    notifications.show({
      id,
      autoClose: WITH_UNDO_MS,
      message: (
        <Stack gap={4}>
          <Text size="sm">{message}</Text>
          <Group gap="xs" wrap="wrap">
            <Button
              size="compact-sm"
              variant="light"
              onClick={() => {
                notifications.hide(id);
                openCareDetails(plantId, only);
              }}
            >
              {t("care.logWithDetails")}
            </Button>
            <Button
              size="compact-sm"
              variant="subtle"
              onClick={() => {
                notifications.hide(id);
                void undo();
              }}
            >
              {t("care.undo")}
            </Button>
          </Group>
        </Stack>
      ),
    });
  };
}
