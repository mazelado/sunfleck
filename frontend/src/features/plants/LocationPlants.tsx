import { Avatar, Box, Button, Group, Paper, Stack, Text, Title } from "@mantine/core";
import { IconArrowsMove, IconPlant2, IconPlus } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import type { Location } from "../../api/places";
import { usePlants } from "../../api/plants";
import { ErrorAlert } from "../../components/ErrorAlert";
import { RowLink } from "../../components/RowLink";
import { useCanEdit } from "../../lib/useCanEdit";
import { PlantStatusBadge } from "./PlantStatusBadge";
import { LOOKED_AFTER } from "./lookedAfter";
import { MovePlantsDialog } from "./MovePlantsDialog";
import { PlantNeeds } from "./PlantNeeds";
import { WaterHere } from "./WaterHere";

/** The plants in a location, shown on the location's page. */
export function LocationPlants({ location }: { location: Location }) {
  const { t } = useTranslation();
  const canEdit = useCanEdit();
  const locationId = location.id;
  const plants = usePlants({ locationId });
  const [moving, setMoving] = useState(false);
  const items = plants.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <Paper withBorder radius="lg" p="lg">
      <Stack gap="sm">
        <Group justify="space-between" gap="xs">
          <Title order={2} fz="h4">
            {t("places.plantsHere")}
          </Title>
          {canEdit && <WaterHere location={location} plants={items} />}
        </Group>
        <ErrorAlert error={plants.error} />
        {!plants.isPending && items.length === 0 && (
          <Text size="sm">{t("places.noPlantsHere")}</Text>
        )}
        <Box component="ul" role="list" m={0} p={0} style={{ listStyle: "none" }}>
          {items.map((plant) => (
            <li key={plant.id}>
              <RowLink
                to={`/plants/${String(plant.id)}`}
                leading={
                  <Avatar src={plant.cover_thumbnail_url} radius="md" color="leaf" alt="">
                    <IconPlant2 size={20} />
                  </Avatar>
                }
                title={plant.nickname}
                badge={<PlantStatusBadge status={plant.status} />}
                description={LOOKED_AFTER.has(plant.status) && <PlantNeeds plant={plant} />}
              />
            </li>
          ))}
        </Box>
        {plants.hasNextPage && (
          <Button
            variant="subtle"
            size="xs"
            onClick={() => void plants.fetchNextPage()}
            loading={plants.isFetchingNextPage}
          >
            {t("plants.showMore")}
          </Button>
        )}
        {/* Once the plants are above them, so they don't move. */}
        {canEdit && !plants.isPending && (
          <Group gap="xs">
            <Button
              component={Link}
              to={`/plants/new?location=${String(locationId)}`}
              variant="light"
              size="xs"
              leftSection={<IconPlus size={14} />}
            >
              {t("plants.addPlant")}
            </Button>
            <Button
              variant="default"
              size="xs"
              leftSection={<IconArrowsMove size={14} />}
              onClick={() => {
                setMoving(true);
              }}
            >
              {t("places.movePlantsHere")}
            </Button>
          </Group>
        )}
      </Stack>
      <MovePlantsDialog
        location={location}
        opened={moving}
        onClose={() => {
          setMoving(false);
        }}
      />
    </Paper>
  );
}
