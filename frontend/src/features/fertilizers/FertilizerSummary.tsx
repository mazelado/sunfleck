import { Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import type { Fertilizer } from "../../api/fertilizers";
import { formatNumber } from "../../lib/units";
import { useUnits } from "../../lib/useUnits";
import { doseFromApi } from "./dose";

/** One line on how a fertilizer is given: "20 ml in 4.5 litres of water", "Lasts about 12
 * weeks", or its form when nothing more is known. */
export function FertilizerSummary({ fertilizer }: { fertilizer: Fertilizer }) {
  const { t, i18n } = useTranslation();
  const units = useUnits();
  const dose = doseFromApi(fertilizer, units);
  const format = (value: number) => formatNumber(value, i18n.language, 2);
  const form = t(`fertilizers.forms.${fertilizer.form}`);
  const text = dose
    ? t("fertilizers.doseSummary", {
        amount: t(`fertilizers.doseAmounts.${dose.unit}`, {
          value: format(dose.amount),
          count: dose.amount,
        }),
        water: t(`fertilizers.waterAmounts.${dose.waterUnit}`, {
          value: format(dose.water),
          count: dose.water,
        }),
      })
    : fertilizer.lasts_weeks
      ? t("fertilizers.lastsSummary", { count: fertilizer.lasts_weeks })
      : form;
  return (
    <Text size="sm" c="dimmed">
      {text}
    </Text>
  );
}
