import { Stack } from "@mantine/core";

import type { Schedule } from "../../api/schedules";
import { usePlantSensors } from "../../api/sensors";
import { SensorCalibrationText } from "../sensors/SensorCalibrationText";
import { PlantYear } from "./PlantYear";
import { ScheduleHistory } from "./ScheduleHistory";

interface YourMeasurementsProps {
  schedule: Schedule;
  plantName: string;
  label: string;
}

/**
 * Step 4, your measurements: what was done next to what was predicted, the soil answers, and,
 * for watering, what the soil sensor has learned and the last 12 months.
 */
export function YourMeasurements({ schedule, plantName, label }: YourMeasurementsProps) {
  const watering = schedule.care_type.counts_as_watering;
  const sensors = usePlantSensors(schedule.plant_id);
  const calibration = watering
    ? sensors.data?.items.find((sensor) => sensor.calibration !== null)?.calibration
    : null;
  return (
    <Stack gap="xs">
      {calibration && (
        <Stack pl={34}>
          <SensorCalibrationText calibration={calibration} plantName={plantName} />
        </Stack>
      )}
      <ScheduleHistory schedule={schedule} label={label} />
      {watering && <PlantYear schedule={schedule} />}
    </Stack>
  );
}
