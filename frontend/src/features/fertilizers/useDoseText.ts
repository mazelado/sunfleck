import { useTranslation } from "react-i18next";

import { formatNumber } from "../../lib/units";
import type { DoseEntry } from "./dose";

/** A dose in words: "20 ml in 4.5 litres of water", "1 tsp in 1 gallon of water". */
export function useDoseText() {
  const { t, i18n } = useTranslation();
  const format = (value: number) => formatNumber(value, i18n.language, 2);
  return (dose: DoseEntry) =>
    t("fertilizers.doseSummary", {
      amount: t(`fertilizers.doseAmounts.${dose.unit}`, {
        value: format(dose.amount),
        count: dose.amount,
      }),
      water: t(`fertilizers.waterAmounts.${dose.waterUnit}`, {
        value: format(dose.water),
        count: dose.water,
      }),
    });
}
