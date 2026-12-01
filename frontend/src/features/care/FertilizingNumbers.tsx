import { List } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { type Strength, useLastFertilizing } from "../../api/fertilizers";
import type { Schedule } from "../../api/schedules";
import { useUnits } from "../../lib/useUnits";
import { doseAt, doseFromApi, formatNpk } from "../fertilizers/dose";
import { useDoseText } from "../fertilizers/useDoseText";
import { TermText } from "../glossary/TermText";

interface FertilizingNumbersProps {
  schedule: Schedule;
  label: string;
}

/**
 * Fertilizing's numbers: every how many days and how strong, from the care profile, and the
 * fertilizer last given, with its N-P-K and how much to mix at that strength.
 */
export function FertilizingNumbers({ schedule, label }: FertilizingNumbersProps) {
  const { t, i18n } = useTranslation();
  const units = useUnits();
  const doseText = useDoseText();
  const last = useLastFertilizing(schedule.plant_id, true).data;
  const detail = (code: string) => schedule.factors.find((factor) => factor.code === code)?.details;
  const days = detail("fertilize_interval")?.days;
  const strength = detail("fertilize_strength")?.strength as Strength | null | undefined;
  if (typeof days !== "number") {
    return null;
  }
  const fertilizer = last?.fertilizer ?? null;
  const npk = fertilizer ? formatNpk(fertilizer, i18n.language) : null;
  const dose = fertilizer ? doseFromApi(fertilizer, units) : null;
  return (
    <List size="sm" spacing={2} pl={34} listStyleType="none" aria-label={label}>
      <List.Item>{t("schedules.numbers.fertilizeEvery", { count: days })}</List.Item>
      {strength && (
        <List.Item>
          <TermText
            text={t("schedules.numbers.strength", {
              strength: t(`fertilizers.strengths.${strength}`),
            })}
          />
        </List.Item>
      )}
      {fertilizer ? (
        <>
          <List.Item>
            <TermText
              text={
                npk
                  ? t("schedules.numbers.fertilizerNpk", { name: fertilizer.name, npk })
                  : t("schedules.numbers.fertilizer", { name: fertilizer.name })
              }
            />
          </List.Item>
          {dose && (
            <List.Item>
              {strength && strength !== "full"
                ? t("schedules.numbers.doseAt", {
                    strength: t(`fertilizers.strengthsAfterName.${strength}`),
                    dose: doseText(doseAt(dose, strength)),
                    label: doseText(dose),
                  })
                : t("schedules.numbers.dose", { dose: doseText(dose) })}
            </List.Item>
          )}
        </>
      ) : (
        last && <List.Item c="dimmed">{t("schedules.numbers.noFertilizer")}</List.Item>
      )}
    </List>
  );
}
