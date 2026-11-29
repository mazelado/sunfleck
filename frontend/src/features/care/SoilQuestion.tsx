import { Chip, Group, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { FEEDBACK, type Feedback } from "../../api/care";
import { usePlantSensors } from "../../api/sensors";

interface SoilQuestionProps {
  plantId: number;
  value: Feedback | null;
  onChange: (value: Feedback | null) => void;
}

/**
 * "How was the soil?" when watering: optional, and tapping the chosen answer again clears it.
 * While the plant's soil sensor is still learning when to water, it says that the answer
 * teaches it.
 */
export function SoilQuestion({ plantId, value, onChange }: SoilQuestionProps) {
  const { t } = useTranslation();
  const sensors = usePlantSensors(plantId).data?.items ?? [];
  const learning = sensors.find(
    (sensor) => sensor.calibration !== null && !sensor.calibration.ready,
  )?.calibration;
  return (
    <Stack gap={4}>
      <Text size="sm" fw={500} id="soil-label">
        {t("care.howWasSoil")}{" "}
        <Text span c="dimmed" size="xs">
          {t("common.optional")}
        </Text>
      </Text>
      <Text size="xs" c={learning ? undefined : "dimmed"}>
        {learning
          ? t("care.howWasSoilLearning", { count: learning.answers, needed: learning.needed })
          : t("care.howWasSoilHelp")}
      </Text>
      <Chip.Group
        value={value ?? ""}
        onChange={(chosen) => {
          onChange(chosen as Feedback);
        }}
      >
        <Group gap="xs" role="radiogroup" aria-labelledby="soil-label">
          {FEEDBACK.map((feedback) => (
            <Chip
              key={feedback}
              value={feedback}
              onClick={() => {
                if (value === feedback) onChange(null);
              }}
            >
              {t(`care.feedback.${feedback}`)}
            </Chip>
          ))}
        </Group>
      </Chip.Group>
    </Stack>
  );
}
