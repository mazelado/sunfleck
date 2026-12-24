import { Group, NativeSelect, NumberInput, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { useUnits } from "../../lib/useUnits";
import { DOSE_UNITS, type DoseEntryUnit, WATER_ENTRY_UNITS, type WaterEntryUnit } from "./dose";

/** The dose as it's being typed: a string while a number is half-entered (e.g. "1."). */
export interface DoseValues {
  amount: number | string;
  unit: DoseEntryUnit;
  water: number | string;
  waterUnit: WaterEntryUnit;
}

interface DoseFieldsProps {
  value: DoseValues;
  onChange: (value: DoseValues) => void;
  error?: string;
  /** Where the form finds the field, to move to it when something's wrong. */
  path?: string;
}

/** The label's full-strength dose: so much (ml, spoons or grams) in so much water. */
export function DoseFields({ value, onChange, error, path }: DoseFieldsProps) {
  const { t } = useTranslation();
  const units = useUnits();
  const number = { min: 0, decimalScale: 2, allowNegative: false, hideControls: true };

  return (
    <div>
      <Text size="sm" fw={500}>
        {t("fertilizers.dose")}{" "}
        <Text span c="dimmed" size="xs">
          {t("common.optional")}
        </Text>
      </Text>
      <Text size="xs" c="dimmed" mb={4}>
        {t("fertilizers.doseHelp")}
      </Text>
      <Group gap="xs" align="flex-start" wrap="nowrap">
        <NumberInput
          {...number}
          aria-label={t("fertilizers.doseAmount")}
          data-path={path}
          inputMode="decimal"
          value={value.amount}
          error={error}
          style={{ flex: 1 }}
          onChange={(amount) => {
            onChange({ ...value, amount });
          }}
        />
        <NativeSelect
          aria-label={t("fertilizers.doseUnit")}
          w={120}
          data={DOSE_UNITS[units].map((unit) => ({
            value: unit,
            label: t(`fertilizers.doseUnits.${unit}`),
          }))}
          value={value.unit}
          onChange={(event) => {
            onChange({ ...value, unit: event.currentTarget.value as DoseEntryUnit });
          }}
        />
      </Group>
      <Group gap="xs" align="flex-start" wrap="nowrap" mt="xs">
        <NumberInput
          {...number}
          aria-label={t("fertilizers.doseWater")}
          leftSection={<Text size="sm">{t("fertilizers.in")}</Text>}
          inputMode="decimal"
          value={value.water}
          style={{ flex: 1 }}
          onChange={(water) => {
            onChange({ ...value, water });
          }}
        />
        <NativeSelect
          aria-label={t("fertilizers.doseWaterUnit")}
          w={120}
          data={WATER_ENTRY_UNITS[units].map((unit) => ({
            value: unit,
            label: t(`fertilizers.waterUnits.${unit}`),
          }))}
          value={value.waterUnit}
          onChange={(event) => {
            onChange({ ...value, waterUnit: event.currentTarget.value as WaterEntryUnit });
          }}
        />
      </Group>
    </div>
  );
}
