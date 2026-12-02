import { Button, Group, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { type Fertilizer, useNewBottle } from "../../api/fertilizers";
import { ErrorAlert } from "../../components/ErrorAlert";
import { formatNumber } from "../../lib/units";
import { formatDate } from "../plants/dates";

/**
 * A fertilizer's bottle: when it was opened, about how much is left and how long that lasts,
 * and, for those who can change things, **New bottle** to start counting again today.
 */
export function BottleLine({ fertilizer, canEdit }: { fertilizer: Fertilizer; canEdit: boolean }) {
  const { t, i18n } = useTranslation();
  const newBottle = useNewBottle();
  const bottle = fertilizer.bottle;
  if (!bottle) {
    return null;
  }
  const locale = i18n.language;
  const unit = fertilizer.dose_unit === "g" ? "g" : "ml";
  const left = t(`fertilizers.doseAmounts.${unit}`, {
    value: formatNumber(Math.round(bottle.left), locale),
    count: Math.round(bottle.left),
  });
  const opened = formatDate(bottle.opened_on, locale);
  const text =
    bottle.left <= 0
      ? t("fertilizers.bottleEmpty", { opened })
      : bottle.months_left === null
        ? t("fertilizers.bottleLeft", { opened, left })
        : t("fertilizers.bottleLasts", {
            opened,
            left,
            months: formatNumber(bottle.months_left, locale),
            count: bottle.months_left,
          });
  return (
    <>
      <Group gap="xs" wrap="wrap">
        <Text size="sm">{text}</Text>
        {canEdit && (
          <Button
            size="compact-sm"
            variant="subtle"
            loading={newBottle.isPending}
            onClick={() => {
              newBottle.mutate(fertilizer.id);
            }}
          >
            {t("fertilizers.newBottle")}
          </Button>
        )}
      </Group>
      {newBottle.isError && <ErrorAlert error={newBottle.error} />}
    </>
  );
}
