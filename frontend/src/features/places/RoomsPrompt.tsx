import { Alert, Button, Stack, Text } from "@mantine/core";
import { IconInfoCircle } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { useCanEdit } from "../../lib/useCanEdit";
import { SeveralRoomsDialog } from "./SeveralRoomsDialog";

/** Fewer than this many rooms with light are too few to compare. */
const ENOUGH_ROOMS = 3;

/** "Sunfleck knows 2 rooms. Add the others…": where comparing rooms helps, and there are too
 * few with a light estimate to compare. */
export function RoomsPrompt({ rooms, siteId }: { rooms: number; siteId: number | null }) {
  const { t } = useTranslation();
  const canEdit = useCanEdit();
  const [adding, setAdding] = useState(false);
  if (rooms >= ENOUGH_ROOMS) {
    return null;
  }
  return (
    <Alert variant="light" icon={<IconInfoCircle />}>
      <Stack gap="xs" align="flex-start">
        <Text size="sm">{t("spots.fewRooms", { count: rooms })}</Text>
        {canEdit && siteId !== null && (
          <Button
            size="xs"
            variant="light"
            onClick={() => {
              setAdding(true);
            }}
          >
            {t("rooms.open")}
          </Button>
        )}
      </Stack>
      {siteId !== null && (
        <SeveralRoomsDialog
          opened={adding}
          siteId={siteId}
          onClose={() => {
            setAdding(false);
          }}
        />
      )}
    </Alert>
  );
}
