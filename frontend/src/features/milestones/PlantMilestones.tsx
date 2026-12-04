import { Paper, Stack, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { useMe } from "../../api/accounts";
import { usePlantMilestones } from "../../api/milestones";
import type { Plant } from "../../api/plants";
import { MilestoneItem } from "./MilestoneItem";

/** A plant's milestones, newest first. Nothing at all before the first: a milestone is never
 * shown as something still to do. */
export function PlantMilestones({ plant }: { plant: Plant }) {
  const { t } = useTranslation();
  const shown = useMe().data?.milestones === true;
  const milestones = usePlantMilestones(plant.id, shown);
  const items = milestones.data?.items ?? [];
  if (!shown || items.length === 0) return null;
  return (
    <Paper withBorder radius="lg" p="lg" component="section" aria-labelledby="milestones">
      <Stack gap="sm">
        <Title order={2} fz="h4" id="milestones">
          {t("milestones.title")}
        </Title>
        <Stack gap="sm" component="ul" m={0} p={0} style={{ listStyle: "none" }}>
          {items.map((milestone) => (
            <MilestoneItem
              key={`${milestone.kind}-${String(milestone.plant_id)}-${milestone.reached_on}`}
              milestone={milestone}
            />
          ))}
        </Stack>
      </Stack>
    </Paper>
  );
}
