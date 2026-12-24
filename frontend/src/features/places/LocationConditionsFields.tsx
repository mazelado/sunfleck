import { Group, NumberInput, Select, Stack, Text } from "@mantine/core";
import type { UseFormReturnType } from "@mantine/form";
import { useTranslation } from "react-i18next";

import { lengthUnit, temperatureUnit } from "../../lib/units";
import { useAreas } from "../../lib/useAreas";
import { useUnits } from "../../lib/useUnits";
import { windowOptions } from "./directions";
import type { LocationFormValues } from "./locationForm";

/**
 * What a location is like: its temperatures and humidity indoors; outdoors, its sun and, with
 * Garden on, whether it is a bed and how big.
 */
export function LocationConditionsFields({
  form,
  isNew,
}: {
  form: UseFormReturnType<LocationFormValues>;
  /** Ask for its window too: once it's added, its page has them all. */
  isNew: boolean;
}) {
  const { t } = useTranslation();
  const areas = useAreas();
  const units = useUnits();
  const unit = temperatureUnit(units);
  const indoor = form.getValues().kind === "indoor";
  const isBed = !indoor && form.getValues().bed_type !== null;

  return (
    <>
      {indoor ? (
        <>
          {isNew && (
            <Select
              label={t("places.whichWindow")}
              description={t("places.whichWindowHelp")}
              placeholder={t("common.optional")}
              clearable
              data={windowOptions(t)}
              {...form.getInputProps("window")}
            />
          )}
          <Stack gap={4}>
            <Text size="sm" fw={500}>
              {t("places.temperature")} ({unit}){" "}
              <Text span c="dimmed" size="xs">
                {t("common.optional")}
              </Text>
            </Text>
            <Group grow align="flex-start">
              <NumberInput
                label={t("places.temperatureMin")}
                suffix={unit}
                {...form.getInputProps("temperature_min")}
              />
              <NumberInput
                label={t("places.temperatureMax")}
                suffix={unit}
                {...form.getInputProps("temperature_max")}
              />
            </Group>
          </Stack>
          <Select
            label={t("places.humidity")}
            placeholder={t("common.optional")}
            clearable
            data={[
              { value: "low", label: t("places.humidityLow") },
              { value: "medium", label: t("places.humidityMedium") },
              { value: "high", label: t("places.humidityHigh") },
            ]}
            {...form.getInputProps("humidity")}
          />
        </>
      ) : (
        <Select
          label={t("places.exposure")}
          placeholder={t("common.optional")}
          clearable
          data={[
            { value: "full_sun", label: t("places.exposureFullSun") },
            { value: "part_shade", label: t("places.exposurePartShade") },
            { value: "shade", label: t("places.exposureShade") },
          ]}
          {...form.getInputProps("exposure")}
        />
      )}
      {/* Garden beds are part of Garden. Off, a bed's details are kept as they are. */}
      {!indoor && areas.garden && (
        <Select
          label={t("places.bedType")}
          description={t("places.bedTypeHelp")}
          placeholder={t("places.notABed")}
          clearable
          data={[
            { value: "raised", label: t("places.bedRaised") },
            { value: "in_ground", label: t("places.bedInGround") },
          ]}
          {...form.getInputProps("bed_type")}
        />
      )}
      {isBed && areas.garden && (
        <Stack gap={4}>
          <Group grow align="flex-start">
            <NumberInput
              label={`${t("places.bedWidth")} (${lengthUnit(units)})`}
              min={1}
              {...form.getInputProps("bed_width")}
            />
            <NumberInput
              label={`${t("places.bedLength")} (${lengthUnit(units)})`}
              min={1}
              {...form.getInputProps("bed_length")}
            />
          </Group>
          <Text size="xs" c="dimmed">
            {t("places.bedSizeHelp")}
          </Text>
        </Stack>
      )}
    </>
  );
}
