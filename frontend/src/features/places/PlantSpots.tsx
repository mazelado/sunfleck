import { Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import type { Spots } from "../../api/places";
import { SpotList } from "./SpotList";

/** The spots that suit a plant, after how well its spot now does. */
export function PlantSpots({ data }: { data: Spots }) {
  const { t } = useTranslation();
  const { current } = data;
  return (
    <Stack gap="sm">
      {current && (
        <Text size="sm">
          {t("spots.now", {
            location: current.location_name,
            count: current.good_seasons,
            seasons: current.seasons.length,
          })}
        </Text>
      )}
      <SpotList data={data} />
    </Stack>
  );
}
