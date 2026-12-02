import { Group, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import type { LookBack } from "../../api/lookBack";
import type { Plant } from "../../api/plants";
import { cmToDisplay, formatNumber, lengthUnit } from "../../lib/units";
import { useUnits } from "../../lib/useUnits";
import { useCareTypeName } from "../care/useCareTypeName";
import { formatDate, formatDateTime } from "./dates";
import { lightVerdict } from "./glanceText";

/** The facts Sunfleck has about a plant that died, each only when there's data for it. */
export function LookBackFacts({ plant, facts }: { plant: Plant; facts: LookBack }) {
  const { t, i18n } = useTranslation();
  const units = useUnits();
  const careName = useCareTypeName();
  const number = (value: number) => formatNumber(value, i18n.language);
  const rows: [string, string][] = [];
  const { watering, soil, light, last_care: lastCare } = facts;
  if (watering) {
    const months = Math.round(watering.days / 30.44);
    rows.push([
      t("lookBack.facts.watering"),
      watering.suggested_days === null
        ? t("lookBack.facts.wateredEvery", { every: number(watering.every_days), months })
        : t("lookBack.facts.wateredEverySuggested", {
            every: number(watering.every_days),
            suggested: number(watering.suggested_days),
            months,
          }),
    ]);
  }
  if (soil) {
    rows.push([t("lookBack.facts.soil"), t("lookBack.facts.soilAnswers", { ...soil })]);
  }
  if (light) {
    rows.push([
      t("lookBack.facts.light"),
      t(`lookBack.facts.lightVerdict.${lightVerdict(light)}`, {
        location: plant.location?.name ?? "",
      }),
    ]);
  }
  const pot = [
    plant.container_diameter_cm !== null
      ? `${String(cmToDisplay(plant.container_diameter_cm, units))} ${lengthUnit(units)}`
      : null,
    plant.container_material ? t(`plants.materials.${plant.container_material}`) : null,
    plant.soil_type ? t(`plants.soils.${plant.soil_type}`) : null,
  ].filter(Boolean);
  if (pot.length > 0) {
    const repotted = plant.last_repotted_at
      ? t("lookBack.facts.repotted", {
          date: formatDateTime(plant.last_repotted_at, i18n.language),
        })
      : null;
    rows.push([t("lookBack.facts.pot"), [pot.join(", "), repotted].filter(Boolean).join(". ")]);
  }
  if (lastCare) {
    rows.push([
      t("lookBack.facts.lastCare"),
      t("lookBack.facts.lastCareOn", {
        care: careName.name(lastCare.care_type),
        date: formatDate(lastCare.performed_at.slice(0, 10), i18n.language),
      }),
    ]);
  }
  if (rows.length === 0) {
    return <Text size="sm">{t("lookBack.facts.none")}</Text>;
  }
  return (
    <Stack gap="xs">
      {rows.map(([label, value]) => (
        <Group key={label} gap="xs" wrap="nowrap" align="baseline">
          <Text size="sm" c="dimmed" w={110} style={{ flexShrink: 0 }}>
            {label}
          </Text>
          <Text size="sm">{value}</Text>
        </Group>
      ))}
    </Stack>
  );
}
