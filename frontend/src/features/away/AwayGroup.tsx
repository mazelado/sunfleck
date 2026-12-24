import { Paper, Stack, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";

import type { AwayGroupName, AwayPlant } from "../../api/away";
import { RowLink } from "../../components/RowLink";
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
        <Stack gap={0} component="ul" style={{ listStyle: "none", padding: 0, margin: 0 }}>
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
    <li>
      <RowLink
        to={`/plants/${String(plant.id)}`}
        title={plant.nickname}
        description={
          <>
            {plant.location && <div>{plant.location.name}</div>}
            {watering && item.group !== "fine" && (
              <div>
                {item.interval_days
                  ? t("away.wateringDueEvery", {
                      date: formatDate(watering.due_on, i18n.language),
                      count: item.interval_days,
                    })
                  : t("away.wateringDue", { date: formatDate(watering.due_on, i18n.language) })}
              </div>
            )}
            {canWait.length > 0 && (
              <div>
                {t("away.canWait", {
                  care: new Intl.ListFormat(i18n.language).format(
                    canWait.map((care) => name(care.care_type)),
                  ),
                })}
              </div>
            )}
          </>
        }
      />
    </li>
  );
}
