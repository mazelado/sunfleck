import { Button, Group, Paper, Stack, Text, Title } from "@mantine/core";
import { IconPlus } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import type { Site } from "../../api/places";
import { useCanEdit } from "../../lib/useCanEdit";
import { FrostDates } from "./FrostDates";
import { RoomList } from "./RoomList";
import { SeveralRoomsDialog } from "./SeveralRoomsDialog";

/** What's in a place: its rooms and spots (with adding one), and its frost dates. */
export function SiteContent({ site }: { site: Site }) {
  const { t } = useTranslation();
  const canEdit = useCanEdit();
  const [addingRooms, setAddingRooms] = useState(false);
  return (
    <>
      <Paper withBorder radius="lg" p="lg">
        <Stack gap="sm">
          <Title order={2} fz="h4">
            {t("places.locations")}
          </Title>
          {site.locations.length === 0 && (
            <Text size="sm" c="dimmed">
              {t("places.noLocations")}
            </Text>
          )}
          <RoomList site={site} />
          {canEdit && (
            <Group gap="xs">
              <Button
                component={Link}
                to={`/places/${String(site.id)}/locations/new`}
                variant="light"
                className="sunfleck-long-button"
                leftSection={<IconPlus size={16} />}
              >
                {t("places.addLocation")}
              </Button>
              <Button
                variant="subtle"
                className="sunfleck-long-button"
                leftSection={<IconPlus size={16} />}
                onClick={() => {
                  setAddingRooms(true);
                }}
              >
                {t("rooms.open")}
              </Button>
            </Group>
          )}
        </Stack>
      </Paper>
      <FrostDates site={site} canEdit={canEdit} />
      {addingRooms && (
        <SeveralRoomsDialog
          siteId={site.id}
          onClose={() => {
            setAddingRooms(false);
          }}
        />
      )}
    </>
  );
}
