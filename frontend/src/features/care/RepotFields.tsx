import { Checkbox, Fieldset, Group, NumberInput, Select, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { CONTAINER_MATERIALS, SOIL_TYPES } from "../../api/plants";
import { lengthUnit, type UnitSystem } from "../../lib/units";
import type { RepotValue } from "./repot";

interface RepotFieldsProps {
  value: RepotValue;
  onChange: (value: RepotValue) => void;
  units: UnitSystem;
  /** Whether the plant has a soil moisture sensor, which can start learning again. */
  hasSoilSensor: boolean;
}

/** Logging a repot: the new pot, which replaces the plant's, and its soil sensor's learning. */
export function RepotFields({ value, onChange, units, hasSoilSensor }: RepotFieldsProps) {
  const { t } = useTranslation();
  const change = (part: Partial<RepotValue>) => {
    onChange({ ...value, ...part });
  };
  return (
    <Fieldset legend={t("care.repot.newPot")} variant="unstyled">
      <Stack gap="sm">
        <Text size="xs" c="dimmed">
          {t("care.repot.newPotHelp")}
        </Text>
        <Group grow align="flex-start">
          <NumberInput
            label={`${t("plants.potDiameter")} (${lengthUnit(units)})`}
            min={1}
            value={value.diameter}
            onChange={(diameter) => {
              change({ diameter: typeof diameter === "number" ? diameter : "" });
            }}
          />
          <NumberInput
            label={`${t("plants.potHeight")} (${lengthUnit(units)})`}
            placeholder={t("common.optional")}
            min={1}
            value={value.height}
            onChange={(height) => {
              change({ height: typeof height === "number" ? height : "" });
            }}
          />
        </Group>
        <Group grow align="flex-start">
          <Select
            label={t("plants.potMaterial")}
            placeholder={t("common.optional")}
            clearable
            data={CONTAINER_MATERIALS.map((each) => ({
              value: each,
              label: t(`plants.materials.${each}`),
            }))}
            value={value.material}
            onChange={(material) => {
              change({ material });
            }}
          />
          <Select
            label={t("plants.soil")}
            placeholder={t("common.optional")}
            clearable
            data={SOIL_TYPES.map((each) => ({ value: each, label: t(`plants.soils.${each}`) }))}
            value={value.soil}
            onChange={(soil) => {
              change({ soil });
            }}
          />
        </Group>
        {hasSoilSensor && (
          <Checkbox
            label={t("sensors.calibration.relearn")}
            description={t("care.repot.relearnHelp")}
            checked={value.relearn}
            onChange={(event) => {
              change({ relearn: event.currentTarget.checked });
            }}
          />
        )}
      </Stack>
    </Fieldset>
  );
}
