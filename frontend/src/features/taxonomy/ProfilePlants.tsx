import { Avatar, Button, Paper, Stack, Title } from "@mantine/core";
import { IconPlant2 } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";

import { usePlants } from "../../api/plants";
import { ErrorAlert } from "../../components/ErrorAlert";
import { RowLink } from "../../components/RowLink";
import { PlantStatusBadge } from "../plants/PlantStatusBadge";

interface ProfilePlantsProps {
  /** The care profile's key. */
  profile: string;
}

/** The household's plants that use a care profile, on its page; nothing if none do. */
export function ProfilePlants({ profile }: ProfilePlantsProps) {
  const { t } = useTranslation();
  const plants = usePlants({ careProfile: profile });
  const items = plants.data?.pages.flatMap((page) => page.items) ?? [];
  if (items.length === 0 && !plants.error) {
    return null;
  }
  return (
    <Paper withBorder radius="lg" p="lg">
      <Stack gap="sm">
        <Title order={2} fz="h5">
          {t("guide.yourPlants")}
        </Title>
        <ErrorAlert error={plants.error} />
        <Stack gap={0}>
          {items.map((plant) => (
            <RowLink
              key={plant.id}
              to={`/plants/${String(plant.id)}`}
              leading={
                <Avatar src={plant.cover_thumbnail_url} radius="md" color="leaf" alt="">
                  <IconPlant2 size={20} />
                </Avatar>
              }
              title={plant.nickname}
              badge={<PlantStatusBadge status={plant.status} />}
            />
          ))}
        </Stack>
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
      </Stack>
    </Paper>
  );
}
