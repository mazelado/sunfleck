import { notifications } from "@mantine/notifications";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { usePlant } from "../../api/plants";
import { usePlantSensors, useRecalibrateSensor } from "../../api/sensors";
import { useUnits } from "../../lib/useUnits";
import { EMPTY_REPOT, potBody, type RepotValue, repotStart } from "./repot";

const SOIL_MOISTURE = "soil_moisture";

/**
 * Logging a repot: the new pot (starting from the plant's pot now), and, when the plant has a
 * soil sensor, whether it starts learning when to water again once the repot is logged.
 */
export function useRepot(plantId: number, repotting: boolean) {
  const { t } = useTranslation();
  const units = useUnits();
  const plant = usePlant(repotting ? plantId : null);
  const sensors = usePlantSensors(plantId, repotting);
  const recalibrate = useRecalibrateSensor(plantId);
  const [entered, setValue] = useState<RepotValue | null>(null);
  const hasSoilSensor = (sensors.data?.items ?? []).some((each) => each.kind === SOIL_MOISTURE);
  // The plant's pot until something is changed.
  const value = entered ?? (plant.data ? repotStart(plant.data, units) : EMPTY_REPOT);
  return {
    value,
    setValue,
    hasSoilSensor,
    units,
    /** The new pot for the request. */
    pot: () => potBody(value, units),
    /** After the repot is logged: the soil sensor starts learning again, if chosen. */
    afterLogged: async () => {
      if (!hasSoilSensor || !value.relearn || !plant.data) return;
      try {
        await recalibrate.mutateAsync(SOIL_MOISTURE);
        notifications.show({
          message: t("sensors.calibration.relearned", { plant: plant.data.nickname }),
        });
      } catch {
        notifications.show({ color: "red", message: t("care.repot.relearnFailed") });
      }
    },
  };
}
