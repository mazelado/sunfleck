import { Chip, Group, Stack, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";

import { type CareEvent, eventInput, FEEDBACK, useUpdateCareEvent } from "../../api/care";
import { ErrorAlert } from "../../components/ErrorAlert";
import { wateredWhen } from "./wateredWhen";

/** "How was the soil when you watered today?", for a watering already logged: one tap answers. */
export function AskSoil({ event }: { event: CareEvent }) {
  const { t, i18n } = useTranslation();
  const updateEvent = useUpdateCareEvent();
  const id = `soil-${String(event.id)}`;
  return (
    <Stack gap={4} mt={4}>
      <Text size="xs" c="dimmed" id={id}>
        {t("care.howWasSoilWhen", { when: wateredWhen(event.performed_at, t, i18n.language) })}
      </Text>
      <Group gap={6} role="group" aria-labelledby={id}>
        {FEEDBACK.map((feedback) => (
          <Chip
            key={feedback}
            size="xs"
            checked={false}
            disabled={updateEvent.isPending}
            onChange={() => {
              updateEvent.mutate(
                { id: event.id, body: { ...eventInput(event), feedback } },
                { onSuccess: () => notifications.show({ message: t("care.soilNoted") }) },
              );
            }}
          >
            {t(`care.feedback.${feedback}`)}
          </Chip>
        ))}
      </Group>
      <ErrorAlert error={updateEvent.error} />
    </Stack>
  );
}
