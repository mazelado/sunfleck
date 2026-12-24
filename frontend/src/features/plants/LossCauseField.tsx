import { Select, Stack, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";

import { type LossCause, useSetLossCause } from "../../api/lookBack";
import type { Plant } from "../../api/plants";
import { ErrorAlert } from "../../components/ErrorAlert";

// "Not sure" first, so nobody is pushed to pick a cause.
const CAUSES: LossCause[] = [
  "not_sure",
  "too_much_water",
  "too_little_water",
  "light",
  "cold_or_heat",
  "pests_or_disease",
  "old_age",
  "accident",
  "other",
];

/** What the household thinks happened, for themselves: saved as soon as it's chosen. */
export function LossCauseField({ plant, canEdit }: { plant: Plant; canEdit: boolean }) {
  const { t } = useTranslation();
  const save = useSetLossCause(plant.id);
  const cause = plant.loss_cause ?? null;
  if (!canEdit) {
    return cause ? (
      <Text size="sm">
        {t("lookBack.cause.label")} {t(`lookBack.cause.options.${cause}`)}
      </Text>
    ) : null;
  }
  return (
    <Stack gap="xs">
      <Select
        label={t("lookBack.cause.label")}
        description={t("lookBack.cause.help")}
        placeholder={t("lookBack.cause.none")}
        data={CAUSES.map((value) => ({ value, label: t(`lookBack.cause.options.${value}`) }))}
        value={save.isPending ? save.variables : cause}
        clearable
        allowDeselect
        onChange={(value) => {
          save.mutate(value, {
            onSuccess: () => {
              notifications.show({ message: t("lookBack.cause.saved") });
            },
          });
        }}
      />
      {save.error && <ErrorAlert error={save.error} />}
    </Stack>
  );
}
