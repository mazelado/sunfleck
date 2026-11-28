import { Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import type { Fertilizer } from "../../api/fertilizers";
import { useUnits } from "../../lib/useUnits";
import { doseFromApi } from "./dose";
import { useDoseText } from "./useDoseText";

/** One line on how a fertilizer is given: "20 ml in 4.5 litres of water", "Lasts about 12
 * weeks", or its form when nothing more is known. */
export function FertilizerSummary({ fertilizer }: { fertilizer: Fertilizer }) {
  const { t } = useTranslation();
  const units = useUnits();
  const doseText = useDoseText();
  const dose = doseFromApi(fertilizer, units);
  const text = dose
    ? doseText(dose)
    : fertilizer.lasts_weeks
      ? t("fertilizers.lastsSummary", { count: fertilizer.lasts_weeks })
      : t(`fertilizers.forms.${fertilizer.form}`);
  return (
    <Text size="sm" c="dimmed">
      {text}
    </Text>
  );
}
