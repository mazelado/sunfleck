import { Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import type { SensorCalibration } from "../../api/sensors";
import { useUnits } from "../../lib/useUnits";
import { formatReading } from "./sensorKinds";
import { TermText } from "../glossary/TermText";

interface SensorCalibrationTextProps {
  calibration: SensorCalibration;
  plantName: string;
}

/**
 * What a soil sensor has learned from the "How was the soil?" answers: "Water at about 28%:
 * learned from 5 answers", or how far it is from knowing.
 */
export function SensorCalibrationText({ calibration, plantName }: SensorCalibrationTextProps) {
  const { t, i18n } = useTranslation();
  const units = useUnits();
  const { watering_point: point, answers, needed } = calibration;
  if (point === null) {
    let message = t("sensors.calibration.learning", { count: answers, needed });
    if (answers === 0) {
      message = t("sensors.calibration.learningNone", { plant: plantName });
    } else if (answers >= needed) {
      message = t("sensors.calibration.learningSame");
    }
    return (
      <Text size="sm" c="dimmed">
        <TermText text={message} />
      </Text>
    );
  }
  return (
    <Text size="sm">
      <TermText
        text={t("sensors.calibration.ready", {
          point: formatReading("soil_moisture", point, units, i18n.language),
          count: answers,
        })}
      />
      {!calibration.agrees && (
        <Text span size="sm" c="dimmed">
          {` ${t("sensors.calibration.disagree")}`}
        </Text>
      )}
    </Text>
  );
}
