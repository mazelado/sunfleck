import { Button, Center, Group, Menu, SimpleGrid, Stack, Text, TextInput } from "@mantine/core";
import { IconChartLine, IconPlus, IconQrcode, IconSearch } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { useSites } from "../../api/places";
import { usePlants } from "../../api/plants";
import { EmptyState } from "../../components/EmptyState";
import { ErrorAlert } from "../../components/ErrorAlert";
import { useCanEdit } from "../../lib/useCanEdit";
import { useAreas } from "../../lib/useAreas";
import { ActiveFilters } from "./ActiveFilters";
import { PlantCard } from "./PlantCard";
import { PlantsSkeleton } from "./PlantsSkeleton";
import { listFilters } from "./plantsList";
import { PlantsViewsHeader } from "./PlantsViewsHeader";
import { useListFilters } from "./useListFilters";
import { PlantFilters } from "./PlantFilters";

/** All plants, as a grid of photo cards, with search and (folded away) filters. */
export function PlantsPage() {
  const { t } = useTranslation();
  const areas = useAreas();
  const canEdit = useCanEdit();
  const sites = useSites().data ?? [];
  const { values, changeFilters, search, changeSearch } = useListFilters();
  const { q, locationId, status, needsRoutine } = values;
  const plants = usePlants(listFilters(values));
  const items = plants.data?.pages.flatMap((page) => page.items) ?? [];
  const count = plants.data?.pages[0]?.count ?? 0;
  const filtered = Boolean(q || locationId || status || needsRoutine);

  return (
    <Stack gap="sm">
      <PlantsViewsHeader
        title={t("plants.title")}
        action={
          canEdit && (
            <Button component={Link} to="/plants/new" leftSection={<IconPlus size={16} />}>
              {t("plants.addPlant")}
            </Button>
          )
        }
        menu={
          <>
            <Menu.Item
              component={Link}
              to="/plants/looking-back"
              leftSection={<IconChartLine size={16} />}
            >
              {t("report.title")}
            </Menu.Item>
            {areas.collection && (
              <Menu.Item
                component={Link}
                to="/plants/labels"
                leftSection={<IconQrcode size={16} />}
              >
                {t("labels.printQr")}
              </Menu.Item>
            )}
          </>
        }
      />

      <Stack gap="xs">
        <Group gap="xs" wrap="nowrap">
          <TextInput
            aria-label={t("plants.search")}
            placeholder={t("plants.searchPlaceholder")}
            leftSection={<IconSearch size={16} />}
            type="search"
            value={search}
            style={{ flexGrow: 1 }}
            onChange={(event) => {
              changeSearch(event.currentTarget.value);
            }}
          />
          <PlantFilters sites={sites} values={values} onChange={changeFilters} />
        </Group>
        <ActiveFilters sites={sites} values={values} onChange={changeFilters} />
      </Stack>

      <ErrorAlert error={plants.error} />
      {plants.isPending ? (
        <PlantsSkeleton />
      ) : items.length === 0 ? (
        <EmptyState
          illustration={filtered ? "search" : "plant"}
          action={
            canEdit &&
            !filtered && (
              <Button component={Link} to="/plants/new" variant="light">
                {t("plants.addPlant")}
              </Button>
            )
          }
        >
          {filtered ? t("plants.noMatches") : t("plants.empty")}
        </EmptyState>
      ) : (
        <>
          <SimpleGrid cols={{ base: 2, sm: 3, md: 4 }} spacing="sm">
            {items.map((plant) => (
              <PlantCard key={plant.id} plant={plant} />
            ))}
          </SimpleGrid>
          <Text size="sm" c="dimmed" ta="center">
            {t("plants.count", { count })}
          </Text>
          {plants.hasNextPage && (
            <Center>
              <Button
                variant="default"
                loading={plants.isFetchingNextPage}
                onClick={() => void plants.fetchNextPage()}
              >
                {t("plants.showMore")}
              </Button>
            </Center>
          )}
        </>
      )}
    </Stack>
  );
}
