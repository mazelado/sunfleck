import { Button, Stack, Text } from "@mantine/core";
import { IconMapSearch } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { Plant } from "../../api/plants";
import { usePlantSpots } from "../../api/places";
import { ErrorAlert } from "../../components/ErrorAlert";
import { SpotList } from "./SpotList";

/** "Find the best spot", in a plant's Light card: the household's spots that suit it, compared
 * with its spot now. Asked for, not loaded with the page. */
export function BestSpot({ plant }: { plant: Plant }) {
  const { t } = useTranslation();
  const [asked, setAsked] = useState(false);
  const spots = usePlantSpots(plant.id, asked);
  const data = spots.data;
  const current = data?.current;
  if (!data) {
    return (
      <Stack gap="xs" align="flex-start">
        <ErrorAlert error={spots.error} />
        <Button
          size="xs"
          variant="light"
          leftSection={<IconMapSearch size={14} />}
          loading={spots.isFetching}
          onClick={() => {
            if (asked) void spots.refetch();
            setAsked(true);
          }}
        >
          {t("spots.find")}
        </Button>
      </Stack>
    );
  }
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
