import type { PlantSensor } from "../../api/sensors";

/** The plant's light sensor, if it has measured enough full days of light to say. */
export function measuredLightSensor(
  sensors: PlantSensor[] | undefined,
): (PlantSensor & { daily_light: NonNullable<PlantSensor["daily_light"]> }) | undefined {
  const sensor = sensors?.find((each) => each.kind === "illuminance" && each.daily_light);
  return sensor?.daily_light ? { ...sensor, daily_light: sensor.daily_light } : undefined;
}
