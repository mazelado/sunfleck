import { Select, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { STRENGTHS, type Strength, useFertilizers } from "../../api/fertilizers";
import { useUnits } from "../../lib/useUnits";
import { doseAt, doseFromApi } from "./dose";
import { useDoseText } from "./useDoseText";

export interface FertilizingValue {
  fertilizerId: string | null;
  strength: Strength | null;
}

interface FertilizingFieldsProps {
  value: FertilizingValue;
  onChange: (value: FertilizingValue) => void;
  errors: { fertilizer?: string; strength?: string };
}

/**
 * Which of the household's fertilizers was used, and for a liquid or soluble one, how strong,
 * with how much that is ("Half strength: 10 ml in 4.5 litres of water"). Nothing to show
 * without any fertilizers.
 */
export function FertilizingFields({ value, onChange, errors }: FertilizingFieldsProps) {
  const { t } = useTranslation();
  const units = useUnits();
  const doseText = useDoseText();
  const fertilizers = useFertilizers().data ?? [];
  const chosen = fertilizers.find((each) => String(each.id) === value.fertilizerId);
  // A strength is for a mixed fertilizer, or one that isn't named.
  const mixed = !chosen || chosen.form === "liquid";
  const dose = chosen ? doseFromApi(chosen, units) : null;

  return (
    <Stack gap="sm">
      <Select
        label={t("fertilizers.used")}
        description={t("common.optional")}
        placeholder={t("fertilizers.notSaid")}
        clearable
        data={fertilizers.map((each) => ({ value: String(each.id), label: each.name }))}
        value={value.fertilizerId}
        error={errors.fertilizer}
        onChange={(fertilizerId) => {
          const next = fertilizers.find((each) => String(each.id) === fertilizerId);
          onChange({
            fertilizerId,
            strength: next && next.form !== "liquid" ? null : value.strength,
          });
        }}
      />
      {mixed && (
        <Stack gap={4}>
          <Select
            label={t("fertilizers.strength")}
            description={t("common.optional")}
            placeholder={t("fertilizers.notSaid")}
            clearable
            data={STRENGTHS.map((strength) => ({
              value: strength,
              label: t(`fertilizers.strengths.${strength}`),
            }))}
            value={value.strength}
            error={errors.strength}
            onChange={(strength) => {
              onChange({ ...value, strength: strength });
            }}
          />
          {dose && value.strength && (
            <Text size="sm" c="dimmed">
              {t("fertilizers.mix", {
                strength: t(`fertilizers.strengths.${value.strength}`),
                dose: doseText(doseAt(dose, value.strength)),
              })}
            </Text>
          )}
        </Stack>
      )}
    </Stack>
  );
}
