import { Button, Paper, Stack, Text, Title } from "@mantine/core";
import { IconMapSearch } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { Plant } from "../../api/plants";
import { usePlantSpots } from "../../api/places";
import { ErrorAlert } from "../../components/ErrorAlert";
import { SpotList } from "./SpotList";

/** "Would it do better somewhere else?": on a plant's page, the household's spots that suit
 * it, compared with its spot now. Asked for, not loaded with the page. */
export function BestSpotCard({ plant }: { plant: Plant }) {
  const { t } = useTranslation();
  const [asked, setAsked] = useState(false);
  const spots = usePlantSpots(plant.id, asked);
  const data = spots.data;
  const current = data?.current;
  return (
    <Paper withBorder radius="lg" p="lg">
      <Stack gap="sm">
        <Title order={2} fz="h4">
          {t("spots.title")}
        </Title>
        {!asked ? (
          <Stack gap="xs" align="flex-start">
            <Text size="sm">{t("spots.intro")}</Text>
            <Button
              size="xs"
              variant="light"
              leftSection={<IconMapSearch size={14} />}
              onClick={() => {
                setAsked(true);
              }}
            >
              {t("spots.find")}
            </Button>
          </Stack>
        ) : (
          <>
            <ErrorAlert error={spots.error} />
            {current && (
              <Text size="sm">
                {t("spots.now", {
                  location: current.location_name,
                  count: current.good_seasons,
                  seasons: current.seasons.length,
                })}
              </Text>
            )}
            {data && <SpotList data={data} />}
          </>
        )}
      </Stack>
    </Paper>
  );
}
