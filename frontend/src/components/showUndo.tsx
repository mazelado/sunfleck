import { Button, Group, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";

/** Long enough to read the message and choose Undo, on a phone where hovering can't pause it. */
export const WITH_UNDO_MS = 8000;

/** Say what was just done, with an Undo that `onUndo` carries out. */
export function showUndo(message: string, undo: string, onUndo: () => void) {
  const id = notifications.show({
    autoClose: WITH_UNDO_MS,
    message: (
      <Group justify="space-between" wrap="nowrap">
        <Text size="sm">{message}</Text>
        <Button
          size="compact-sm"
          variant="subtle"
          onClick={() => {
            notifications.hide(id);
            onUndo();
          }}
        >
          {undo}
        </Button>
      </Group>
    ),
  });
}
