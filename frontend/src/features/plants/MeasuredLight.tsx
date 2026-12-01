import { Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import type { PlantSensor } from "../../api/sensors";
import { formatNumber } from "../../lib/units";
import { lightWord } from "../places/describe";
import { TermText } from "../glossary/TermText";

interface MeasuredLightProps {
  sensor: PlantSensor & { daily_light: NonNullable<PlantSensor["daily_light"]> };
  /** The estimate from windows and grow lights for this season, if known. */
  estimate: number | null;
}

/**
 * The light a light sensor measured over the last week, next to the estimate from windows
 * and grow lights; and why the two can differ.
 */
export function MeasuredLight({ sensor, estimate }: MeasuredLightProps) {
  const { t, i18n } = useTranslation();
  const { dli, days } = sensor.daily_light;
  const amount = (value: number) => ({
    word: t(`light.words.${lightWord(value)}`).toLocaleLowerCase(i18n.language),
    dli: formatNumber(value, i18n.language),
  });
  return (
    <Stack gap={4}>
      <Text size="sm">
        {t("light.measured", { sensor: sensor.name, count: days, ...amount(dli) })}
        {estimate !== null && ` ${t("light.measuredEstimate", amount(estimate))}`}
      </Text>
      <Text size="xs" c="dimmed">
        <TermText text={t("light.measuredNote")} />
      </Text>
    </Stack>
  );
}
