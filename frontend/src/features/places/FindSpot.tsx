import { Loader, Paper, Select, Stack, Title } from "@mantine/core";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { usePlantSpots } from "../../api/places";
import { usePlantsByLocation } from "../../api/plants";
import { ErrorAlert } from "../../components/ErrorAlert";
import { LoadError } from "../../components/LoadError";
import { groupByLocation } from "../plants/groupByLocation";
import { LOOKED_AFTER } from "../plants/lookedAfter";
import { useAllPlants } from "../plants/useAllPlants";
import { PlantSpots } from "./PlantSpots";

/** "Find a spot for a plant", on Places: pick one, and see which of the rooms suit it. The same
 * answer as in its Light card. */
export function FindSpot() {
  const { t } = useTranslation();
  const [chosen, setChosen] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);
  const rooms = usePlantsByLocation().data;
  // Every plant only once there's one to choose; or, with none in a room, to know if there are any.
  const inRooms = Boolean(rooms?.length);
  const { query, all, loading } = useAllPlants(null, opened || !inRooms);
  const plants = all.filter((plant) => LOOKED_AFTER.has(plant.status));
  const spots = usePlantSpots(Number(chosen), chosen !== null);
  if (!inRooms && plants.length === 0) {
    return null;
  }
  return (
    <Paper withBorder radius="lg" p="lg">
      <Stack gap="sm">
        <Title order={2}>{t("spots.findForPlant")}</Title>
        <LoadError query={query} />
        <Select
          label={t("spots.plant")}
          description={t("spots.intro")}
          placeholder={t("spots.choosePlant")}
          data={groupByLocation(plants, t("plants.noLocation"))}
          value={chosen}
          onChange={setChosen}
          onFocus={() => {
            setOpened(true);
          }}
          searchable
          clearable
          nothingFoundMessage={loading ? t("common.loading") : t("plants.noMatches")}
        />
        <div aria-live="polite">
          {spots.isFetching && !spots.data && <Loader size="sm" aria-label={t("common.loading")} />}
          <ErrorAlert error={spots.error} />
          {spots.data && <PlantSpots data={spots.data} />}
        </div>
      </Stack>
    </Paper>
  );
}
