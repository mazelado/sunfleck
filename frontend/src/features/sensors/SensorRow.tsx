import { Anchor, Group, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import type { Sensor, SensorOwner } from "../../api/sensors";
import { relativeTime } from "../../lib/relativeTime";
import { formatNumber } from "../../lib/units";
import { useUnits } from "../../lib/useUnits";
import { lightWord } from "../places/describe";
import { SensorCalibrationText } from "./SensorCalibrationText";
import { SensorChart } from "./SensorChart";
import { formatReading, kindName } from "./sensorKinds";
import { SensorMenu } from "./SensorMenu";

interface SensorRowProps {
  owner: SensorOwner;
  sensor: Sensor;
  /** On a plant's page, where the room's sensor is changed. */
  roomPath?: string;
  /** Whether the person may change it; and whether there's a plugin to choose another from. */
  canEdit: boolean;
  canChoose: boolean;
  onChange?: () => void;
}

/** One of a plant's or a room's sensors: what it measures, its latest reading and its last 30 days. */
export function SensorRow({
  owner,
  sensor,
  roomPath,
  canEdit,
  canChoose,
  onChange,
}: SensorRowProps) {
  const { t, i18n } = useTranslation();
  return (
    <Stack component="li" gap="xs">
      <Group justify="space-between" align="flex-start" wrap="nowrap" gap="sm">
        <Stack gap={2}>
          <Text fw={600}>{kindName(sensor.kind, t)}</Text>
          <Reading sensor={sensor} />
          {sensor.calibration && (
            <SensorCalibrationText calibration={sensor.calibration} plantName={owner.name} />
          )}
          {sensor.daily_light && (
            <Text size="sm">
              {t("sensors.dailyLight", {
                word: t(`light.words.${lightWord(sensor.daily_light.dli)}`).toLocaleLowerCase(
                  i18n.language,
                ),
                dli: formatNumber(sensor.daily_light.dli, i18n.language),
                count: sensor.daily_light.days,
              })}
            </Text>
          )}
          <WeeklyAir sensor={sensor} />
          <Text size="sm" c="dimmed">
            {sensor.name}
          </Text>
          {roomPath && (
            <Anchor component={Link} to={roomPath} size="sm">
              {t("sensors.fromRoom", { room: owner.name })}
            </Anchor>
          )}
        </Stack>
        {canEdit && onChange && (
          <SensorMenu owner={owner} sensor={sensor} canChoose={canChoose} onChange={onChange} />
        )}
      </Group>
      <SensorChart owner={owner} kind={sensor.kind} />
    </Stack>
  );
}

/** Whether watering predictions use a temperature or humidity sensor's last week, indoors. */
function WeeklyAir({ sensor }: { sensor: Sensor }) {
  const { t, i18n } = useTranslation();
  const units = useUnits();
  if (!sensor.weekly_air) return null;
  const { value, days, needed } = sensor.weekly_air;
  return value === null ? (
    <Text size="sm" c="dimmed">
      {t("sensors.airNotYet", { count: days, needed })}
    </Text>
  ) : (
    <Text size="sm">
      {t("sensors.airUsed", {
        value: formatReading(sensor.kind, value, units, i18n.language),
        count: days,
      })}
    </Text>
  );
}

/** "42% · 10 minutes ago", "Unavailable · 2 hours ago", or "No reading yet". */
function Reading({ sensor }: { sensor: Sensor }) {
  const { t, i18n } = useTranslation();
  const units = useUnits();
  if (sensor.measured_at === null) {
    return <Text c="dimmed">{t("sensors.noReading")}</Text>;
  }
  const age = relativeTime(sensor.measured_at, i18n.language);
  return (
    <Text>
      {sensor.value === null ? (
        <Text span fw={600} c="var(--mantine-color-orange-light-color)">
          {t("sensors.unavailable")}
        </Text>
      ) : (
        <Text span fz="lg" fw={700}>
          {formatReading(sensor.kind, sensor.value, units, i18n.language)}
        </Text>
      )}
      <Text span size="sm" c="dimmed">
        {` · ${age}`}
      </Text>
    </Text>
  );
}
