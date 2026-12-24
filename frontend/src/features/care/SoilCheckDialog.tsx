import { Stack, Text } from "@mantine/core";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Dialog } from "../../components/Dialog";
import type { CareEvent } from "../../api/care";
import { AskSoil } from "./AskSoil";

/** How the soil was for each of several plants just watered together. Any can be left out. */
export function SoilCheckDialog({
  events,
  names,
  onClose,
}: {
  events: CareEvent[];
  names: Map<number, string>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [answered, setAnswered] = useState<number[]>([]);
  return (
    <Dialog closeOnClickOutside onClose={onClose} title={t("care.howWasSoil")}>
      <Stack gap="md">
        <Text size="sm" c="dimmed">
          {t("care.soilCheckHelp")}
        </Text>
        {events.map((event) => (
          <div key={event.id}>
            <Text fw={500}>{names.get(event.plant_id)}</Text>
            {answered.includes(event.id) ? (
              <Text size="sm" c="dimmed">
                {t("care.soilAnswered")}
              </Text>
            ) : (
              <AskSoil
                event={event}
                onAnswered={() => {
                  // Every plant answered: done.
                  if (answered.length + 1 === events.length) onClose();
                  else setAnswered([...answered, event.id]);
                }}
              />
            )}
          </div>
        ))}
      </Stack>
    </Dialog>
  );
}
