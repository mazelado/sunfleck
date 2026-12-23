import { Button, Group, Stack, Text } from "@mantine/core";
import { IconShovel } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { HardeningOff, PlantingOut } from "../../api/garden";
import { formatTemperature } from "../../lib/units";
import { useUnits } from "../../lib/useUnits";
import { formatDate } from "../plants/dates";
import { localDate } from "../../lib/dates";
import { addDays } from "../today/grouping";
import { PlantedOutDialog } from "./PlantedOutDialog";

/** Whether to plant a seedling out now, from the forecast ("Wait: frost likely on Thursday
 * night"), or the typical date without one; and **Planted out**. */
export function PlantingOutCheck({
  item,
  check,
  canEdit,
}: {
  item: HardeningOff;
  check: PlantingOut;
  canEdit: boolean;
}) {
  const { t, i18n } = useTranslation();
  const units = useUnits();
  const [open, setOpen] = useState(false);
  const temperature = (celsius: number) => formatTemperature(celsius, units, i18n.language);
  const weekday = (iso: string) =>
    new Intl.DateTimeFormat(i18n.language, { weekday: "long" }).format(localDate(iso));
  const warm = temperature(item.nights_min_c);

  let line: string;
  if (check.verdict === "frost" && check.on) {
    line = t("plantingOut.frost", {
      // The low comes before that day's dawn: the night before.
      day: weekday(addDays(check.on, -1)),
      low: temperature(check.min_c ?? 0),
    });
  } else if (check.verdict === "cold_nights" && check.on) {
    line = t("plantingOut.coldNights", { temperature: warm, day: weekday(check.on) });
  } else if (check.verdict === "good") {
    line = check.warm_nights
      ? t("plantingOut.goodWarm", { temperature: warm, count: check.days })
      : t("plantingOut.good", { count: check.days });
  } else {
    const date = formatDate(item.plant_out_from, i18n.language);
    line = check.warm_nights
      ? t("plantingOut.typicalWarm", { date })
      : t("plantingOut.typical", { date });
  }

  return (
    <Stack gap={4}>
      <Group justify="space-between" wrap="nowrap" gap="xs">
        <Text size="sm" fw={check.verdict === "good" ? 500 : undefined}>
          {line}
        </Text>
        {canEdit && (
          <Button
            size="xs"
            variant="light"
            leftSection={<IconShovel size={14} />}
            aria-label={t("plantingOut.plantedOutLabel", { name: item.nickname })}
            onClick={() => {
              setOpen(true);
            }}
            style={{ flexShrink: 0 }}
          >
            {t("plantingOut.plantedOut")}
          </Button>
        )}
      </Group>
      {open && (
        <PlantedOutDialog
          plantId={item.plant_id}
          plantName={item.nickname}
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </Stack>
  );
}
