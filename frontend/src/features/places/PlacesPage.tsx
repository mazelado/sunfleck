import { Anchor, Button, Menu, Paper, Skeleton, Stack, Text, Title } from "@mantine/core";
import { IconPencil, IconPlus } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { type Site, useSites } from "../../api/places";
import { usePlantsByLocation } from "../../api/plants";
import { EmptyState } from "../../components/EmptyState";
import { LoadError } from "../../components/LoadError";
import { PageHeader } from "../../components/PageHeader";
import { SkeletonPage } from "../../components/SkeletonPage";
import { useCanEdit } from "../../lib/useCanEdit";
import { FindSpot } from "./FindSpot";
import { RoomList } from "./RoomList";
import { SiteContent } from "./SiteContent";

/**
 * The household's places. Most have one home: then this is that place's own page, its rooms
 * one level down from the tab, not two.
 */
export function PlacesPage() {
  const { t } = useTranslation();
  const sites = useSites();
  const plants = usePlantsByLocation();
  const canEdit = useCanEdit();
  const addSite = (
    <Button component={Link} to="/places/new" leftSection={<IconPlus size={16} />}>
      {t("places.addSite")}
    </Button>
  );

  // Both, so the rooms don't move once their plants are known; without them if that fails.
  if (sites.isPending || (!plants.isFetched && plants.failureCount === 0)) {
    return (
      <SkeletonPage>
        <Skeleton h={280} radius="lg" />
      </SkeletonPage>
    );
  }
  /** "5 plants · 3 rooms and spots" */
  const facts = (site: Site) => {
    const rooms = new Set(site.locations.map((location) => location.id));
    const count = (plants.data ?? [])
      .filter((room) => rooms.has(room.location_id))
      .reduce((sum, room) => sum + room.count, 0);
    return [
      ...(count > 0 ? [t("places.plantCount", { count })] : []),
      t("places.locationCount", { count: site.locations.length }),
    ].join(" · ");
  };
  const only = sites.data?.length === 1 ? sites.data[0] : undefined;
  if (only) {
    return (
      <Stack gap="lg">
        <PageHeader
          title={only.name}
          subtitle={facts(only)}
          menu={
            canEdit && (
              <>
                <Menu.Item
                  component={Link}
                  to={`/places/${String(only.id)}/edit`}
                  leftSection={<IconPencil size={16} />}
                >
                  {t("places.editSite")}
                </Menu.Item>
                <Menu.Item component={Link} to="/places/new" leftSection={<IconPlus size={16} />}>
                  {t("places.addAnotherSite")}
                </Menu.Item>
              </>
            )
          }
        />
        <SiteContent site={only} />
        {only.locations.length > 0 && <FindSpot />}
      </Stack>
    );
  }

  return (
    <Stack gap="lg">
      <PageHeader
        title={t("places.title")}
        subtitle={sites.data?.length === 0 && t("places.intro")}
        // While the list can't be loaded, there may be homes already.
        action={canEdit && Boolean(sites.data?.length) && addSite}
      />
      <LoadError query={sites} />
      {sites.data?.length === 0 && (
        <EmptyState illustration="place" action={canEdit && addSite}>
          {t("places.empty")}
        </EmptyState>
      )}
      {sites.data?.map((site) => (
        <Paper key={site.id} withBorder radius="lg" p="lg">
          <Stack gap="sm">
            <div>
              <Title order={2} fz="h3" style={{ overflowWrap: "break-word" }}>
                <Anchor component={Link} to={`/places/${String(site.id)}`} inherit>
                  {site.name}
                </Anchor>
              </Title>
              <Text size="sm" c="dimmed">
                {facts(site)}
              </Text>
            </div>
            <RoomList site={site} />
            {canEdit && (
              <Button
                component={Link}
                to={`/places/${String(site.id)}/locations/new`}
                variant="light"
                leftSection={<IconPlus size={16} />}
                className="sunfleck-long-button"
                style={{ alignSelf: "flex-start" }}
                aria-label={`${t("places.addLocation")}: ${site.name}`}
              >
                {t("places.addLocation")}
              </Button>
            )}
          </Stack>
        </Paper>
      ))}
      {sites.data?.some((site) => site.locations.length > 0) && <FindSpot />}
    </Stack>
  );
}
