import { AspectRatio, Badge, Card, Group, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import type { PlantSummary } from "../../api/plants";
import { PlantImage } from "./PlantImage";
import { PlantNeeds } from "./PlantNeeds";
import { PlantStatusBadge } from "./PlantStatusBadge";

/**
 * A plant in the list: its photo, name and room, and in words what it needs next, coloured by
 * how pressing it is. Its light is mentioned only when it's too low.
 */
export function PlantCard({ plant }: { plant: PlantSummary }) {
  const { t } = useTranslation();
  return (
    <Card component={Link} to={`/plants/${String(plant.id)}`} withBorder radius="lg" padding={0}>
      <AspectRatio ratio={4 / 3}>
        <PlantImage src={plant.cover_thumbnail_url} alt="" height="100%" />
      </AspectRatio>
      <Stack gap={2} p="sm">
        <Group gap={6} wrap="nowrap" justify="space-between">
          <Text fw={600} truncate>
            {plant.nickname}
          </Text>
          <PlantStatusBadge status={plant.status} />
        </Group>
        <Text size="xs" c="dimmed" truncate>
          {plant.location ? plant.location.name : t("plants.noLocation")}
        </Text>
        <Stack gap={2} mt={4}>
          <PlantNeeds plant={plant} />
        </Stack>
        {plant.needs_routine && (
          <Badge variant="light" color="yellow" size="sm" tt="none" w="fit-content" mt={4}>
            {t("plants.needsRoutine")}
          </Badge>
        )}
      </Stack>
    </Card>
  );
}
