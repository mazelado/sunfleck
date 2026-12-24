import { Anchor, Button, Group, Stack, Text } from "@mantine/core";
import { IconSun } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { type HardeningOff, useStartHardening } from "../../api/garden";
import { ErrorAlert } from "../../components/ErrorAlert";
import { formatTemperature } from "../../lib/units";
import { useUnits } from "../../lib/useUnits";
import { formatDate } from "../plants/dates";
import { todayIso } from "../../lib/dates";
import { PlantedOutButton } from "./PlantedOutButton";
import { PlantingOutCheck } from "./PlantingOutCheck";

/** One seedling's hardening off: time to start it (with **Start**), or today's step of it. On
 * Today, its name links to the plant. */
export function HardeningStep({
  item,
  canEdit,
  linked = false,
}: {
  item: HardeningOff;
  canEdit: boolean;
  linked?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const units = useUnits();
  const start = useStartHardening(item.plant_id);
  const name = linked ? (
    <Anchor component={Link} to={`/plants/${String(item.plant_id)}`} inherit>
      {item.nickname}
    </Anchor>
  ) : (
    // On the plant's own page, what this is rather than whose.
    t("hardening.title")
  );
  const plantOut = formatDate(item.plant_out_from, i18n.language);

  if (item.state === "start") {
    return (
      <Stack gap={4}>
        <ErrorAlert error={start.error} />
        <Group justify="space-between" wrap="nowrap" gap="xs">
          <Stack gap={0} style={{ minWidth: 0 }}>
            <Text size="sm" fw={500}>
              {name}
            </Text>
            <Text size="sm">{t("hardening.timeToStart", { days: item.days, date: plantOut })}</Text>
          </Stack>
          {canEdit && (
            <Button
              size="xs"
              variant="light"
              style={{ flexShrink: 0 }}
              leftSection={<IconSun size={14} />}
              loading={start.isPending}
              aria-label={t("hardening.startLabel", { name: item.nickname })}
              onClick={() => {
                start.mutate(todayIso());
              }}
            >
              {t("hardening.start")}
            </Button>
          )}
        </Group>
        {item.planting_out && (
          <PlantingOutCheck item={item} check={item.planting_out} canEdit={canEdit} />
        )}
      </Stack>
    );
  }
  const day = item.day ?? 1;
  const notStarted = canEdit && !linked && (
    <Button
      size="xs"
      variant="subtle"
      loading={start.isPending}
      onClick={() => {
        start.mutate(null);
      }}
    >
      {t("hardening.notStarted")}
    </Button>
  );
  const [min, max] = item.hours ?? [];
  let step: string;
  if (day > item.days) {
    step = t("hardening.done", { date: plantOut });
  } else if (min === undefined || max === undefined) {
    step = t("hardening.lastDay", { day, days: item.days });
  } else {
    const key = day <= 3 ? "hardening.firstDays" : "hardening.nextDays";
    step = t(key, { day, days: item.days, min, max });
  }
  return (
    <Stack gap={4}>
      <ErrorAlert error={start.error} />
      <Group justify="space-between" gap="xs">
        <Text size="sm" fw={500}>
          {name}
        </Text>
        {notStarted}
      </Group>
      <Text size="sm">{step}</Text>
      {day <= item.days && (
        <Text size="sm" c="dimmed">
          {t("hardening.always", {
            temperature: formatTemperature(item.nights_min_c, units, i18n.language),
          })}
        </Text>
      )}
      {item.planting_out ? (
        <PlantingOutCheck item={item} check={item.planting_out} canEdit={canEdit} />
      ) : (
        // Ready before the typical date, so there's no forecast check yet: it may go out anyway.
        canEdit &&
        day > item.days && (
          <Group>
            <PlantedOutButton plantId={item.plant_id} name={item.nickname} />
          </Group>
        )
      )}
    </Stack>
  );
}
