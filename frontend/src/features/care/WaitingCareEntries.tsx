import { Badge, Group, Stack, Text, ThemeIcon } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { useCareTypes } from "../../api/care";
import { useCareInQueue } from "../../api/careQueue";
import { CareIcon } from "./icons";
import { TimelineWhen } from "./TimelineWhen";
import { useCareTypeName } from "./useCareTypeName";

/** At the top of a plant's history: its care logged while Sunfleck couldn't be reached, which
 * joins the history once it's sent. */
export function WaitingCareEntries({ plantId }: { plantId: number }) {
  const { t } = useTranslation();
  const { done } = useCareTypeName();
  const careTypes = useCareTypes().data ?? [];
  const waiting = useCareInQueue()
    .filter((care) => care.kept && care.plantIds.includes(plantId))
    .reverse(); // newest first, like the history
  return waiting.map((care) => {
    const careType = careTypes.find((type) => type.id === care.careTypeId);
    return (
      <Group key={care.loggedAt} gap="sm" wrap="nowrap" align="flex-start">
        <ThemeIcon variant="light" radius="xl" size="lg" color="gray">
          <CareIcon icon={careType?.icon ?? ""} />
        </ThemeIcon>
        <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
          <Group gap={6}>
            <Text fw={500}>{careType ? done(careType) : null}</Text>
            <Badge size="sm" variant="light" color="gray" tt="none">
              {t("care.waitingToSend")}
            </Badge>
          </Group>
          <TimelineWhen at={new Date(care.loggedAt).toISOString()} />
        </Stack>
      </Group>
    );
  });
}
