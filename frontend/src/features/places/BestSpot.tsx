import { Button, Stack } from "@mantine/core";
import { IconMapSearch } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { Plant } from "../../api/plants";
import { usePlantSpots } from "../../api/places";
import { ErrorAlert } from "../../components/ErrorAlert";
import { PlantSpots } from "./PlantSpots";

/** "Find the best spot", in a plant's Light card: the household's spots that suit it, compared
 * with its spot now. Asked for, not loaded with the page. */
export function BestSpot({ plant }: { plant: Plant }) {
  const { t } = useTranslation();
  const [asked, setAsked] = useState(false);
  const spots = usePlantSpots(plant.id, asked);
  if (!spots.data) {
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
  return <PlantSpots data={spots.data} />;
}
