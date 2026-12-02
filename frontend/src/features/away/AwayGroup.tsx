import { Anchor, Paper, Stack, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import type { AwayGroupName, AwayPlant } from "../../api/away";
import { useCareTypeName } from "../care/useCareTypeName";
import { formatDate } from "../plants/dates";

interface AwayGroupProps {
  group: AwayGroupName;
  plants: AwayPlant[];
  /** The last day at home, and the day back, for the group's help. */
  lastDayHome: string;
  backOn: string;
}

/** One group of plants on the going-away page: its title, what to do, and its plants. */
export function AwayGroup({ group, plants, lastDayHome, backOn }: AwayGroupProps) {
  const { t, i18n } = useTranslation();
  const titleId = `away-${group}`;
  return (
    <Paper withBorder radius="lg" p="lg" component="section" aria-labelledby={titleId}>
      <Stack gap="sm">
        <Title order={2} fz="h4" id={titleId}>
          {t(`away.groups.${group}.title`, { count: plants.length })}
        </Title>
        <Text size="sm">
          {t(`away.groups.${group}.help`, {
            count: plants.length,
            lastDayHome: formatDate(lastDayHome, i18n.language),
            backOn: formatDate(backOn, i18n.language),
          })}
        </Text>
        <Stack gap="xs" component="ul" style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {plants.map((item) => (
            <AwayPlantRow key={item.plant.id} item={item} />
          ))}
        </Stack>
      </Stack>
    </Paper>
  );
}

function AwayPlantRow({ item }: { item: AwayPlant }) {
  const { t, i18n } = useTranslation();
  const { name } = useCareTypeName();
  const { plant, watering, can_wait: canWait } = item;
  return (
    <Stack gap={0} component="li">
      <Anchor component={Link} to={`/plants/${String(plant.id)}`} fw={500}>
        {plant.nickname}
      </Anchor>
      {plant.location && (
        <Text size="sm" c="dimmed">
          {plant.location.name}
        </Text>
      )}
      {watering && item.group !== "fine" && (
        <Text size="sm">
          {item.interval_days
            ? t("away.wateringDueEvery", {
                date: formatDate(watering.due_on, i18n.language),
                count: item.interval_days,
              })
            : t("away.wateringDue", { date: formatDate(watering.due_on, i18n.language) })}
        </Text>
      )}
      {canWait.length > 0 && (
        <Text size="sm" c="dimmed">
          {t("away.canWait", {
            care: new Intl.ListFormat(i18n.language).format(
              canWait.map((care) => name(care.care_type)),
            ),
          })}
        </Text>
      )}
    </Stack>
  );
}
